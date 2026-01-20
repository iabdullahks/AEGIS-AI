"""
Health Check Router for EvalServer
Provides health check and readiness endpoints for Kubernetes
"""
from fastapi import APIRouter, Response
from database.redis import get_redis
import asyncpg
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/health")
async def health_check():
    """
    Basic health check endpoint
    Returns 200 if service is running
    """
    return {
        "status": "healthy",
        "service": "evaluation-service",
        "version": "1.0.0"
    }


@router.get("/health/ready")
async def readiness_check():
    """
    Readiness check endpoint
    Checks if service is ready to accept traffic (database and redis connections)
    """
    health_status = {
        "status": "ready",
        "service": "evaluation-service",
        "checks": {}
    }
    
    all_healthy = True
    
    # Check database connection
    try:
        db_user = os.getenv("DB_USER", "postgres")
        db_password = os.getenv("DB_PASSWORD", "test")
        db_host = os.getenv("DB_HOST", "localhost")
        db_port = os.getenv("DB_PORT", "5432")
        db_name = os.getenv("DB_NAME", "verifywise")
        
        conn = await asyncpg.connect(
            user=db_user,
            password=db_password,
            host=db_host,
            port=db_port,
            database=db_name,
            timeout=5
        )
        await conn.close()
        health_status["checks"]["database"] = "healthy"
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        health_status["checks"]["database"] = "unhealthy"
        all_healthy = False
    
    # Check Redis connection
    try:
        redis = await get_redis()
        await redis.ping()
        health_status["checks"]["redis"] = "healthy"
    except Exception as e:
        logger.error(f"Redis health check failed: {e}")
        health_status["checks"]["redis"] = "unhealthy"
        all_healthy = False
    
    if not all_healthy:
        health_status["status"] = "not_ready"
        return Response(
            content=str(health_status),
            status_code=503,
            media_type="application/json"
        )
    
    return health_status


@router.get("/health/live")
async def liveness_check():
    """
    Liveness check endpoint
    Returns 200 if service is alive (for Kubernetes liveness probe)
    """
    return {
        "status": "alive",
        "service": "evaluation-service"
    }
