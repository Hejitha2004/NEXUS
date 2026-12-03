
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.docker import router as docker_router
from app.api.metrics import router as metrics_router
from app.services.history_collector import collect_container_metrics


@asynccontextmanager
async def lifespan(app: FastAPI):
    collector_task = asyncio.create_task(
        collect_container_metrics()
    )

    print("NEXUS: Historical metrics collector started")

    yield

    collector_task.cancel()

    try:
        await collector_task
    except asyncio.CancelledError:
        pass

    print("NEXUS: Historical metrics collector stopped")


app = FastAPI(
    title="NEXUS Infrastructure Monitoring API",
    description="Container and Network Infrastructure Monitoring Platform",
    version="1.0.0",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "application": "NEXUS",
        "message": "Infrastructure Monitoring Platform",
        "status": "Running"
    }


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "service": "NEXUS Backend"
    }


app.include_router(docker_router)
app.include_router(metrics_router)
