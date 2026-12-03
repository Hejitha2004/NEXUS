from app.services.network_alert_service import network_alert_service
from fastapi import APIRouter, HTTPException, Query
import requests

from app.services.prometheus_service import prometheus_service

router = APIRouter(
    prefix="/api/v1/metrics",
    tags=["Infrastructure Metrics"]
)


@router.get("/targets")
def get_monitoring_targets():
    try:
        return prometheus_service.get_targets()

    except requests.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Prometheus connection failed: {str(error)}"
        )


@router.get("/overview")
def get_metrics_overview():
    try:
        return prometheus_service.get_overview()

    except requests.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Prometheus metrics query failed: {str(error)}"
        )


@router.get("/history")
def get_metrics_history(
    hours: int = Query(default=1, ge=1, le=24)
):
    try:
        return prometheus_service.get_history(hours)

    except requests.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Prometheus history query failed: {str(error)}"
        )


@router.get("/network/interfaces")
def get_network_interfaces():
    try:
        return prometheus_service.get_network_interfaces()

    except requests.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Network interface metrics unavailable: {str(error)}"
        )

@router.get("/network/interfaces/history")
def get_interface_history(
    hours: int = Query(default=1, ge=1, le=24)
):
    try:
        return prometheus_service.get_interface_history(hours)

    except requests.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Interface history unavailable: {str(error)}"
        )



@router.get("/network/alerts")
def get_network_alerts():
    try:
        return network_alert_service.get_network_alerts()

    except requests.RequestException as error:
        raise HTTPException(
            status_code=503,
            detail=f"Network alert service unavailable: {str(error)}"
        )
