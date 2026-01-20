# Infrastructure Integration - Risk Service

This document describes the infrastructure integration implemented for the Risk Service, including Service Registry, Configuration Service, Distributed Tracing, and Prometheus Metrics.

## Overview

The Risk Service integrates with the following infrastructure components:

1. **Service Registry (Consul)** - Service registration and discovery
2. **Configuration Service (Consul KV)** - Centralized configuration management
3. **Distributed Tracing** - Correlation IDs and trace context propagation
4. **Prometheus Metrics** - Metrics collection and monitoring

## Service Registry Integration

### Registration

The Risk Service automatically registers with Consul on startup:

```typescript
await serviceRegistry.register();
```

**Registration Details:**
- Service ID: `risk-service-1` (configurable via `SERVICE_ID`)
- Service Name: `risk-service` (configurable via `SERVICE_NAME`)
- Health Check: HTTP endpoint at `/health`
- Check Interval: 10 seconds
- Check Timeout: 5 seconds
- Tags: `['risk', 'vendor', 'mitigation', 'assessment']`

### Service Discovery

To discover other services:

```typescript
const modelServiceUrl = await serviceRegistry.discoverService('model-service');
if (modelServiceUrl) {
  // Make HTTP request to model service
  const response = await axios.get(`${modelServiceUrl}/api/models`);
}
```

### Deregistration

The service automatically deregisters on graceful shutdown (SIGTERM/SIGINT).

## Configuration Service Integration

### Loading Configuration

Configuration is loaded from Consul KV on startup:

```typescript
await configService.loadConfig();
```

The service loads:
- Service-specific config from `services/risk-service`
- Shared config from `shared`

### Using Configuration

```typescript
// Get configuration value with default
const maxRetries = configService.get('maxRetries', 3);

// Set configuration value
await configService.set('maxRetries', 5);
```

### Configuration Fallback

If Consul is unavailable, the service uses default configuration from environment variables.

## Distributed Tracing

### Trace Context

Every HTTP request automatically gets a trace context with:
- **Correlation ID**: Unique identifier for the request chain
- **Span ID**: Unique identifier for this service's processing
- **Parent Span ID**: Span ID from the calling service
- **Trace ID**: Same as correlation ID for the entire trace

### Automatic Tracing

The tracing middleware is automatically applied to all routes:

```typescript
app.use(tracingMiddleware(config.serviceRegistry.serviceName));
```

### Manual Tracing

For internal operations:

```typescript
import { withTracing } from './utils/tracing';

const result = await withTracing('processRiskAssessment', async () => {
  // Your operation here
  return await riskService.assessRisk(riskId);
});
```

### Trace Headers

When making HTTP requests to other services, include trace headers:

```typescript
import { addTraceHeaders } from './utils/tracing';

const headers = addTraceHeaders({
  'Content-Type': 'application/json',
});

await axios.get(url, { headers });
```

### Trace Propagation

Trace context is automatically propagated:
- In HTTP response headers
- In published events (via metadata)
- In logs (via structured logging)

## Prometheus Metrics

### Metrics Endpoint

Metrics are exposed at `/metrics` in Prometheus format:

```bash
curl http://localhost:3003/metrics
```

### Available Metrics

#### HTTP Metrics
- `risk_service_http_request_duration_seconds` - Request duration histogram
- `risk_service_http_requests_total` - Total HTTP requests counter

#### Risk Operation Metrics
- `risk_service_risks_created_total` - Total risks created
- `risk_service_risks_updated_total` - Total risks updated
- `risk_service_risks_deleted_total` - Total risks deleted
- `risk_service_risk_assessments_created_total` - Total risk assessments
- `risk_service_risk_mitigations_created_total` - Total risk mitigations

#### Vendor Operation Metrics
- `risk_service_vendors_created_total` - Total vendors created
- `risk_service_vendors_updated_total` - Total vendors updated
- `risk_service_vendors_deleted_total` - Total vendors deleted
- `risk_service_vendor_risks_created_total` - Total vendor risks

#### External Risk Repository Metrics
- `risk_service_external_risk_sync_total` - External risk sync operations
- `risk_service_external_risk_sync_duration_seconds` - Sync duration

#### Event Metrics
- `risk_service_events_published_total` - Events published by type
- `risk_service_events_consumed_total` - Events consumed by type

#### Database Metrics
- `risk_service_database_queries_total` - Database queries by operation/table
- `risk_service_database_query_duration_seconds` - Query duration

#### Health Metrics
- `risk_service_health_status` - Service health (1=healthy, 0=unhealthy)
- `risk_service_database_connection_status` - Database connection status
- `risk_service_service_registry_connection_status` - Service registry status
- `risk_service_event_bus_connection_status` - Event bus connection status

### Tracking Metrics

Metrics are automatically tracked for:
- HTTP requests (via middleware)
- Event publishing/consumption
- Database queries

Manual tracking:

```typescript
import { trackRiskCreated, trackVendorUpdated } from './utils/metrics';

// Track risk creation
trackRiskCreated();

// Track vendor update
trackVendorUpdated();
```

## Health Checks

### Health Endpoint

```bash
GET /health
```

Returns:
```json
{
  "status": "healthy",
  "service": "risk-service",
  "timestamp": "2024-01-16T10:30:00.000Z",
  "eventBus": true
}
```

### Readiness Endpoint

```bash
GET /ready
```

Returns:
```json
{
  "status": "ready",
  "service": "risk-service",
  "timestamp": "2024-01-16T10:30:00.000Z"
}
```

Returns 503 if not ready (e.g., database not connected).

## Environment Variables

### Service Registry
- `SERVICE_REGISTRY_HOST` - Consul host (default: localhost)
- `SERVICE_REGISTRY_PORT` - Consul port (default: 8500)
- `SERVICE_NAME` - Service name (default: risk-service)
- `SERVICE_ID` - Service ID (default: risk-service-1)
- `SERVICE_HOST` - Service host for registration (default: localhost)
- `SERVICE_PORT` - Service port for registration (default: 3003)

### Configuration Service
- `CONFIG_SERVICE_HOST` - Consul host (default: localhost)
- `CONFIG_SERVICE_PORT` - Consul port (default: 8500)
- `CONFIG_SERVICE_PREFIX` - Config prefix (default: verifywise/risk-service)

### Monitoring
- `PROMETHEUS_PORT` - Prometheus port (default: 9090)
- `JAEGER_AGENT_HOST` - Jaeger agent host (default: localhost)
- `JAEGER_AGENT_PORT` - Jaeger agent port (default: 6831)

## Graceful Shutdown

The service handles graceful shutdown on SIGTERM/SIGINT:

1. Stop accepting new HTTP requests
2. Deregister from Service Registry
3. Close event bus connections
4. Close database connections
5. Exit process

## Testing Infrastructure Integration

### Test Service Registry

```bash
# Check if service is registered
curl http://localhost:8500/v1/agent/services | jq '.["risk-service-1"]'

# Check service health
curl http://localhost:8500/v1/health/service/risk-service
```

### Test Configuration Service

```bash
# Get configuration
curl http://localhost:8500/v1/kv/services/risk-service?raw=true

# Set configuration
curl -X PUT -d '{"maxRetries": 5}' http://localhost:8500/v1/kv/services/risk-service/maxRetries
```

### Test Metrics

```bash
# Get all metrics
curl http://localhost:3003/metrics

# Filter specific metrics
curl http://localhost:3003/metrics | grep risk_service_risks_created_total
```

### Test Tracing

```bash
# Make request with correlation ID
curl -H "X-Correlation-ID: test-123" http://localhost:3003/api/risks

# Check logs for correlation ID
docker logs risk-service | grep "test-123"
```

## Troubleshooting

### Service Registry Connection Failed

**Symptom**: Service fails to register with Consul

**Solution**:
1. Check Consul is running: `curl http://localhost:8500/v1/status/leader`
2. Verify `SERVICE_REGISTRY_HOST` and `SERVICE_REGISTRY_PORT`
3. Check network connectivity to Consul

### Configuration Service Not Loading

**Symptom**: Warning "Failed to load configuration from Configuration Service"

**Solution**:
1. Check Consul KV is accessible: `curl http://localhost:8500/v1/kv/`
2. Verify configuration keys exist in Consul
3. Service will use default config if Consul is unavailable

### Metrics Not Updating

**Symptom**: Metrics endpoint returns stale data

**Solution**:
1. Check metrics middleware is applied: Look for `metricsMiddleware()` in index.ts
2. Verify metric tracking functions are called in services
3. Check Prometheus scrape configuration

### Trace Context Not Propagating

**Symptom**: Correlation IDs missing in logs or downstream services

**Solution**:
1. Verify tracing middleware is applied before routes
2. Check `addTraceHeaders()` is used for outgoing HTTP requests
3. Ensure trace context is included in event metadata

## Next Steps

1. Configure Prometheus to scrape metrics from `/metrics`
2. Set up Grafana dashboards for visualization
3. Configure Jaeger for distributed tracing visualization
4. Set up alerting rules in Prometheus
5. Configure Consul watches for configuration changes

## References

- [Consul Service Discovery](https://www.consul.io/docs/discovery/services)
- [Consul KV Store](https://www.consul.io/docs/dynamic-app-config/kv)
- [Prometheus Node.js Client](https://github.com/siimon/prom-client)
- [Distributed Tracing Best Practices](https://opentelemetry.io/docs/concepts/observability-primer/)
