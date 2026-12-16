"""Starts the backend on the host set in .env (APP_HOST), so the same command serves localhost or the whole local network.

    python backend/serve.py            # no reload (npm start)
    python backend/serve.py --reload   # reload on code changes (npm run backend)

Run it from the project root so the root .env is found. APP_HOST=0.0.0.0 opens the backend to the local network.
"""

import sys
from pathlib import Path

import uvicorn

from app.core.config import settings

PORT = 5055

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        app_dir=str(Path(__file__).resolve().parent),
        host=settings.app_host,
        port=PORT,
        reload="--reload" in sys.argv,
    )
