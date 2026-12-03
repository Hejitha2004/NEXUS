from app.services.container_alert_service import container_alert_service
from fastapi import APIRouter, HTTPException, Query
from app.services.history_service import history_service



from fastapi import APIRouter, HTTPException
from docker.errors import DockerException, NotFound

from app.services.docker_service import docker_service

router = APIRouter(
    prefix="/api/v1/docker",
    tags=["Docker Monitoring"]
)

@router.get("/containers")
def get_containers():
    try:
        containers = docker_service.get_containers()

        return {
            "total": len(containers),
            "containers": containers
        }

    except DockerException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Docker connection failed: {str(error)}"
        )

@router.get("/containers/{container_id}/stats")
def get_container_stats(container_id: str):
    try:
        stats = docker_service.get_container_stats(container_id)

        if "error" in stats:
            raise HTTPException(
                status_code=409,
                detail=stats["error"]
            )

        return stats

    except NotFound:
        raise HTTPException(
            status_code=404,
            detail="Container not found"
        )

    except DockerException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Docker stats failed: {str(error)}"
        )

@router.post("/containers/{container_id}/start")
def start_container(container_id: str):
    try:
        name = docker_service.start_container(container_id)

        return {
            "message": "Container started successfully",
            "container": name
        }

    except NotFound:
        raise HTTPException(status_code=404, detail="Container not found")

    except DockerException as error:
        raise HTTPException(status_code=503, detail=str(error))

@router.post("/containers/{container_id}/stop")
def stop_container(container_id: str):
    try:
        name = docker_service.stop_container(container_id)

        return {
            "message": "Container stopped successfully",
            "container": name
        }

    except NotFound:
        raise HTTPException(status_code=404, detail="Container not found")

    except DockerException as error:
        raise HTTPException(status_code=503, detail=str(error))

@router.post("/containers/{container_id}/restart")
def restart_container(container_id: str):
    try:
        name = docker_service.restart_container(container_id)

        return {
            "message": "Container restarted successfully",
            "container": name
        }

    except NotFound:
        raise HTTPException(status_code=404, detail="Container not found")

    except DockerException as error:
        raise HTTPException(status_code=503, detail=str(error))





from fastapi import Query
from app.services.history_service import history_service


@router.get("/containers/{container_id}/history")
def get_container_history(
    container_id: str,
    hours: int = Query(default=1, ge=1, le=168)
):
    try:
        return history_service.get_container_history(
            container_id,
            hours
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve container history: {str(error)}"
        )
@router.get("/alerts")
def get_container_alerts():
    try:
        return container_alert_service.get_container_alerts()

    except DockerException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Container alert service failed: {str(error)}"
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve container alerts: {str(error)}"
        )
