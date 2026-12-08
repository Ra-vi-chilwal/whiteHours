import json
from typing import Annotated, Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    app_name: str = "Whiteboard Hour API"
    debug: bool = False
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30

    # Refresh cookie. Local: lax + secure=false.
    # Frontend aur backend alag domains pe hon (Vercel + Render): COOKIE_SAMESITE=none + COOKIE_SECURE=true
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    # Frontend origins allowed to call the API with cookies. Koi bhi format chalega:
    # ["https://a.vercel.app"]  ya  https://a.vercel.app,https://b.com  ya  khaali
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    # Dev convenience: any localhost port (Vite moves to 5174+ when 5173 is busy). Set to "" in production.
    cors_origin_regex: str = r"http://(localhost|127\.0\.0\.1)(:\d+)?"

    # Claude (optional). Bina key ke app offline chalta hai: extractive answers + keyword rubric scoring.
    anthropic_api_key: str | None = None
    claude_model: str = "claude-opus-5-5"
    # "auto" = key ho to Claude, warna offline; "off" = hamesha offline
    llm_mode: str = "auto"
    # Retrieval: is score se kam top hit ho to /ask "refused" bolta hai
    ask_min_score: float = 1.2

    @field_validator("database_url")
    @classmethod
    def _use_psycopg_driver(cls, url: str) -> str:
        # Neon/Render "postgres://" ya "postgresql://" URL dete hain; SQLAlchemy ko psycopg driver batana padta hai
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _parse_origins(cls, v):
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("["):
                v = json.loads(v)
            else:
                v = v.split(",")
        # Browser origin ke end mein "/" nahi hota; "https://x.vercel.app/" likha ho to match nahi karega
        return [o.strip().strip('"').rstrip("/") for o in v if o and o.strip()]

    @model_validator(mode="after")
    def _samesite_none_needs_secure(self) -> "Settings":
        # Browser SameSite=None cookie ko bina Secure ke reject kar deta hai, aur login chupchaap toot jaata hai
        if self.cookie_samesite == "none" and not self.cookie_secure:
            raise ValueError("COOKIE_SAMESITE=none needs COOKIE_SECURE=true")
        return self


settings = Settings()
