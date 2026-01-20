# Infrastructure Integration - Quick Reference

Quick reference for Policy Service infrastructure integration.

## Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check endpoint |
| `/ready` | GET | Readiness check endpoint |
| `/metrics` | GET | Prometheus metrics endpoint |

## Environment Variables

```env
# Service Registry (Consul)
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=policy-service
SERVICE_ID=policy-service-1
SERVICE_HOST=localhost
SERVICE_PORT=3007

# Configuration Service (Consul KV)
CONFIG_SERVICE_HOST=localhost
CONFIG_SERVICE_PORT=8500
CONFIG_SERVICE_PREFIX=verifywise/policy-service

# Monitoring
PROMETHEUS_PORT=9090
JAEGER_AGENT_HOST=localhost
JAEGER_AGENT_PORT=6831
LOG_LEVEL=info
```

## Quick Commands

### Start Service
```bash
npm run dev
```

### Validate Infrastructure
```bash
# Linux/Mac
./scripts/validate-infrastructure.sh

# Windows
scripts\validate-infrastructure.bat
```

### Test Endpoints
```bash
# Health check
curl http://localhost:3007/health

# Metrics
curl http://localhost:3007/metrics

# Service registry
curl http://localhost:8500/v1/health/service/policy-service?passing=true

# Distributed tracing
curl -H "X-Correlation-ID: test-123" http://localhost:3007/health
```

## Code Examples

### Service Registry
```typescript
import { serviceRegistry } from './utils/serviceRegistry';

// Register
await serviceRegistry.register();

// Discover service
const url = await serviceRegistry.discoverService('auth-service');

// Deregister
await serviceRegistry.deregister();
```

### Configuration Service
```typescript
import { configService } from './utils/configService';

// Load config
await configService.loadConfig();

// Get value
const value = configService.get('key', defaultValue);

// Set value
await configService.set('key', value);
```

### Distributed Tracing
```typescript
import { tracingMiddleware, withTracing, addTraceHeaders } from './utils/tracing';

// Middleware
app.use(tracingMiddleware('policy-service'));

// Wrap operation
await withTracing('operation', async () => {
  // Your code
});

// Add headers
const headers = addTraceHeaders({ 'Content-Type': 'application/json' });
```

### Metrics
```typescript
import { 
  trackPolicyCreated,
  trackEventPublished,
  setDatabaseConnectionStatus 
} from './utils/metrics';

// Track operations
trackPolicyCreated();
trackEventPublished('policy.created');

// Update status
setDatabaseConnectionStatus(true);
```

## Trace Headers

| Header | Description |
|--------|-------------|
| `X-Correlation-ID` | Unique ID for entire request flow |
| `X-Span-ID` | Unique ID for current operation |
| `X-Parent-Span-ID` | ID of parent operation |
| `X-Trace-ID` | Same as correlation ID |

## Key Metrics

| Metric | Type | Description |
|--------|------|-------------|
| `policy_service_http_requests_total` | Counter | Total HTTP requests |
| `policy_service_http_request_duration_seconds` | Histogram | Request duration |
| `policy_service_policies_created_total` | Counter | Policies created |
| `policy_service_events_published_total` | Counter | Events published |
| `policy_service_health_status` | Gauge | Service health (1=healthy) |

## Startup Sequence

1. Load configuration from Consul KV
2. Connect to database
3. Register with Service Registry
4. Connect to Event Bus
5. Subscribe to events
6. Start HTTP server

## Shutdown Sequence

1. Stop accepting requests
2. Deregister from Service Registry
3. Close Event Bus connections
4. Close database connections
5. Exit process

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Service not registering | Check Consul is running, verify config |
| Metrics not appearing | Make requests to generate metrics |
| Tracing not working | Verify middleware order, check headers |
| Config not loading | Check Consul KV, verify permissions |

## Validation Checklist

- [ ] Health endpoint returns 200
- [ ] Metrics endpoint exposes Prometheus metrics
- [ ] Service registered in Consul
- [ ] Correlation IDs propagated in headers
- [ ] Configuration loaded from Consul KV
- [ ] All infrastructure connections healthy

## Related Documentation

- [Full Infrastructure Integration Guide](./INFRASTRUCTURE_INTEGRATION.md)
- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
- [Requirements Document](../../.kiro/specs/microservices-architecture/requirements.md)
