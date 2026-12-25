
"""FastAPI application entry point."""

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import initialize_database
from app.routes import (
    credentials,
    dashboard,
    decoys,
    environment,
    events,
    evidence,
    health,
    incidents,
    journeys,
    resources,
)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    initialize_database()
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Local-only synthetic deception and incident investigation API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type"],
)

app.include_router(health.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(events.router, prefix="/api")
app.include_router(incidents.router, prefix="/api")
app.include_router(credentials.router, prefix="/api")
app.include_router(decoys.router, prefix="/api")
app.include_router(journeys.router, prefix="/api")
app.include_router(journeys.credential_journeys_router, prefix="/api")
app.include_router(evidence.router, prefix="/api")
app.include_router(environment.router, prefix="/api")
app.include_router(resources.router, prefix="/api")


@app.get("/")
def root() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "status": "ready",
        "notice": "Local demo using synthetic resources only.",
    }
