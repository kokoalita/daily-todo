from fastapi import APIRouter, Depends, HTTPException
import httpx
import base64
import aiosqlite
from database import get_db
from routers.settings import get_setting

router = APIRouter()


async def get_gemini_client(db: aiosqlite.Connection) -> tuple[str, dict]:
    """
    Build the base URL and auth headers for Gemini.

    Priority:
      1. API token  → Authorization: Basic base64(username:apitoken)
         Gemini token auth still requires the username — the token replaces
         the password in the Basic credentials pair.
      2. Username + password → Authorization: Basic base64(username:password)

    At minimum, `gemini_url` and either `gemini_api_token` OR
    (`gemini_user` + `gemini_pass`) must be set.
    """
    url        = await get_setting(db, "gemini_url")
    api_token  = await get_setting(db, "gemini_api_token")
    user       = await get_setting(db, "gemini_user")
    pwd        = await get_setting(db, "gemini_pass")

    if not url:
        raise HTTPException(400, "Gemini URL not configured — set it in Settings")

    if api_token and user:
        # Token auth: Basic base64(username:apitoken)
        raw   = f"{user}:{api_token}"
        auth  = "Basic " + base64.b64encode(raw.encode()).decode()
        mode  = "token"
    elif api_token and not user:
        raise HTTPException(
            400,
            "Gemini API token requires a username too — "
            "Countersoft uses Basic auth with username:token format"
        )
    elif user and pwd:
        # Classic username + password
        raw  = f"{user}:{pwd}"
        auth = "Basic " + base64.b64encode(raw.encode()).decode()
        mode = "password"
    else:
        raise HTTPException(
            400,
            "Gemini not configured — provide either (URL + username + API token) "
            "or (URL + username + password) in Settings"
        )

    headers = {
        "Authorization": auth,
        "Content-Type":  "application/json",
        "Accept":        "application/json",
    }
    return url.rstrip("/"), headers, mode


@router.get("/status")
async def gemini_status(db: aiosqlite.Connection = Depends(get_db)):
    url       = await get_setting(db, "gemini_url")
    api_token = await get_setting(db, "gemini_api_token")
    user      = await get_setting(db, "gemini_user")
    pwd       = await get_setting(db, "gemini_pass")

    has_token    = bool(url and api_token and user)
    has_password = bool(url and user and pwd)
    configured   = has_token or has_password

    return {
        "configured": configured,
        "url":        url or "",
        "auth_mode":  "token" if has_token else ("password" if has_password else "none"),
    }


@router.get("/items")
async def get_pending_items(top: int = 15, db: aiosqlite.Connection = Depends(get_db)):
    base_url, headers, _ = await get_gemini_client(db)
    # Search for items assigned to current user that are open/pending
    # Using Gemini Item Search endpoint: POST /api/items/filtered
    payload = {
        "AssignedTo": -1,   # -1 = current authenticated user
        "StatusId": 0,      # 0 = open items
        "PageSize": top,
        "PageIndex": 1,
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(
                f"{base_url}/api/items/filtered",
                json=payload,
                headers=headers
            )
        if r.status_code == 401:
            raise HTTPException(401, "Gemini authentication failed — check credentials")
        if not r.is_success:
            raise HTTPException(r.status_code, f"Gemini API error: {r.text[:300]}")
        data = r.json()
        items = data if isinstance(data, list) else data.get("Items", data.get("items", []))
        return [
            {
                "id": item.get("Id") or item.get("id", ""),
                "title": item.get("Title") or item.get("title", "(no title)"),
                "project": item.get("ProjectName") or item.get("projectName", ""),
                "status": item.get("StatusName") or item.get("statusName", ""),
                "priority": item.get("PriorityName") or item.get("priorityName", ""),
                "url": f"{base_url}/workspace/item/{item.get('Id') or item.get('id', '')}",
            }
            for item in items[:top]
        ]
    except httpx.ConnectError:
        raise HTTPException(503, f"Cannot reach Gemini at {base_url} — check the URL")
    except httpx.TimeoutException:
        raise HTTPException(504, "Gemini request timed out")
