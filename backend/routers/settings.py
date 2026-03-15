from fastapi import APIRouter, Depends
import aiosqlite
from database import get_db
from models import SettingUpsert

router = APIRouter()

ALLOWED_KEYS = {
    "azure_client_id", "azure_tenant_id",
    "gemini_url", "gemini_user", "gemini_pass", "gemini_api_token",
    "max_emails", "max_gemini", "anthropic_api_key"
}

@router.get("/")
async def get_settings(db: aiosqlite.Connection = Depends(get_db)):
    async with db.execute("SELECT key, value FROM app_settings") as c:
        rows = await c.fetchall()
    result = {r["key"]: r["value"] for r in rows}
    # Mask sensitive fields
    for k in ("gemini_pass", "gemini_api_token", "anthropic_api_key"):
        if k in result and result[k]:
            result[k] = "••••••••"
    return result

@router.put("/{key}")
async def upsert_setting(key: str, body: SettingUpsert, db: aiosqlite.Connection = Depends(get_db)):
    if key not in ALLOWED_KEYS:
        from fastapi import HTTPException
        raise HTTPException(400, f"Unknown setting key: {key}")
    await db.execute(
        "INSERT INTO app_settings(key,value,updated_at) VALUES(?,?,datetime('now')) "
        "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=datetime('now')",
        (key, body.value)
    )
    await db.commit()
    return {"key": key, "saved": True}

async def get_setting(db: aiosqlite.Connection, key: str) -> str | None:
    async with db.execute("SELECT value FROM app_settings WHERE key=?", (key,)) as c:
        row = await c.fetchone()
    return row["value"] if row else None
