import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from prometheus_fastapi_instrumentator import Instrumentator
import structlog

from .config import settings
from .logging_config import configure_logging, get_logger
from .database import Base, engine
from .routers import auth, items, users, health, stats as stats_router
from .routers.stats import record_request

configure_logging()
log = get_logger("app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    log.info("startup", env=settings.app_env)
    yield
    log.info("shutdown")


app = FastAPI(
    title="Scalable Backend API Engine",
    version="1.0.0",
    description="Production-grade FastAPI platform with PostgreSQL, structured logging, and Kubernetes-ready deployment.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")] if settings.cors_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_logger(request: Request, call_next):
    rid = request.headers.get("x-request-id") or uuid.uuid4().hex
    structlog.contextvars.bind_contextvars(request_id=rid, path=request.url.path, method=request.method)
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception as exc:
        log.exception("unhandled_exception", err=str(exc))
        raise
    finally:
        dur_s = time.perf_counter() - start
        status = getattr(locals().get("response"), "status_code", 500)
        record_request(dur_s, status)
        log.info("request", status=status, duration_ms=round(dur_s * 1000, 2))
        structlog.contextvars.clear_contextvars()
    response.headers["x-request-id"] = rid
    return response


Instrumentator().instrument(app).expose(app, endpoint="/metrics")

app.include_router(health.router, prefix="/api", tags=["health"])
app.include_router(stats_router.router, prefix="/api", tags=["stats"])
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(items.router, prefix="/api/items", tags=["items"])


# ---- Public-facing demo: serve the React build at "/" --------------------
_STATIC_DIR = Path(os.environ.get("STATIC_DIR", "/app/static"))
if _STATIC_DIR.is_dir():
    app.mount("/static", StaticFiles(directory=_STATIC_DIR / "static"), name="static")

    @app.get("/", include_in_schema=False)
    def root_index():
        return FileResponse(_STATIC_DIR / "index.html")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa_fallback(full_path: str):
        # API and metrics paths are handled by their own routers, so we never reach here for them.
        candidate = _STATIC_DIR / full_path
        if candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(_STATIC_DIR / "index.html")
