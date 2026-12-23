"""Application settings, read from environment variables or a .env file."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- server ---
    cors_origins: str = "http://localhost:5173,http://localhost:8443,http://localhost:3000"
    max_upload_mb: int = 10
    max_image_side: int = 4096
    max_concurrent_fusions: int = 2

    # --- auth / storage ---
    # AUTH_REQUIRED=false is for local development only: every request is treated as "dev-user".
    auth_required: bool = False
    use_firebase: bool = False  # true -> Firestore + Cloud Storage; false -> local disk
    firebase_credentials_path: str | None = None
    firebase_storage_bucket: str | None = None
    data_dir: str = "./data"

    # --- fusion ---
    # "imagenet" (default), a path to a .pth state dict, or "random" (tests only)
    resnet_weights: str = "imagenet"
    feature_layer: str = "layer1"  # conv1 | layer1 | layer2
    device: str = "auto"  # auto | cpu | cuda
    working_size: int = 512  # larger images are downscaled so the longest side is at most this
    softmax_temperature: float = 0.2

    # --- chatbot ---
    groq_api_key: str | None = None
    chat_model: str = "llama-3.3-70b-versatile"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
