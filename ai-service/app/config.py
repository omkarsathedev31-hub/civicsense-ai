"""Settings, read from environment variables (or ai-service/.env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SERVICE_TOKEN = os.getenv("AI_SERVICE_TOKEN", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_TIMEOUT = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "20"))
GEMINI_USE_IMAGES = os.getenv("GEMINI_USE_IMAGES", "false").lower() == "true"

MODEL_DIR = Path(os.getenv("MODEL_DIR", BASE_DIR / "models"))
VISION_MODEL_PATH = MODEL_DIR / "clip_vision_quantized.onnx"
LABEL_EMBEDDINGS_PATH = BASE_DIR / "app" / "label_embeddings.json"
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
# For small servers (512 MB): one thread and no memory kept in reserve. Slower with several users at once.
LOW_MEMORY = os.getenv("LOW_MEMORY", "false").lower() == "true"
