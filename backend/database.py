import aiosqlite
import os

DB_PATH = os.getenv("DB_PATH", "/data/todos.db")

async def get_db():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        yield db

async def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript("""
            CREATE TABLE IF NOT EXISTS todos (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                date        TEXT NOT NULL,
                text        TEXT NOT NULL,
                source      TEXT NOT NULL DEFAULT 'manual',
                meta        TEXT DEFAULT '',
                priority    INTEGER DEFAULT 2,
                done        INTEGER DEFAULT 0,
                created_at  TEXT DEFAULT (datetime('now')),
                updated_at  TEXT DEFAULT (datetime('now'))
            );

            CREATE INDEX IF NOT EXISTS idx_todos_date ON todos(date);

            CREATE TABLE IF NOT EXISTS app_settings (
                key         TEXT PRIMARY KEY,
                value       TEXT NOT NULL,
                updated_at  TEXT DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS oauth_tokens (
                provider        TEXT PRIMARY KEY,
                access_token    TEXT NOT NULL,
                refresh_token   TEXT,
                expires_at      INTEGER,
                updated_at      TEXT DEFAULT (datetime('now'))
            );
        """)
        await db.commit()
