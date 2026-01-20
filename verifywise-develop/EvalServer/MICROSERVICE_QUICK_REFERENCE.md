# Evaluation Service - Microservice Quick Reference

## Quick Start

```bash
# 1. Copy environment file
cp .env.example .env

# 2. Update .env with your configuration

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run the service
cd src
python app.py
```

## Environment Variables

### Essential
```bash
DB_USER=postgres
DB_PASSWORD=test
DB_HOST=localhost
DB_PORT=5432
DB_NAME=verifywise
REDIS_URL=redis://localhost:6379/0
```

### Microservice Features
```bash
SERVICE_NAME=evaluation-service
CONSUL_HOST=localhost
CONSUL_PORT=8500
CONFIG_SERVICE_ENABLED=false
LOG_LEVEL=INFO
NODE_ENV=development
```

## Endpoints

### Health Checks
```bash
# Basic health
GET /health

# Readiness (checks dependencies)
GET /health/ready

# Liveness
GET /health/live
```

### Metrics
```bash
# Prometheus metrics
GET /metrics
```

### Existing Endpoints
```bash
# Root
GET /

# DeepEval endpoints
POST /deepeval/*
GET /deepeval/*

# Evaluation logs
GET /evaluation-logs/*
```

## Testing Health Checks

```bash
# Test basic health
curl http://localhost:8000/health

# Test readiness
curl http://localhost:8000/health/ready

# Test liveness
curl http://localhost:8000/health/live

# View metrics
curl http://localhost:8000/metrics
```

## Microservice Features

### 1. Service Registry
- **Auto-registration** with Consul on startup
- **Auto-deregistration** on shutdown
- **Health checks** every 10 seconds

### 2. Configuration Service
- **Centralized config** from Configuration Service
- **Fallback** to environment variables
- **Caching** with 1-minute TTL

### 3. Distributed Tracing
- **Correlation IDs** for request tracking
- **Trace headers** automatically propagated
- **Structured logging** with trace context

### 4. Metrics Collection
- **HTTP metrics** (requests, duration)
- **Evaluation metrics** (started, completed, duration)
- **Database metrics** (queries, duration)
- **Health metrics** (service, database, Redis status)

### 5. Structured Logging
- **JSON format** in production
- **Human-readable** in development
- **Trace context** included automatically

## Code Examples

### Track Evaluation Metrics
```python
from utils.metrics import (
    track_evaluation_started,
    track_evaluation_completed,
    track_evaluation_duration
)
import time

track_evaluation_started("deepeval")
start = time.time()
try:
    result = perform_evaluation()
    track_evaluation_completed("deepeval", True)
    track_evaluation_duration("deepeval", time.time() - start)
except Exception:
    track_evaluation_completed("deepeval", False)
    track_evaluation_duration("deepeval", time.time() - start)
```

### Add Trace Headers
```python
from utils.tracing import add_trace_headers
import requests

headers = add_trace_headers({"Content-Type": "application/json"})
response = requests.post(url, headers=headers, json=data)
```

### Discover Services
```python
from utils.service_registry import discover_service

auth_url = await discover_service("auth-service")
if auth_url:
    response = requests.get(f"{auth_url}/api/users")
```

### Get Configuration
```python
from utils.config_service import config_service_client

# Get specific config value
value = await config_service_client.get_config("key", "default")

# Merge with environment
config = await config_service_client.merge_with_env(env_config)
```

## Monitoring

### Prometheus Scrape Config
```yaml
scrape_configs:
  - job_name: 'evaluation-service'
    static_configs:
      - targets: ['localhost:8000']
    metrics_path: '/metrics'
```

### Key Metrics to Monitor
- `evaluation_service_health_status` - Service health
- `evaluation_service_http_request_duration_seconds` - Request latency
- `evaluation_service_evaluations_completed_total` - Evaluation throughput
- `evaluation_service_database_connection_status` - Database health

## Kubernetes Deployment

### Deployment YAML
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: evaluation-service
spec:
  replicas: 2
  selector:
    matchLabels:
      app: evaluation-service
  template:
    metadata:
      labels:
        app: evaluation-service
    spec:
      containers:
      - name: evaluation-service
        image: evaluation-service:latest
        ports:
        - containerPort: 8000
        env:
        - name: SERVICE_NAME
          value: "evaluation-service"
        - name: CONSUL_HOST
          value: "consul"
        - name: NODE_ENV
          value: "production"
        livenessProbe:
          httpGet:
            path: /health/live
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 8000
          initialDelaySeconds: 10
          periodSeconds: 5
```

## Troubleshooting

### Service Won't Start
```bash
# Check database connection
psql -h $DB_HOST -U $DB_USER -d $DB_NAME

# Check Redis connection
redis-cli -h $REDIS_HOST ping

# Check logs
tail -f logs/evaluation-service.log
```

### Health Check Failing
```bash
# Check readiness
curl -v http://localhost:8000/health/ready

# Check individual components
curl http://localhost:8000/health
```

### Metrics Not Appearing
```bash
# Verify metrics endpoint
curl http://localhost:8000/metrics | grep evaluation_service

# Check Prometheus scrape config
# Ensure target is reachable
```

### Service Not Registering with Consul
```bash
# Check Consul is running
curl http://localhost:8500/v1/status/leader

# Check service registration
curl http://localhost:8500/v1/agent/services

# Verify environment variables
echo $CONSUL_HOST
echo $CONSUL_PORT
```

## Files Added/Modified

### New Files
- `src/utils/service_registry.py` - Service Registry integration
- `src/utils/config_service.py` - Configuration Service integration
- `src/utils/tracing.py` - Distributed tracing
- `src/utils/metrics.py` - Prometheus metrics
- `src/utils/structured_logging.py` - Structured logging
- `src/routers/health.py` - Health check endpoints
- `src/routers/metrics.py` - Metrics endpoint

### Modified Files
- `src/app.py` - Integrated microservice utilities
- `requirements.txt` - Added prometheus-client
- `.env.example` - Added microservice configuration

## Next Steps

1. ✅ Service Registry integration
2. ✅ Configuration Service integration
3. ✅ Health check endpoints
4. ✅ Distributed tracing
5. ✅ Structured logging
6. ✅ Metrics collection
7. ⏳ Event publishing (Task 27)
8. ⏳ Event consumption (Task 28)
9. ⏳ Kubernetes deployment (Task 29)
10. ⏳ API Gateway routing (Task 30)

## Support

- Main docs: `MICROSERVICE_REFACTORING.md`
- Microservices guide: `kubernetes/microservices/README.md`
- Task list: `.kiro/specs/microservices-architecture/tasks.md`
