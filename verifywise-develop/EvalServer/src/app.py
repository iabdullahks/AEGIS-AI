import os
import dotenv
dotenv.load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.deepeval import router as deepeval
from routers.deepeval_projects import router as deepeval_projects
from routers.evaluation_logs import router as evaluation_logs
from routers.deepeval_orgs import router as deepeval_orgs
from routers.deepeval_arena import router as deepeval_arena
from routers.health import router as health_router
from routers.metrics import router as metrics_router
from middlewares.middleware import TenantMiddleware
from database.redis import close_redis
from alembic.config import Config
from alembic import command

# Import microservice utilities
from utils.structured_logging import setup_structured_logging, get_logger
from utils.tracing import TracingMiddleware
from utils.metrics import MetricsMiddleware, service_health_status, database_connection_status, redis_connection_status
from utils.service_registry import register_service, deregister_service
from utils.config_service import config_service_client
from utils.event_publisher import event_publisher
from utils.event_subscriber import event_subscriber
from services.event_subscription_service import event_subscription_service

# Setup structured logging
setup_structured_logging()
logger = get_logger(__name__)

def run_migrations():
    logger.info("Running migrations...")
    try:
        import subprocess
        result = subprocess.run(
            ["alembic", "upgrade", "head"],
            capture_output=True,
            text=True,
            timeout=30
        )
        if result.returncode == 0:
            logger.info("Migrations completed successfully")
        else:
            logger.warning(f"Migrations failed: {result.stderr}")
    except subprocess.TimeoutExpired:
        logger.warning("Migrations timed out, continuing anyway")
    except Exception as e:
        logger.warning(f"Migrations skipped or failed: {e}")

async def shutdown_redis():
    await close_redis()
    redis_connection_status.set(0)

async def startup_event():
    """Startup event handler"""
    logger.info("Starting Evaluation Service...")
    
    # Fetch configuration from Configuration Service
    try:
        await config_service_client.fetch_config()
        logger.info("Configuration fetched from Configuration Service")
    except Exception as error:
        logger.warning(f"Failed to fetch remote configuration, using environment variables: {error}")
    
    # Run database migrations
    run_migrations()
    database_connection_status.set(1)
    
    # Set Redis connection status
    redis_connection_status.set(1)
    
    # Connect to event bus for publishing
    try:
        await event_publisher.connect()
        logger.info("Connected to event bus for publishing")
    except Exception as error:
        logger.warning(f"Failed to connect to event bus for publishing: {error}")
    
    # Connect to event bus for subscriptions
    try:
        await event_subscriber.connect()
        logger.info("Connected to event bus for subscriptions")
    except Exception as error:
        logger.warning(f"Failed to connect to event bus for subscriptions: {error}")
    
    # Initialize event subscriptions
    try:
        await event_subscription_service.initialize_subscriptions()
        logger.info("Event subscriptions initialized")
    except Exception as error:
        logger.warning(f"Failed to initialize event subscriptions: {error}")
    
    # Register service with service registry
    await register_service()
    logger.info("Service registered with service registry")
    
    # Set service health status
    service_health_status.set(1)
    logger.info("Evaluation Service started successfully")

async def shutdown_event():
    """Shutdown event handler"""
    logger.info("Shutting down Evaluation Service...")
    service_health_status.set(0)
    
    # Deregister from service registry
    await deregister_service()
    logger.info("Service deregistered from service registry")
    
    # Close event subscriber connection
    try:
        await event_subscriber.close()
        logger.info("Event subscriber connection closed")
    except Exception as error:
        logger.warning(f"Failed to close event subscriber connection: {error}")
    
    # Close event publisher connection
    try:
        await event_publisher.close()
        logger.info("Event publisher connection closed")
    except Exception as error:
        logger.warning(f"Failed to close event publisher connection: {error}")
    
    # Close Redis connection
    await shutdown_redis()
    logger.info("Redis connection closed")
    
    # Set database connection status
    database_connection_status.set(0)
    logger.info("Evaluation Service shutdown complete")

app = FastAPI(
    on_startup=[startup_event],
    on_shutdown=[shutdown_event]
)

# enable CORS
origins = [os.environ.get("BACKEND_URL") or "http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add microservice middleware
SERVICE_NAME = os.getenv("SERVICE_NAME", "evaluation-service")
app.add_middleware(TracingMiddleware, service_name=SERVICE_NAME)
app.add_middleware(MetricsMiddleware)
app.add_middleware(TenantMiddleware)

@app.on_event("startup")
def startup_event_sync():
    """Synchronous startup event for migrations"""
    run_migrations()

@app.get("/")
def root():
    return {"message": "Welcome to the Eval Server!", "service": "evaluation-service", "version": "1.0.0"}

# Include routers
app.include_router(health_router, tags=["Health"])
app.include_router(metrics_router, tags=["Metrics"])
app.include_router(deepeval, prefix="/deepeval", tags=["DeepEval"])
app.include_router(deepeval_projects, prefix="/deepeval", tags=["DeepEval Projects"])
app.include_router(deepeval_orgs, prefix="/deepeval", tags=["DeepEval Orgs"])
app.include_router(deepeval_arena, prefix="/deepeval", tags=["DeepEval Arena"])
app.include_router(evaluation_logs, tags=["Evaluation Logs & Monitoring"])

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("LLM_EVALS_PORT", 8000))
    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=True)
