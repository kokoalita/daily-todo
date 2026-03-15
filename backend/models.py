from pydantic import BaseModel
from typing import Optional, Literal
from datetime import date

class TodoCreate(BaseModel):
    text: str
    source: Literal["manual", "outlook", "gemini", "carry"] = "manual"
    meta: str = ""
    priority: int = 2
    date: Optional[str] = None

class TodoUpdate(BaseModel):
    text: Optional[str] = None
    done: Optional[bool] = None
    priority: Optional[int] = None

class Todo(BaseModel):
    id: int
    date: str
    text: str
    source: str
    meta: str
    priority: int
    done: bool
    created_at: str
    updated_at: str

class OAuthCallbackRequest(BaseModel):
    code: str
    code_verifier: str

class TokenResponse(BaseModel):
    connected: bool
    expires_at: Optional[int] = None

class GenerateRequest(BaseModel):
    date: Optional[str] = None
    max_emails: int = 10
    max_gemini: int = 15

class SettingUpsert(BaseModel):
    value: str

class AppSettings(BaseModel):
    azure_client_id: Optional[str] = None
    azure_tenant_id: Optional[str] = None
    gemini_url: Optional[str] = None
    gemini_user: Optional[str] = None
    gemini_pass: Optional[str] = None
    gemini_api_token: Optional[str] = None
    max_emails: Optional[str] = "10"
    max_gemini: Optional[str] = "15"
    anthropic_api_key: Optional[str] = None
