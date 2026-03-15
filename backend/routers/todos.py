from fastapi import APIRouter, Depends, HTTPException
from datetime import date
import aiosqlite
from database import get_db
from models import Todo, TodoCreate, TodoUpdate

router = APIRouter()

def row_to_todo(row) -> dict:
    return {
        "id": row["id"],
        "date": row["date"],
        "text": row["text"],
        "source": row["source"],
        "meta": row["meta"] or "",
        "priority": row["priority"],
        "done": bool(row["done"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }

@router.get("/")
async def get_todos(date: str = None, db: aiosqlite.Connection = Depends(get_db)):
    target = date or str(date.today()) if date is None else date
    if date is None:
        from datetime import date as dt
        target = str(dt.today())
    async with db.execute(
        "SELECT * FROM todos WHERE date = ? ORDER BY done ASC, priority ASC, id ASC",
        (target,)
    ) as cursor:
        rows = await cursor.fetchall()
    return [row_to_todo(r) for r in rows]

@router.post("/", status_code=201)
async def create_todo(body: TodoCreate, db: aiosqlite.Connection = Depends(get_db)):
    from datetime import date as dt
    target_date = body.date or str(dt.today())
    cursor = await db.execute(
        "INSERT INTO todos (date, text, source, meta, priority) VALUES (?,?,?,?,?)",
        (target_date, body.text, body.source, body.meta, body.priority)
    )
    await db.commit()
    async with db.execute("SELECT * FROM todos WHERE id = ?", (cursor.lastrowid,)) as c:
        row = await c.fetchone()
    return row_to_todo(row)

@router.patch("/{todo_id}")
async def update_todo(todo_id: int, body: TodoUpdate, db: aiosqlite.Connection = Depends(get_db)):
    fields, values = [], []
    if body.text is not None:
        fields.append("text = ?"); values.append(body.text)
    if body.done is not None:
        fields.append("done = ?"); values.append(int(body.done))
    if body.priority is not None:
        fields.append("priority = ?"); values.append(body.priority)
    if not fields:
        raise HTTPException(400, "Nothing to update")
    fields.append("updated_at = datetime('now')")
    values.append(todo_id)
    await db.execute(f"UPDATE todos SET {', '.join(fields)} WHERE id = ?", values)
    await db.commit()
    async with db.execute("SELECT * FROM todos WHERE id = ?", (todo_id,)) as c:
        row = await c.fetchone()
    if not row:
        raise HTTPException(404, "Todo not found")
    return row_to_todo(row)

@router.delete("/{todo_id}", status_code=204)
async def delete_todo(todo_id: int, db: aiosqlite.Connection = Depends(get_db)):
    await db.execute("DELETE FROM todos WHERE id = ?", (todo_id,))
    await db.commit()

@router.post("/carry")
async def carry_undone(db: aiosqlite.Connection = Depends(get_db)):
    """Carry undone items from yesterday to today."""
    from datetime import date as dt, timedelta
    today = str(dt.today())
    yesterday = str(dt.today() - timedelta(days=1))
    async with db.execute(
        "SELECT * FROM todos WHERE date = ? AND done = 0", (yesterday,)
    ) as c:
        rows = await c.fetchall()
    carried = []
    for r in rows:
        cur = await db.execute(
            "INSERT INTO todos (date, text, source, meta, priority) VALUES (?,?,?,?,?)",
            (today, r["text"], "carry", r["meta"] or "", r["priority"])
        )
        await db.commit()
        async with db.execute("SELECT * FROM todos WHERE id = ?", (cur.lastrowid,)) as c2:
            new_row = await c2.fetchone()
        carried.append(row_to_todo(new_row))
    return {"carried": len(carried), "todos": carried}
