from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    app_name: str = "Whiteboard Hour API"
    debug: bool = False
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    cookie_secure: bool = False
    # Frontend origins allowed to call the API with cookies. .env mein JSON list: CORS_ORIGINS=["https://app.example.com"]
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    # Dev convenience: any localhost port (Vite moves to 5174+ when 5173 is busy). Set to "" in production.
    cors_origin_regex: str = r"http://(localhost|127\.0\.0\.1)(:\d+)?"

    # Claude (optional). Bina key ke app offline chalta hai: extractive answers + keyword rubric scoring.
    anthropic_api_key: str | None = None
    claude_model: str = "claude-opus-5-5"
    # "auto" = key ho to Claude, warna offline; "off" = hamesha offline
    llm_mode: str = "auto"
    # Retrieval: is score se kam top hit ho to /ask "refused" bolta hai
    ask_min_score: float = 1.2


settings = Settings()
