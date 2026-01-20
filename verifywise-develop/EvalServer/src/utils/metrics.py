"""
Prometheus Metrics for EvalServer
Handles metrics collection and exposure for monitoring
"""
import os
import logging
import time
from prometheus_client import (
    Counter, Histogram, Gauge, CollectorRegistry,
    generate_latest, CONTENT_TYPE_LATEST
)
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger(__name__)

# Create a custom registry
registry = CollectorRegistry()

# HTTP request metrics
http_request_duration = Histogram(
    'evaluation_service_http_request_duration_seconds',
    'Duration of HTTP requests in seconds',
    ['method', 'route', 'status_code'],
    buckets=[0.1, 0.5, 1, 2, 5, 10],
    registry=registry
)

http_request_total = Counter(
    'evaluation_service_http_requests_total',
    'Total number of HTTP requests',
    ['method', 'route', 'status_code'],
    registry=registry
)

# Evaluation metrics
evaluations_started_total = Counter(
    'evaluation_service_evaluations_started_total',
    'Total number of evaluations started',
    ['evaluation_type'],
    registry=registry
)

evaluations_completed_total = Counter(
    'evaluation_service_evaluations_completed_total',
    'Total number of evaluations completed',
    ['evaluation_type', 'status'],
    registry=registry
)

evaluation_duration = Histogram(
    'evaluation_service_evaluation_duration_seconds',
    'Duration of evaluation operations',
    ['evaluation_type'],
    buckets=[1, 5, 10, 30, 60, 120, 300],
    registry=registry
)

# Test suite metrics
test_suites_executed_total = Counter(
    'evaluation_service_test_suites_executed_total',
    'Total number of test suites executed',
    ['status'],
    registry=registry
)

test_cases_executed_total = Counter(
    'evaluation_service_test_cases_executed_total',
    'Total number of test cases executed',
    ['status'],
    registry=registry
)

# Database metrics
database_queries_total = Counter(
    'evaluation_service_database_queries_total',
    'Total number of database queries',
    ['operation', 'table'],
    registry=registry
)

database_query_duration = Histogram(
    'evaluation_service_database_query_duration_seconds',
    'Duration of database queries',
    ['operation', 'table'],
    buckets=[0.01, 0.05, 0.1, 0.5, 1],
    registry=registry
)

# Service health metrics
service_health_status = Gauge(
    'evaluation_service_health_status',
    'Service health status (1 = healthy, 0 = unhealthy)',
    registry=registry
)

database_connection_status = Gauge(
    'evaluation_service_database_connection_status',
    'Database connection status (1 = connected, 0 = disconnected)',
    registry=registry
)

redis_connection_status = Gauge(
    'evaluation_service_redis_connection_status',
    'Redis connection status (1 = connected, 0 = disconnected)',
    registry=registry
)

# Initialize health status
service_health_status.set(1)


class MetricsMiddleware(BaseHTTPMiddleware):
    """FastAPI middleware to track HTTP metrics"""
    
    async def dispatch(self, request: Request, call_next):
        start_time = time.time()
        
        # Process request
        response: Response = await call_next(request)
        
        # Calculate duration
        duration = time.time() - start_time
        
        # Get route path (use path if route not available)
        route = request.url.path
        
        # Record metrics
        http_request_duration.labels(
            method=request.method,
            route=route,
            status_code=response.status_code
        ).observe(duration)
        
        http_request_total.labels(
            method=request.method,
            route=route,
            status_code=response.status_code
        ).inc()
        
        return response


def get_metrics() -> bytes:
    """Get Prometheus metrics"""
    return generate_latest(registry)


def get_metrics_content_type() -> str:
    """Get Prometheus metrics content type"""
    return CONTENT_TYPE_LATEST


# Helper functions to track specific operations

def track_evaluation_started(evaluation_type: str) -> None:
    """Track evaluation started"""
    evaluations_started_total.labels(evaluation_type=evaluation_type).inc()


def track_evaluation_completed(evaluation_type: str, success: bool) -> None:
    """Track evaluation completed"""
    status = 'success' if success else 'failure'
    evaluations_completed_total.labels(
        evaluation_type=evaluation_type,
        status=status
    ).inc()


def track_evaluation_duration(evaluation_type: str, duration: float) -> None:
    """Track evaluation duration"""
    evaluation_duration.labels(evaluation_type=evaluation_type).observe(duration)


def track_test_suite_executed(success: bool) -> None:
    """Track test suite execution"""
    status = 'success' if success else 'failure'
    test_suites_executed_total.labels(status=status).inc()


def track_test_case_executed(success: bool) -> None:
    """Track test case execution"""
    status = 'success' if success else 'failure'
    test_cases_executed_total.labels(status=status).inc()


def track_database_query(operation: str, table: str, duration: float) -> None:
    """Track database query"""
    database_queries_total.labels(operation=operation, table=table).inc()
    database_query_duration.labels(operation=operation, table=table).observe(duration)
