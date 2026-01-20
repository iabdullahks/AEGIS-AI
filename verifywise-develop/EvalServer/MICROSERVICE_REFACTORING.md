# Evaluation Service - Microservice Refactoring

## Overview

The EvalServer has been refactored to function as a proper microservice within the VerifyWise microservices architecture. This document outlines the changes made and how to use the new microservice features.

## Changes Made

### 1. Service Registry Integration

**File**: `src/utils/service_registry.py`

The Evaluation Service now registers itself with Consul for service discovery:

- **Registration**: Automatically registers on startup with health check endpoint
- **Deregistration**: Gracefully deregisters on shutdown
- **Service Discovery**: Can discover other services by name

**Configuration**:
```bash
CONSUL_HOST=localhost
CONSUL_PORT=8500
SERVICE_NAME=evaluation-service
SERVICE_ID=evaluation-service-1
SERVICE_HOST=localhost
```

### 2. Configuration Service Integration

**File**: `src/utils/config_service.py`

Centralized configuration management:

- **Remote Config**: Fetches configuration from Configuration Service
- **Caching**: Caches configuration with 1-minute TTL
- **Fallback**: Falls back to environment variables if service unavailable
- **Merge**: Merges remote config with local environment variables

**Configuration**:
```bash
CONFIG_SERVICE_URL=http://localhost:8888
CONFIG_SERVICE_ENABLED=false
```

### 3. Distributed Tracing

**File**: `src/utils/tracing.py`

Implements distributed tracing with correlation IDs:

- **Trace Context**: Maintains correlation ID, span ID, and trace ID
- **Header Propagation**: Automatically propagates trace headers
- **Child Spans**: Creates child spans for nested operations
- **Middleware**: FastAPI middleware for automatic trace injection

**Features**:
- Extracts `X-Correlation-ID` from incoming requests
- Adds trace headers to outgoing responses
- Logs all requests with trace context
- Supports parent-child span relationships

### 4. Prometheus Metrics

**File**: `src/utils/metrics.py`

Comprehensive metrics collection:

**HTTP Metrics**:
- `evaluation_service_http_request_duration_seconds` - Request duration histogram
- `evaluation_service_http_requests_total` - Total request counter

**Evaluation Metrics**:
- `evaluation_service_evaluations_started_total` - Evaluations started
- `evaluation_service_evaluations_completed_total` - Evaluations completed
- `evaluation_service_evaluation_duration_seconds` - Evaluation duration

**Test Metrics**:
- `evaluation_service_test_suites_executed_total` - Test suites executed
- `evaluation_service_test_cases_executed_total` - Test cases executed

**Database Metrics**:
- `evaluation_service_database_queries_total` - Database queries
- `evaluation_service_database_query_duration_seconds` - Query duration

**Health Metrics**:
- `evaluation_service_health_status` - Service health (1=healthy, 0=unhealthy)
- `evaluation_service_database_connection_status` - Database connection status
- `evaluation_service_redis_connection_status` - Redis connection status

**Endpoint**: `GET /metrics`

### 5. Structured Logging

**File**: `src/utils/structured_logging.py`

JSON-formatted structured logging:

- **JSON Format**: Logs in JSON format for easy parsing
- **Trace Context**: Automatically includes trace context in logs
- **Environment-Aware**: Uses JSON in production, human-readable in development
- **Configurable**: Log level configurable via `LOG_LEVEL` environment variable

**Configuration**:
```bash
LOG_LEVEL=INFO  # DEBUG, INFO, WARNING, ERROR, CRITICAL
NODE_ENV=development  # development or production
```

### 6. Health Check Endpoints

**File**: `src/routers/health.py`

Kubernetes-compatible health checks:

- **`GET /health`**: Basic health check (always returns 200 if service is running)
- **`GET /health/ready`**: Readiness probe (checks database and Redis connections)
- **`GET /health/live`**: Liveness probe (checks if service is alive)

### 7. Updated Application Startup

**File**: `src/app.py`

Enhanced startup and shutdown procedures:

**Startup**:
1. Setup structured logging
2. Fetch configuration from Configuration Service
3. Run database migrations
4. Register with Service Registry
5. Initialize health metrics

**Shutdown**:
1. Set health status to unhealthy
2. Deregister from Service Registry
3. Close Redis connection
4. Close database connections

## New Dependencies

Added to `requirements.txt`:
- `prometheus-client==0.21.0` - Prometheus metrics collection

## Environment Variables

### Required Variables
```bash
DB_USER=postgres
DB_PASSWORD=test
DB_HOST=localhost
DB_PORT=5432
DB_NAME=verifywise
```

### Optional Microservice Variables
```bash
# Service Configuration
SERVICE_NAME=evaluation-service
SERVICE_ID=evaluation-service-1
SERVICE_HOST=localhost
SERVICE_PORT=8000
NODE_ENV=development

# Service Registry
CONSUL_HOST=localhost
CONSUL_PORT=8500

# Configuration Service
CONFIG_SERVICE_URL=http://localhost:8888
CONFIG_SERVICE_ENABLED=false

# Logging
LOG_LEVEL=INFO

# Redis
REDIS_URL=redis://localhost:6379/0

# CORS
BACKEND_URL=http://localhost:3000
```

## Usage

### Running Locally

1. Copy environment file:
```bash
cp .env.example .env
```

2. Update `.env` with your configuration

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Run the service:
```bash
cd src
python app.py
```

### Running with Docker

The existing Dockerfile works with the new microservice features. Ensure environment variables are passed to the container.

### Kubernetes Deployment

The service is now ready for Kubernetes deployment with:
- Health check endpoints for liveness and readiness probes
- Metrics endpoint for Prometheus scraping
- Service registry integration for service discovery
- Distributed tracing for request tracking

## Monitoring

### Prometheus Metrics

Scrape metrics from:
```
http://localhost:8000/metrics
```

### Health Checks

Check service health:
```bash
# Basic health
curl http://localhost:8000/health

# Readiness (checks dependencies)
curl http://localhost:8000/health/ready

# Liveness
curl http://localhost:8000/health/live
```

### Logs

Logs are output to stdout in JSON format (production) or human-readable format (development).

Example JSON log:
```json
{
  "timestamp": "2025-01-15T10:30:00.000Z",
  "level": "INFO",
  "logger": "app",
  "message": "Incoming request: GET /health",
  "service": "evaluation-service",
  "environment": "production",
  "correlationId": "abc-123-def-456",
  "spanId": "span-789",
  "traceId": "trace-012",
  "method": "GET",
  "path": "/health"
}
```

## Integration with Other Services

### Service Discovery

Discover other services:
```python
from utils.service_registry import discover_service

# Find auth service
auth_service_url = await discover_service("auth-service")
if auth_service_url:
    # Make request to auth service
    response = requests.get(f"{auth_service_url}/api/users")
```

### Distributed Tracing

Add trace headers to outgoing requests:
```python
from utils.tracing import add_trace_headers
import requests

headers = add_trace_headers({"Content-Type": "application/json"})
response = requests.post(
    "http://other-service/api/endpoint",
    headers=headers,
    json=data
)
```

### Metrics Tracking

Track custom operations:
```python
from utils.metrics import (
    track_evaluation_started,
    track_evaluation_completed,
    track_evaluation_duration
)
import time

# Track evaluation
track_evaluation_started("deepeval")

start_time = time.time()
try:
    # Perform evaluation
    result = perform_evaluation()
    
    # Track success
    duration = time.time() - start_time
    track_evaluation_completed("deepeval", success=True)
    track_evaluation_duration("deepeval", duration)
except Exception as e:
    # Track failure
    duration = time.time() - start_time
    track_evaluation_completed("deepeval", success=False)
    track_evaluation_duration("deepeval", duration)
    raise
```

## Backward Compatibility

All existing endpoints and functionality remain unchanged. The microservice features are additive and don't break existing integrations.

## Next Steps

1. **Event Publishing**: Implement event publishing for evaluation lifecycle events
2. **Event Consumption**: Subscribe to model-related events from Model Service
3. **API Gateway Integration**: Configure API Gateway routing for `/api/evaluations/*`
4. **Kubernetes Deployment**: Deploy to Kubernetes cluster with proper configuration

## Requirements Validated

This refactoring addresses the following requirements:

- **Requirement 1.1**: Service decomposition - EvalServer is now a proper microservice
- **Requirement 1.2**: Service contains all necessary business logic and domain models
- **Requirement 5.2**: Service Registry integration for registration and discovery
- **Requirement 6.2**: Configuration Service integration for centralized config
- **Requirement 8.1**: Distributed tracing with correlation IDs
- **Requirement 8.3**: Centralized structured logging
- **Requirement 8.5**: Health check endpoints for monitoring
- **Requirement 8.6**: Prometheus metrics collection

## Troubleshooting

### Service Registry Connection Failed

If Consul is not available, the service will still start but won't register. Check:
```bash
# Verify Consul is running
curl http://localhost:8500/v1/status/leader

# Check CONSUL_HOST and CONSUL_PORT environment variables
```

### Configuration Service Connection Failed

If Configuration Service is unavailable, the service falls back to environment variables. Enable/disable with:
```bash
CONFIG_SERVICE_ENABLED=false
```

### Health Check Failing

Check database and Redis connections:
```bash
# Test database connection
psql -h localhost -U postgres -d verifywise

# Test Redis connection
redis-cli ping
```

## Support

For issues or questions about the microservice refactoring, refer to:
- Main microservices documentation: `kubernetes/microservices/README.md`
- Service Registry guide: `kubernetes/microservices/SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md`
- Monitoring guide: `kubernetes/microservices/MONITORING_DEPLOYMENT_GUIDE.md`
