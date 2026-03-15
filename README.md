# Daily TODO

A self-hosted daily task manager that synthesizes items from Outlook (Microsoft Graph), Countersoft Gemini, and yesterday's undone tasks — using Claude AI to prioritize them.

```
┌─────────────────────────────────────────────────────┐
│  Outlook (unread emails)  ─┐                        │
│  Gemini (pending tickets) ─┼─► Python backend       │
│  Yesterday's undone items ─┘    (FastAPI + SQLite)  │
│                                        │            │
│                                   Claude API        │
│                                   (synthesis)       │
│                                        │            │
│                               React frontend        │
│                               localhost:5173        │
└─────────────────────────────────────────────────────┘
```

## Quick start (Docker)

```bash
# 1. Clone / download the project
cd daily-todo

# 2. Start everything
docker compose up --build

# 3. Open http://localhost:5173
```

## First-time setup

### 1. Anthropic API key

Go to [console.anthropic.com](https://console.anthropic.com) → API Keys → Create key.
Paste it in Settings → Anthropic API.

### 2. Outlook (Microsoft Graph)

Register a free app in Azure AD:

1. Go to [portal.azure.com](https://portal.azure.com)
2. **Azure Active Directory → App registrations → New registration**
3. Name: `Daily TODO`
4. Redirect URI: `http://localhost:5173/auth/callback` — type **Single-page application (SPA)**
5. **API permissions → Add → Microsoft Graph → Delegated → `Mail.Read`**
6. Copy the **Application (client) ID**

Paste the Client ID in **Settings → Outlook**, then click **Connect Outlook**.

- Personal Outlook account → leave Tenant ID as `common`
- Corporate Microsoft 365 → paste your Tenant ID (found in Azure AD → Overview)

### 3. Countersoft Gemini

In Settings → Gemini, enter:
- **Base URL**: e.g. `https://gemini.yourcompany.com`
- **Username**: your Gemini login email
- **Password**: your Gemini password

The backend calls the Gemini REST API directly (no CORS issues, because it runs server-side).

## Daily usage

1. Open `http://localhost:5173`
2. Click **Generate today's list**
3. Claude fetches Outlook + Gemini + carried items and builds a prioritized list
4. Check off tasks as you go — undone ones carry over tomorrow automatically

## Development mode (hot reload)

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

## Project structure

```
daily-todo/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── database.py          # SQLite setup (aiosqlite)
│   ├── models.py            # Pydantic schemas
│   ├── routers/
│   │   ├── todos.py         # CRUD + carry-over
│   │   ├── outlook.py       # OAuth + Graph API
│   │   ├── gemini.py        # Countersoft REST API
│   │   ├── generate.py      # Claude synthesis
│   │   └── settings.py      # App config
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Dashboard.tsx    # Main view
│   │   │   ├── TodoItem.tsx     # Single todo row
│   │   │   ├── SettingsPage.tsx # All config
│   │   │   ├── Layout.tsx       # Sidebar nav
│   │   │   └── AuthCallback.tsx # OAuth redirect handler
│   │   ├── services/
│   │   │   ├── api.ts           # All API calls
│   │   │   └── pkce.ts          # OAuth PKCE utils
│   │   └── index.css
│   ├── nginx.conf
│   ├── Dockerfile           # Production (nginx)
│   └── Dockerfile.dev       # Dev (vite)
├── docker-compose.yml
├── docker-compose.dev.yml
└── README.md
```

## Token cost

~1,200 tokens per generation (~$0.007). If you generate once per day: **~$2.50/year**.
