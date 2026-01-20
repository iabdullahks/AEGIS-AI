"""
Configuration Service Integration for EvalServer
Handles fetching configuration from centralized Configuration Service
"""
import os
import logging
import requests
import time
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)

CONFIG_SERVICE_URL = os.getenv("CONFIG_SERVICE_URL", "http://localhost:8888")
CONFIG_SERVICE_ENABLED = os.getenv("CONFIG_SERVICE_ENABLED", "false").lower() == "true"
SERVICE_NAME = os.getenv("SERVICE_NAME", "evaluation-service")
NODE_ENV = os.getenv("NODE_ENV", "development")


class ConfigServiceClient:
    """Client for interacting with Configuration Service"""
    
    def __init__(self):
        self.config_cache: Dict[str, Any] = {}
        self.last_fetch_time: float = 0
        self.cache_ttl: int = 60  # 1 minute in seconds
    
    async def fetch_config(self) -> Dict[str, Any]:
        """Fetch configuration from Configuration Service"""
        if not CONFIG_SERVICE_ENABLED:
            logger.info("Configuration Service is disabled, using environment variables")
            return {}
        
        try:
            now = time.time()
            if (now - self.last_fetch_time < self.cache_ttl and 
                len(self.config_cache) > 0):
                logger.debug("Using cached configuration")
                return self.config_cache
            
            response = requests.get(
                f"{CONFIG_SERVICE_URL}/v1/config/{SERVICE_NAME}/{NODE_ENV}",
                timeout=5
            )
            response.raise_for_status()
            
            self.config_cache = response.json()
            self.last_fetch_time = now
            logger.info("Configuration fetched from Configuration Service")
            return self.config_cache
        except Exception as error:
            logger.warning(
                f"Failed to fetch configuration from Configuration Service, "
                f"using defaults: {error}"
            )
            return {}
    
    async def get_config(self, key: str, default_value: Any = None) -> Any:
        """Get a specific configuration value"""
        config = await self.fetch_config()
        return config.get(key, default_value)
    
    async def merge_with_env(self, env_config: Dict[str, Any]) -> Dict[str, Any]:
        """
        Merge fetched configuration with environment variables
        Environment variables take precedence
        """
        remote_config = await self.fetch_config()
        return {**remote_config, **env_config}
    
    def clear_cache(self) -> None:
        """Clear configuration cache"""
        self.config_cache = {}
        self.last_fetch_time = 0
        logger.debug("Configuration cache cleared")


# Global instance
config_service_client = ConfigServiceClient()
