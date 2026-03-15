from fastapi import APIRouter, Depends, HTTPException
import httpx
import json
from datetime import date, timedelta
import aiosqlite
from database import get_db
from models import GenerateRequest
from routers.settings import get_setting
from routers.outlook import get_emails as fetch_outlook_emails, get_valid_token
from routers.gemini import get_pending_items as fetch_gemini_items

router = APIRouter()

CLAUDE_API = "https://api.anthropic.com/v1/messages"


@router.post("/")
async def generate_todos(body: GenerateRequest, db: aiosqlite.Connection = Depends(get_db)):
    target_date = body.date or str(date.today())
    yesterday = str(date.fromisoformat(target_date) - timedelta(days=1))

    api_key = await get_setting(db, "anthropic_api_key")
    if not api_key:
        raise HTTPException(400, "Anthropic API key not configured in Settings")

    # 1. Fetch carried items (undone from yesterday)
    async with db.execute(
        "SELECT text, source, meta FROM todos WHERE date=? AND done=0", (yesterday,)
    ) as c:
        carried = await c.fetchall()
    carried_text = "\n".join(f"- {r['text']}" for r in carried) or "None"

    # 2. Fetch Outlook emails (best effort)
    outlook_text = "Outlook not connected"
    try:
        token = await get_valid_token(db)
        if token:
            from routers.outlook import get_emails
            emails = await get_emails(top=body.max_emails, db=db)
            if emails:
                outlook_text = "\n".join(
                    f"- From: {e['from_name']} <{e['from_email']}> | Subject: {e['subject']} | Preview: {e['preview'][:120]}"
                    for e in emails
                )
            else:
                outlook_text = "No unread emails"
    except Exception as e:
        outlook_text = f"Could not fetch emails: {str(e)}"

    # 3. Fetch Gemini items (best effort)
    gemini_text = "Gemini not configured"
    try:
        items = await fetch_gemini_items(top=body.max_gemini, db=db)
        if items:
            gemini_text = "\n".join(
                f"- [{i['id']}] {i['title']} ({i['project']}) — {i['status']}"
                for i in items
            )
        else:
            gemini_text = "No pending Gemini items"
    except HTTPException as e:
        gemini_text = f"Gemini unavailable: {e.detail}"
    except Exception as e:
        gemini_text = f"Gemini error: {str(e)}"

    # 4. Get existing manual items for today
    async with db.execute(
        "SELECT text FROM todos WHERE date=? AND source='manual'", (target_date,)
    ) as c:
        manual_rows = await c.fetchall()
    manual_text = "\n".join(f"- {r['text']}" for r in manual_rows) or "None"

    # 5. Call Claude API
    prompt = f"""Build my prioritized daily TODO list for {target_date}.

CARRIED OVER (undone from {yesterday}):
{carried_text}

OUTLOOK UNREAD EMAILS:
{outlook_text}

GEMINI PENDING TICKETS:
{gemini_text}

MANUAL ITEMS already added:
{manual_text}

Instructions:
- For email items: extract the concrete action needed, not just the subject
- For Gemini items: keep the ticket ID in the meta field
- For carried items: keep source as "carry"
- Prioritize by urgency: 1=urgent/today, 2=normal, 3=low/someday
- Max 20 items total, concise text (max 12 words each)
- Return ONLY valid JSON, no markdown, no explanation"""

    headers = {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    payload = {
        "model": "claude-sonnet-4-20250514",
        "max_tokens": 1500,
        "system": (
            'You are a productivity assistant. Return ONLY valid JSON with this exact format: '
            '{"todos":[{"text":"action item","source":"outlook|gemini|carry|manual","meta":"context","priority":1}]}'
        ),
        "messages": [{"role": "user", "content": prompt}],
    }

    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(CLAUDE_API, json=payload, headers=headers)

    if not r.is_success:
        raise HTTPException(r.status_code, f"Claude API error: {r.text[:300]}")

    data = r.json()
    raw_text = "".join(b["text"] for b in data.get("content", []) if b.get("type") == "text")
    raw_text = raw_text.strip().lstrip("```json").lstrip("```").rstrip("```").strip()

    try:
        parsed = json.loads(raw_text)
    except json.JSONDecodeError:
        import re
        m = re.search(r"\{[\s\S]*\}", raw_text)
        if m:
            parsed = json.loads(m.group())
        else:
            raise HTTPException(500, f"Could not parse Claude response: {raw_text[:200]}")

    # 6. Delete auto-generated todos for today (keep manuals), then insert new ones
    await db.execute(
        "DELETE FROM todos WHERE date=? AND source != 'manual'", (target_date,)
    )
    created = []
    for item in parsed.get("todos", []):
        cur = await db.execute(
            "INSERT INTO todos(date,text,source,meta,priority) VALUES(?,?,?,?,?)",
            (target_date, item.get("text",""), item.get("source","ai"), item.get("meta",""), item.get("priority",2))
        )
        await db.commit()
        async with db.execute("SELECT * FROM todos WHERE id=?", (cur.lastrowid,)) as c:
            row = await c.fetchone()
        created.append({
            "id": row["id"], "date": row["date"], "text": row["text"],
            "source": row["source"], "meta": row["meta"] or "",
            "priority": row["priority"], "done": bool(row["done"]),
            "created_at": row["created_at"], "updated_at": row["updated_at"],
        })

    return {
        "date": target_date,
        "generated": len(created),
        "sources": {
            "outlook": "ok" if "From:" in outlook_text else outlook_text,
            "gemini": "ok" if "- [" in gemini_text else gemini_text,
            "carried": len(carried),
        },
        "todos": created,
    }
