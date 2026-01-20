# Infrastructure Integration - Model Service

This document describes the infrastructure integrations implemented in the Model Service.

## Overview

The Model Service integrates with the following infrastructure components:
- **Service Registry (Consul)**: For service discovery and health monitoring
- **Configuration Service (Consul KV)**: For centralized configuration management
- **Event Bus (RabbitMQ)**: For asynchronous event-driven communication
- **Distributed Tracing**: For request correlation across services
- **Metrics Collection (Prometheus)**: For monitoring and observability
- **Structured Logging**: For centralized log aggregation

## Service Registry Integration

### Registration

The service automatically registers with Consul on startup:

```typescript
await serviceRegistry.register();
```

**Registration Details:**
- Service ID: `model-service-1` (configurable via `SERVICE_ID`)
- Service Name: `model-service`
- Health Check: `http://localhost:3003/api/health`
- Health Check Interval: 10 seconds
- Tags: `['model', 'inventory', 'mlflow']`

### Service Discovery

To discover other services:

```typescript
const serviceUrl = await serviceRegistry.discoverService('auth-service');
```

### Deregistration

The service automatically deregisters on graceful shutdown.

## Configuration Service Integration

### Loading Configuration

Configuration is loaded from Consul KV on startup:

```typescript
await configService.loadConfig();
```

**Configuration Keys:**
- `services/model-service/*` - Service-specific configuration
- `shared/*` - Shared configuration across all services

### Accessing Configuration

```typescript
const value = configService.get('key', defaultValue);
```

### Updating Configuration

```typescript
await configService.set('key', value);
```

## Event Bus Integration

### Publishing Events

Events are published with automatic correlation ID tracking:

```typescript
await eventPublisher.publish('model.registered', {
  modelId: model.id,
  name: model.name,
});
```

**Published Events:**
- `model.registered` - When a new model is created
- `model.updated` - When a model is updated
- `model.deployed` - When a model is deployed
- `model.retired` - When a model is retired
- `model.version_created` - When a new model version is created

### Consuming Events

The service subscribes to:
- `evaluation.completed` - Updates model metrics from evaluation results
- `risk.identified` - Links identified risks to models

Event handlers are implemented in `EventHandlerService`.

## Distributed Tracing

### Automatic Tracing

All HTTP requests are automatically traced with correlation IDs:

```typescript
app.use(tracingMiddleware('model-service'));
```

**Trace Headers:**
- `X-Correlation-ID` - Unique ID for the entire request flow
- `X-Span-ID` - Unique ID for this service's processing
- `X-Parent-Span-ID` - Parent service's span ID
- `X-Trace-ID` - Overall trace ID

### Manual Tracing

For internal operations:

```typescript
import { withTracing } from './utils/tracing';

await withTracing('operation-name', async () => {
  // Your code here
});
```

### Getting Trace Context

```typescript
import { getTraceContext } from './utils/tracing';

const context = getTraceContext();
console.log(context.correlationId);
```

## Metrics Collection

### Automatic Metrics

HTTP metrics are automatically collected:

```typescript
app.use(metricsMiddleware());
```

**HTTP Metrics:**
- `model_service_http_request_duration_seconds` - Request duration histogram
- `model_service_http_requests_total` - Total request counter

### Business Metrics

Track business operations:

```typescript
import { trackModelCreated, trackModelUpdated } from './utils/metrics';

trackModelCreated();
trackModelUpdated();
```

**Available Metrics:**
- `model_service_models_created_total`
- `model_service_models_updated_total`
- `model_service_models_deleted_total`
- `model_service_model_versions_created_total`
- `model_service_model_metrics_recorded_total`
- `model_service_mlflow_sync_total`
- `model_service_events_published_total`
- `model_service_events_consumed_total`

### Health Metrics

Connection status metrics:
- `model_service_health_status` - Overall service health (1=healthy, 0=unhealthy)
- `model_service_database_connection_status` - Database connection (1=connected, 0=disconnected)
- `model_service_service_registry_connection_status` - Service registry connection
- `model_service_event_bus_connection_status` - Event bus connection

### Metrics Endpoint

Metrics are exposed at:
```
GET /api/metrics
```

## Structured Logging

### Automatic Context

Logs automatically include trace context:

```typescript
logger.info('Processing model', { modelId: model.id });
// Output includes correlationId, spanId, traceId
```

### Log Levels

- `error` - Error conditions
- `warn` - Warning conditions
- `info` - Informational messages
- `debug` - Debug messages

### Log Format

Logs are structured in JSON format for easy parsing:

```json
{
  "timestamp": "2024-01-15 10:30:45",
  "level": "info",
  "message": "Processing model",
  "service": "model-service",
  "correlationId": "abc-123",
  "spanId": "def-456",
  "modelId": "model-789"
}
```

## Health Checks

### Endpoints

**Main Health Check:**
```
GET /api/health
```

Returns:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:45.000Z",
  "service": "model-service",
  "version": "1.0.0",
  "dependencies": {
    "database": "connected",
    "serviceRegistry": "connected",
    "eventBus": "connected"
  }
}
```

**Readiness Check:**
```
GET /api/health/ready
```

Returns whether the service is ready to accept traffic.

**Liveness Check:**
```
GET /api/health/live
```

Returns whether the service is alive.

## Environment Variables

### Required

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=model_service_db
DB_USER=postgres
DB_PASSWORD=password

# Service Registry (Consul)
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=model-service
SERVICE_ID=model-service-1

# Configuration Service (Consul KV)
CONFIG_SERVICE_HOST=localhost
CONFIG_SERVICE_PORT=8500

# Event Bus (RabbitMQ)
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/
```

### Optional

```bash
# Server
PORT=3003
NODE_ENV=development

# Logging
LOG_LEVEL=info

# CORS
CORS_ORIGIN=http://localhost:3000

# MLFlow
MLFLOW_TRACKING_URI=http://localhost:5000
MLFLOW_ENABLED=true
```

## Graceful Shutdown

The service handles graceful shutdown on SIGTERM and SIGINT:

1. Stop accepting new requests
2. Deregister from service registry
3. Close database connections
4. Close event bus connections
5. Exit process

## Error Handling

### Connection Failures

The service continues to operate even if infrastructure components are unavailable:

- **Service Registry**: Logs warning, continues without registration
- **Config Service**: Logs warning, uses default configuration
- **Event Bus**: Logs warning, continues without event subscriptions

### Automatic Reconnection

The event subscriber automatically reconnects to RabbitMQ if the connection is lost:
- Max reconnection attempts: 10
- Reconnection delay: 5 seconds

## Monitoring

### Prometheus Scraping

Configure Prometheus to scrape metrics:

```yaml
scrape_configs:
  - job_name: 'model-service'
    static_configs:
      - targets: ['localhost:3003']
    metrics_path: '/api/metrics'
    scrape_interval: 15s
```

### Grafana Dashboards

Import the Model Service dashboard to visualize:
- Request rates and latencies
- Error rates
- Model operation metrics
- Event publishing/consumption rates
- Database query performance
- Service health status

## Testing

### Health Check

```bash
curl http://localhost:3003/api/health
```

### Metrics

```bash
curl http://localhost:3003/api/metrics
```

### Service Registration

```bash
curl http://localhost:8500/v1/catalog/service/model-service
```

## Troubleshooting

### Service Not Registering

Check Consul connectivity:
```bash
curl http://localhost:8500/v1/status/leader
```

### Events Not Publishing

Check RabbitMQ connectivity:
```bash
curl -u guest:guest http://localhost:15672/api/overview
```

### Metrics Not Appearing

Check metrics endpoint:
```bash
curl http://localhost:3003/api/metrics
```

### Logs Missing Correlation IDs

Ensure tracing middleware is loaded before request logger in `index.ts`.

## Best Practices

1. **Always use trace context** when making inter-service calls
2. **Track metrics** for all business operations
3. **Use structured logging** with relevant context
4. **Handle infrastructure failures gracefully**
5. **Monitor health check endpoints** in production
6. **Set up alerts** for critical metrics
7. **Use correlation IDs** for debugging distributed requests

## References

- [Service Registry Documentation](../../kubernetes/microservices/SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md)
- [Event Bus Documentation](../../kubernetes/microservices/EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Monitoring Documentation](../../kubernetes/microservices/MONITORING_DEPLOYMENT_GUIDE.md)
