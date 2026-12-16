"""Settings, read once from environment variables and backend/.env.

Import `settings` everywhere instead of reading os.environ directly.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    client_origin: str = "http://localhost:5173"
    # 127.0.0.1 = this machine only. 0.0.0.0 = open to the local network (also read by the Vite dev server).
    app_host: str = "127.0.0.1"
    app_env: str = "development"
    log_level: str = "INFO"

    # How the backend reaches SAP: direct | relay | bridge (see app/integrations/sap/transport.py)
    sap_connection_mode: str = "direct"
    sap_base_url: str = ""
    sap_relay_url: str = ""
    sap_bridge_user: str = ""
    sap_username: str = ""
    sap_password: SecretStr = SecretStr("")
    sap_client: str = "100"
    sap_timeout_seconds: float = 30
    sap_verify_ssl: bool = True

    # Local sign-in store (SQLite). Holds users and sessions only, never business data.
    auth_db_path: str = str(Path(__file__).resolve().parents[2] / "data" / "auth.db")
    # Seeds the three prototype accounts when missing. Switched off in production.
    seed_demo_users: bool = True
    session_idle_minutes: int = 30
    session_max_hours: int = 8

    # FS TPI identity-verification services, one URL per check (PAN, GSTIN, AADHAAR, UDYAM, BANK). Blank = that check is
    # not set up, so the screen does not ask for it. Backend only: never sent to the browser.
    # The same checks may be listed in a JSON file ({"PAN": url, "GSTIN": url, ...}), read on every call; it wins over the URLs below.
    verification_services_file: str = str(Path(__file__).resolve().parents[2] / "config" / "verification-services.json")
    tpi_pan_url: str = ""
    tpi_gstin_url: str = ""
    tpi_aadhaar_url: str = ""
    tpi_udyam_url: str = ""
    tpi_bank_url: str = ""
    tpi_timeout_seconds: float = 20

    @property
    def is_open_network(self) -> bool:
        return self.app_host.strip() == "0.0.0.0"

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
