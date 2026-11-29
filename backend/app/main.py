"""Application factory. Run with: uvicorn app.main:create_app --factory"""

import logging
import subprocess
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import router
from app.auth import TokenVerifier
from app.config import ROOT_DIR, Settings
from app.db import Database
from app.rate_limit import RateLimiter
from app.setup_db import setup_database
from app.understanding.llm import GeminiProvider, UnderstandingProvider

logger = logging.getLogger(__name__)
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
}


def _embedded_database() -> str:
    """Local mode without DATABASE_URL: run a private PostgreSQL in .localdb/."""
    import pgserver

    # After a force-killed run, crash recovery can outlast pgserver's start timeout.
    for attempt in range(1, 5):
        try:
            server = pgserver.get_server(ROOT_DIR / ".localdb", cleanup_mode="stop")
            break
        except subprocess.TimeoutExpired:
            if attempt == 4:
                raise
            logger.warning("Local database is still recovering, retrying")
            time.sleep(15)
    url = server.get_uri()
    setup_database(url, local=True)
    return url


def create_app(
    settings: Settings | None = None, provider: UnderstandingProvider | None = None
) -> FastAPI:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    for noisy in ("pgserver", "httpx"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    settings = settings or Settings()
    if provider is None and settings.gemini_api_key:
        provider = GeminiProvider(settings.gemini_api_key, settings.gemini_model)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.database = Database(settings.database_url or _embedded_database())
        yield
        app.state.database.close()

    app = FastAPI(title="Saffron AI", lifespan=lifespan)
    app.state.settings = settings
    app.state.provider = provider
    app.state.verifier = TokenVerifier(settings)
    app.state.rate_limiter = RateLimiter(settings.chat_rate_limit_per_minute)

    @app.exception_handler(Exception)
    async def unexpected(request: Request, error: Exception) -> JSONResponse:
        # Details go to the log only; the customer gets a plain message with no internals.
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            {"detail": "Something went wrong on our side. Please try again."}, status_code=500
        )

    @app.middleware("http")
    async def security_headers(request, call_next):
        response = await call_next(request)
        response.headers.update(SECURITY_HEADERS)
        # Built assets have content hashes in their names, so they can be kept for good.
        # Everything else must be checked again, or an old page would ask for files that a
        # new deploy has removed.
        if request.url.path.startswith("/assets/"):
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        else:
            response.headers.setdefault("Cache-Control", "no-cache")
        return response

    app.include_router(router)
    if FRONTEND_DIST.is_dir():
        app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
    return app
