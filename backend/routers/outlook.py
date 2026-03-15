from fastapi import APIRouter, Depends, HTTPException
import httpx
import time
import aiosqlite
from database import get_db
from models import OAuthCallbackRequest, TokenResponse
from routers.settings import get_setting

router = APIRouter()

GRAPH_BASE = "https://graph.microsoft.com/v1.0"
TOKEN_URL = "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token"
REDIRECT_URI = "http://localhost:5173/auth/callback"
SCOPES = "openid Mail.Read offline_access"


async def get_stored_token(db: aiosqlite.Connection) -> dict | None:
    async with db.execute(
        "SELECT * FROM oauth_tokens WHERE provider='outlook'", ()
    ) as c:
        row = await c.fetchone()
    return dict(row) if row else None


async def refresh_access_token(db: aiosqlite.Connection) -> str | None:
    token = await get_stored_token(db)
    if not token or not token.get("refresh_token"):
        return None
    client_id = await get_setting(db, "azure_client_id")
    tenant_id = await get_setting(db, "azure_tenant_id") or "common"
    if not client_id:
        return None
    async with httpx.AsyncClient() as client:
        r = await client.post(
            TOKEN_URL.format(tenant=tenant_id),
            data={
                "client_id": client_id,
                "grant_type": "refresh_token",
                "refresh_token": token["refresh_token"],
                "scope": SCOPES,
            },
        )
    data = r.json()
    if "access_token" not in data:
        return None
    expires_at = int(time.time()) + data.get("expires_in", 3600)
    await db.execute(
        "INSERT INTO oauth_tokens(provider,access_token,refresh_token,expires_at,updated_at) "
        "VALUES('outlook',?,?,?,datetime('now')) "
        "ON CONFLICT(provider) DO UPDATE SET access_token=excluded.access_token,"
        "refresh_token=COALESCE(excluded.refresh_token,refresh_token),"
        "expires_at=excluded.expires_at,updated_at=datetime('now')",
        (data["access_token"], data.get("refresh_token"), expires_at),
    )
    await db.commit()
    return data["access_token"]


async def get_valid_token(db: aiosqlite.Connection) -> str | None:
    token = await get_stored_token(db)
    if not token:
        return None
    if token["expires_at"] and int(time.time()) > token["expires_at"] - 60:
        return await refresh_access_token(db)
    return token["access_token"]


@router.get("/status", response_model=TokenResponse)
async def token_status(db: aiosqlite.Connection = Depends(get_db)):
    token = await get_stored_token(db)
    if not token:
        return TokenResponse(connected=False)
    return TokenResponse(connected=True, expires_at=token.get("expires_at"))


@router.post("/callback")
async def oauth_callback(body: OAuthCallbackRequest, db: aiosqlite.Connection = Depends(get_db)):
    client_id = await get_setting(db, "azure_client_id")
    tenant_id = await get_setting(db, "azure_tenant_id") or "common"
    if not client_id:
        raise HTTPException(400, "Azure client ID not configured")
    async with httpx.AsyncClient() as client:
        r = await client.post(
            TOKEN_URL.format(tenant=tenant_id),
            data={
                "client_id": client_id,
                "grant_type": "authorization_code",
                "code": body.code,
                "redirect_uri": REDIRECT_URI,
                "code_verifier": body.code_verifier,
                "scope": SCOPES,
            },
        )
    data = r.json()
    if "access_token" not in data:
        raise HTTPException(400, data.get("error_description", "Token exchange failed"))
    expires_at = int(time.time()) + data.get("expires_in", 3600)
    await db.execute(
        "INSERT INTO oauth_tokens(provider,access_token,refresh_token,expires_at,updated_at) "
        "VALUES('outlook',?,?,?,datetime('now')) "
        "ON CONFLICT(provider) DO UPDATE SET access_token=excluded.access_token,"
        "refresh_token=COALESCE(excluded.refresh_token,refresh_token),"
        "expires_at=excluded.expires_at,updated_at=datetime('now')",
        (data["access_token"], data.get("refresh_token"), expires_at),
    )
    await db.commit()
    return {"connected": True, "expires_at": expires_at}


@router.delete("/disconnect")
async def disconnect(db: aiosqlite.Connection = Depends(get_db)):
    await db.execute("DELETE FROM oauth_tokens WHERE provider='outlook'")
    await db.commit()
    return {"disconnected": True}


@router.get("/emails")
async def get_emails(top: int = 10, db: aiosqlite.Connection = Depends(get_db)):
    token = await get_valid_token(db)
    if not token:
        raise HTTPException(401, "Outlook not connected")
    url = (
        f"{GRAPH_BASE}/me/mailFolders/inbox/messages"
        f"?$filter=isRead eq false"
        f"&$top={top}"
        f"&$select=subject,from,receivedDateTime,bodyPreview"
        f"&$orderby=receivedDateTime desc"
    )
    async with httpx.AsyncClient() as client:
        r = await client.get(url, headers={"Authorization": f"Bearer {token}"})
    if r.status_code == 401:
        raise HTTPException(401, "Token expired — reconnect Outlook")
    if not r.is_success:
        raise HTTPException(r.status_code, f"Graph API error: {r.text}")
    data = r.json()
    return [
        {
            "subject": m.get("subject", "(no subject)"),
            "from_name": m.get("from", {}).get("emailAddress", {}).get("name", ""),
            "from_email": m.get("from", {}).get("emailAddress", {}).get("address", ""),
            "received": m.get("receivedDateTime", ""),
            "preview": (m.get("bodyPreview", ""))[:200],
        }
        for m in data.get("value", [])
    ]
