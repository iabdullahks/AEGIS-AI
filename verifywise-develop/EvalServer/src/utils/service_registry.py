"""
Service Registry Integration for EvalServer
Handles registration and discovery with Consul
"""
import os
import logging
import requests
from typing import Optional

logger = logging.getLogger(__name__)

CONSUL_HOST = os.getenv("CONSUL_HOST", "localhost")
CONSUL_PORT = int(os.getenv("CONSUL_PORT", "8500"))
CONSUL_URL = f"http://{CONSUL_HOST}:{CONSUL_PORT}"

SERVICE_NAME = os.getenv("SERVICE_NAME", "evaluation-service")
SERVICE_ID = os.getenv("SERVICE_ID", f"{SERVICE_NAME}-1")
SERVICE_HOST = os.getenv("SERVICE_HOST", "localhost")
SERVICE_PORT = int(os.getenv("LLM_EVALS_PORT", "8000"))


async def register_service() -> None:
    """Register the Evaluation Service with Consul"""
    try:
        service_definition = {
            "ID": SERVICE_ID,
            "Name": SERVICE_NAME,
            "Address": SERVICE_HOST,
            "Port": SERVICE_PORT,
            "Check": {
                "HTTP": f"http://{SERVICE_HOST}:{SERVICE_PORT}/health",
                "Interval": "10s",
                "Timeout": "5s",
                "DeregisterCriticalServiceAfter": "30s",
            },
            "Tags": ["evaluation", "microservice", "llm", "deepeval", "python"],
        }

        response = requests.put(
            f"{CONSUL_URL}/v1/agent/service/register",
            json=service_definition,
            timeout=5
        )
        response.raise_for_status()
        logger.info(f"Service registered with Consul: {SERVICE_ID}")
    except Exception as error:
        logger.error(f"Failed to register service with Consul: {error}")
        # Don't raise error to allow service to start even if Consul is unavailable


async def deregister_service() -> None:
    """Deregister the Evaluation Service from Consul"""
    try:
        response = requests.put(
            f"{CONSUL_URL}/v1/agent/service/deregister/{SERVICE_ID}",
            timeout=5
        )
        response.raise_for_status()
        logger.info(f"Service deregistered from Consul: {SERVICE_ID}")
    except Exception as error:
        logger.error(f"Failed to deregister service from Consul: {error}")


async def discover_service(service_name: str) -> Optional[str]:
    """Discover a service by name from Consul"""
    try:
        response = requests.get(
            f"{CONSUL_URL}/v1/health/service/{service_name}",
            params={"passing": True},
            timeout=5
        )
        response.raise_for_status()
        
        services = response.json()
        if services and len(services) > 0:
            service = services[0]["Service"]
            return f"http://{service['Address']}:{service['Port']}"
        
        return None
    except Exception as error:
        logger.error(f"Failed to discover service {service_name}: {error}")
        return None
