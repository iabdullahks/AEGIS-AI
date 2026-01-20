"""
Metrics Router for EvalServer
Exposes Prometheus metrics endpoint
"""
from fastapi import APIRouter, Response
from utils.metrics import get_metrics, get_metrics_content_type

router = APIRouter()


@router.get("/metrics")
async def metrics_endpoint():
    """
    Prometheus metrics endpoint
    Returns metrics in Prometheus format
    """
    metrics_data = get_metrics()
    return Response(
        content=metrics_data,
        media_type=get_metrics_content_type()
    )
