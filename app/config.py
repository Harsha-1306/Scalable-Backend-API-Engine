"""Environment-driven configuration. Fails fast if required vars are missing."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    database_url: str
    log_level: str = "INFO"
    jwt_secret: str = "dev-secret"
    jwt_expires_minutes: int = 60
    cors_origins: str = "*"

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")


settings = Settings()
