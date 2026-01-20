# Infrastructure Integration - Quick Reference

## Service Registry

```typescript
// Register service (automatic on startup)
await serviceRegistry.register();

// Discover another service
const url = await serviceRegistry.discoverService('auth-service');

// Deregister (automatic on shutdown)
await serviceRegistry.deregister();
```

## Configuration Service

```typescript
// Load config (automatic on startup)
await configService.loadConfig();

// Get config value
const value = configService.get('key', defaultValue);

// Set config value
await configService.set('key', value);
```

## Event Publishing

```typescript
import { eventPublisher } from './utils/eventPublisher';

// Publish event (correlation ID added automatically)
await eventPublisher.publish('model.registered', {
  modelId: model.id,
  name: model.name,
});
```

## Distributed Tracing

```typescript
import { getTraceContext, withTracing, addTraceHeaders } from './utils/tracing';

// Get current trace context
const context = getTraceContext();
console.log(context.correlationId);

// Wrap async operation with tracing
await withTracing('operation-name', async () => {
  // Your code here
});

// Add trace headers to HTTP request
const headers = addTraceHeaders({ 'Content-Type': 'application/json' });
```

## Metrics

```typescript
import {
  trackModelCreated,
  trackModelUpdated,
  trackModelDeleted,
  trackModelVersionCreated,
  trackMLFlowSync,
} from './utils/metrics';

// Track business operations
trackModelCreated();
trackModelUpdated();
trackModelDeleted();
trackModelVersionCreated();

// Track MLFlow sync
trackMLFlowSync(success, durationSeconds);
```

## Logging

```typescript
import { logger } from './utils/logger';

// Logs automatically include correlation ID from trace context
logger.info('Processing model', { modelId: model.id });
logger.error('Failed to process model', { error, modelId: model.id });
logger.warn('Model not found', { modelId });
logger.debug('Debug info', { data });
```

## Health Checks

```bash
# Main health check
curl http://localhost:3003/api/health

# Readiness check
curl http://localhost:3003/api/health/ready

# Liveness check
curl http://localhost:3003/api/health/live
```

## Metrics Endpoint

```bash
# Get Prometheus metrics
curl http://localhost:3003/api/metrics
```

## Environment Variables

```bash
# Service Registry
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=model-service
SERVICE_ID=model-service-1

# Config Service
CONFIG_SERVICE_HOST=localhost
CONFIG_SERVICE_PORT=8500

# Event Bus
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=model_service_db
DB_USER=postgres
DB_PASSWORD=password

# Server
PORT=3003
NODE_ENV=development
LOG_LEVEL=info
```

## Key Metrics

- `model_service_http_request_duration_seconds` - HTTP request latency
- `model_service_http_requests_total` - Total HTTP requests
- `model_service_models_created_total` - Models created
- `model_service_events_published_total` - Events published
- `model_service_events_consumed_total` - Events consumed
- `model_service_health_status` - Service health (1=healthy)
- `model_service_database_connection_status` - DB connection (1=connected)

## Published Events

- `model.registered` - New model created
- `model.updated` - Model updated
- `model.deployed` - Model deployed
- `model.retired` - Model retired
- `model.version_created` - New version created

## Consumed Events

- `evaluation.completed` - Update model metrics
- `risk.identified` - Link risks to models

## Trace Headers

- `X-Correlation-ID` - Request correlation ID
- `X-Span-ID` - Current span ID
- `X-Parent-Span-ID` - Parent span ID
- `X-Trace-ID` - Overall trace ID
