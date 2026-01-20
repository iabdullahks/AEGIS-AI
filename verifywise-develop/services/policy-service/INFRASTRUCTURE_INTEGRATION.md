# Infrastructure Integration - Policy Service

This document describes the infrastructure integration for the Policy Service, including service registry, configuration service, distributed tracing, and metrics collection.

## Overview

The Policy Service integrates with the following infrastructure components:

1. **Service Registry (Consul)** - Service discovery and health monitoring
2. **Configuration Service (Consul KV)** - Centralized configuration management
3. **Distributed Tracing** - Correlation IDs and request tracing
4. **Metrics Collection (Prometheus)** - Service metrics and monitoring

## Components

### 1. Service Registry

The service registry integration allows the Policy Service to:
- Register itself with Consul on startup
- Deregister on shutdown
- Perform periodic health checks
- Discover other services

**Implementation**: `src/utils/serviceRegistry.ts`

**Configuration**:
```env
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=policy-service
SERVICE_ID=policy-service-1
SERVICE_HOST=localhost
SERVICE_PORT=3007
```

**Usage**:
```typescript
import { serviceRegistry } from './utils/serviceRegistry';

// Register service
await serviceRegistry.register();

// Discover another service
const authServiceUrl = await serviceRegistry.discoverService('auth-service');

// Deregister on shutdown
await serviceRegistry.deregister();
```

### 2. Configuration Service

The configuration service integration allows the Policy Service to:
- Load configuration from Consul KV on startup
- Cache configuration locally
- Update configuration dynamically
- Support environment-specific configs

**Implementation**: `src/utils/configService.ts`

**Configuration**:
```env
CONFIG_SERVICE_HOST=localhost
CONFIG_SERVICE_PORT=8500
CONFIG_SERVICE_PREFIX=verifywise/policy-service
```

**Usage**:
```typescript
import { configService } from './utils/configService';

// Load configuration
await configService.loadConfig();

// Get configuration value
const maxRetries = configService.get('maxRetries', 3);

// Set configuration value
await configService.set('maxRetries', 5);
```

### 3. Distributed Tracing

The distributed tracing integration provides:
- Correlation ID propagation across services
- Span creation for operations
- Request/response logging with trace context
- Integration with distributed tracing systems (Jaeger)

**Implementation**: `src/utils/tracing.ts`

**Features**:
- Automatic correlation ID generation
- Trace context propagation via HTTP headers
- Child span creation for nested operations
- Async local storage for context management

**Usage**:
```typescript
import { tracingMiddleware, withTracing, addTraceHeaders } from './utils/tracing';

// Add tracing middleware to Express
app.use(tracingMiddleware('policy-service'));

// Wrap async operations with tracing
await withTracing('createPolicy', async () => {
  // Your operation here
});

// Add trace headers to outgoing requests
const headers = addTraceHeaders({
  'Content-Type': 'application/json'
});
```

**Trace Headers**:
- `X-Correlation-ID`: Unique identifier for the entire request flow
- `X-Span-ID`: Unique identifier for the current operation
- `X-Parent-Span-ID`: Identifier of the parent operation
- `X-Trace-ID`: Same as correlation ID

### 4. Metrics Collection

The metrics integration exposes Prometheus metrics for monitoring:
- HTTP request metrics (duration, count)
- Policy operation metrics (created, updated, deleted)
- Event metrics (published, consumed)
- Database metrics (queries, duration)
- Service health metrics

**Implementation**: `src/utils/metrics.ts`

**Metrics Endpoint**: `GET /metrics`

**Available Metrics**:

**HTTP Metrics**:
- `policy_service_http_request_duration_seconds` - Request duration histogram
- `policy_service_http_requests_total` - Total request counter

**Policy Metrics**:
- `policy_service_policies_created_total` - Policies created counter
- `policy_service_policies_updated_total` - Policies updated counter
- `policy_service_policies_deleted_total` - Policies deleted counter
- `policy_service_policy_versions_created_total` - Policy versions created counter
- `policy_service_policy_approvals_total` - Policy approvals counter
- `policy_service_policy_publications_total` - Policy publications counter
- `policy_service_policy_acknowledgments_total` - Policy acknowledgments counter

**Template Metrics**:
- `policy_service_policy_templates_created_total` - Templates created counter
- `policy_service_policy_templates_used_total` - Templates used counter

**Compliance Metrics**:
- `policy_service_compliance_frameworks_created_total` - Frameworks created counter
- `policy_service_control_mappings_created_total` - Control mappings created counter

**Event Metrics**:
- `policy_service_events_published_total` - Events published counter
- `policy_service_events_consumed_total` - Events consumed counter

**Database Metrics**:
- `policy_service_database_queries_total` - Database queries counter
- `policy_service_database_query_duration_seconds` - Query duration histogram

**Health Metrics**:
- `policy_service_health_status` - Service health status gauge (1=healthy, 0=unhealthy)
- `policy_service_database_connection_status` - Database connection status gauge
- `policy_service_service_registry_connection_status` - Service registry connection status gauge
- `policy_service_event_bus_connection_status` - Event bus connection status gauge

**Usage**:
```typescript
import { 
  trackPolicyCreated,
  trackEventPublished,
  setDatabaseConnectionStatus 
} from './utils/metrics';

// Track policy creation
trackPolicyCreated();

// Track event publishing
trackEventPublished('policy.created');

// Update connection status
setDatabaseConnectionStatus(true);
```

## Health Checks

The service exposes two health check endpoints:

### Health Endpoint
`GET /health`

Returns basic health status:
```json
{
  "status": "healthy",
  "service": "policy-service",
  "timestamp": "2024-01-17T10:30:00.000Z"
}
```

### Ready Endpoint
`GET /ready`

Returns readiness status with database check:
```json
{
  "status": "ready",
  "service": "policy-service",
  "timestamp": "2024-01-17T10:30:00.000Z"
}
```

## Startup Sequence

The service follows this startup sequence:

1. Load environment variables
2. Load configuration from Configuration Service (Consul KV)
3. Connect to database
4. Register with Service Registry (Consul)
5. Connect to Event Bus (RabbitMQ)
6. Subscribe to events
7. Start HTTP server
8. Begin accepting requests

## Shutdown Sequence

The service follows this graceful shutdown sequence:

1. Receive SIGTERM or SIGINT signal
2. Stop accepting new requests
3. Deregister from Service Registry
4. Close Event Bus connections
5. Close database connections
6. Exit process

## Validation

To validate the infrastructure integration:

### Using Scripts

**Linux/Mac**:
```bash
chmod +x scripts/validate-infrastructure.sh
./scripts/validate-infrastructure.sh
```

**Windows**:
```cmd
scripts\validate-infrastructure.bat
```

### Manual Testing

1. **Test Health Endpoint**:
```bash
curl http://localhost:3007/health
```

2. **Test Metrics Endpoint**:
```bash
curl http://localhost:3007/metrics
```

3. **Test Service Registry**:
```bash
curl http://localhost:8500/v1/health/service/policy-service?passing=true
```

4. **Test Distributed Tracing**:
```bash
curl -H "X-Correlation-ID: test-123" http://localhost:3007/health
```

5. **Test Configuration Service**:
```bash
curl http://localhost:8500/v1/kv/services/policy-service?raw=false
```

## Troubleshooting

### Service Not Registering with Consul

**Problem**: Service fails to register with Consul

**Solutions**:
1. Check if Consul is running: `curl http://localhost:8500/v1/status/leader`
2. Verify Consul configuration in `.env`
3. Check service logs for registration errors
4. Ensure network connectivity to Consul

### Metrics Not Appearing

**Problem**: Metrics endpoint returns empty or incomplete data

**Solutions**:
1. Verify metrics middleware is registered: Check `src/index.ts`
2. Make some requests to generate metrics
3. Check if Prometheus client is properly initialized
4. Verify metrics are being tracked in service code

### Tracing Headers Not Propagating

**Problem**: Correlation IDs not appearing in logs or responses

**Solutions**:
1. Verify tracing middleware is registered before routes
2. Check if headers are being set in outgoing requests
3. Ensure async local storage is working correctly
4. Verify logger is configured to include trace context

### Configuration Not Loading

**Problem**: Service not loading configuration from Consul KV

**Solutions**:
1. Check if Consul KV has configuration stored
2. Verify configuration service URL in `.env`
3. Check service logs for configuration loading errors
4. Ensure proper permissions to access Consul KV

## Best Practices

1. **Always use tracing middleware** for all HTTP requests
2. **Track metrics** for all important operations
3. **Use structured logging** with trace context
4. **Implement graceful shutdown** to deregister from service registry
5. **Monitor health metrics** to detect issues early
6. **Use configuration service** for dynamic configuration
7. **Test infrastructure integration** before deployment

## References

- [Consul Documentation](https://www.consul.io/docs)
- [Prometheus Documentation](https://prometheus.io/docs)
- [Distributed Tracing Best Practices](https://opentelemetry.io/docs/)
- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
