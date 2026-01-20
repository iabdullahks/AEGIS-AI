# Infrastructure Integration - Quick Reference

## Service Registry

### Register Service
```typescript
await serviceRegistry.register();
```

### Discover Service
```typescript
const url = await serviceRegistry.discoverService('model-service');
```

### Deregister Service
```typescript
await serviceRegistry.deregister();
```

## Configuration Service

### Load Configuration
```typescript
await configService.loadConfig();
```

### Get Configuration
```typescript
const value = configService.get('key', defaultValue);
```

### Set Configuration
```typescript
await configService.set('key', value);
```

## Distributed Tracing

### Add Trace Headers to HTTP Requests
```typescript
import { addTraceHeaders } from './utils/tracing';

const headers = addTraceHeaders({ 'Content-Type': 'application/json' });
await axios.get(url, { headers });
```

### Wrap Operation with Tracing
```typescript
import { withTracing } from './utils/tracing';

const result = await withTracing('operationName', async () => {
  // Your operation
  return await someAsyncOperation();
});
```

### Get Current Trace Context
```typescript
import { getTraceContext } from './utils/tracing';

const context = getTraceContext();
console.log(context.correlationId);
```

## Metrics

### Track Risk Operations
```typescript
import { 
  trackRiskCreated,
  trackRiskUpdated,
  trackRiskDeleted,
  trackRiskAssessmentCreated,
  trackRiskMitigationCreated
} from './utils/metrics';

trackRiskCreated();
trackRiskUpdated();
```

### Track Vendor Operations
```typescript
import {
  trackVendorCreated,
  trackVendorUpdated,
  trackVendorDeleted,
  trackVendorRiskCreated
} from './utils/metrics';

trackVendorCreated();
```

### Track External Risk Sync
```typescript
import { trackExternalRiskSync } from './utils/metrics';

const startTime = Date.now();
try {
  await syncExternalRisks();
  const duration = (Date.now() - startTime) / 1000;
  trackExternalRiskSync('MIT', true, duration);
} catch (error) {
  const duration = (Date.now() - startTime) / 1000;
  trackExternalRiskSync('MIT', false, duration);
}
```

### Set Connection Status
```typescript
import {
  setDatabaseConnectionStatus,
  setServiceRegistryConnectionStatus,
  setEventBusConnectionStatus,
  setServiceHealthStatus
} from './utils/metrics';

setDatabaseConnectionStatus(true);
setServiceRegistryConnectionStatus(true);
setEventBusConnectionStatus(true);
setServiceHealthStatus(true);
```

## Health Checks

### Health Endpoint
```bash
curl http://localhost:3003/health
```

### Readiness Endpoint
```bash
curl http://localhost:3003/ready
```

### Metrics Endpoint
```bash
curl http://localhost:3003/metrics
```

## Environment Variables

```bash
# Service Registry
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=risk-service
SERVICE_ID=risk-service-1
SERVICE_HOST=localhost
SERVICE_PORT=3003

# Configuration Service
CONFIG_SERVICE_HOST=localhost
CONFIG_SERVICE_PORT=8500

# Monitoring
PROMETHEUS_PORT=9090
JAEGER_AGENT_HOST=localhost
JAEGER_AGENT_PORT=6831
```

## Testing Commands

### Check Service Registration
```bash
curl http://localhost:8500/v1/agent/services | jq '.["risk-service-1"]'
```

### Check Service Health in Consul
```bash
curl http://localhost:8500/v1/health/service/risk-service
```

### Get Configuration from Consul
```bash
curl http://localhost:8500/v1/kv/services/risk-service?raw=true
```

### View Metrics
```bash
curl http://localhost:3003/metrics | grep risk_service
```

### Test with Correlation ID
```bash
curl -H "X-Correlation-ID: test-123" http://localhost:3003/api/risks
```

## Common Patterns

### Making HTTP Request to Another Service
```typescript
import { serviceRegistry } from './utils/serviceRegistry';
import { addTraceHeaders } from './utils/tracing';
import axios from 'axios';

// Discover service
const modelServiceUrl = await serviceRegistry.discoverService('model-service');

if (modelServiceUrl) {
  // Add trace headers
  const headers = addTraceHeaders({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  });

  // Make request
  const response = await axios.get(
    `${modelServiceUrl}/api/models/${modelId}`,
    { headers }
  );
}
```

### Publishing Event with Tracing
```typescript
import { eventPublisher } from './utils/eventPublisher';
import { getTraceContext } from './utils/tracing';

const traceContext = getTraceContext();

await eventPublisher.publish('risk.identified', {
  riskId: risk.id,
  severity: risk.severity
}, {
  correlationId: traceContext?.correlationId
});
```

### Tracking Database Operations
```typescript
import { trackDatabaseQuery } from './utils/metrics';

const startTime = Date.now();
const result = await db.query('SELECT * FROM risks WHERE id = $1', [riskId]);
const duration = (Date.now() - startTime) / 1000;

trackDatabaseQuery('SELECT', 'risks', duration);
```

## Startup Sequence

1. Load environment variables
2. Load configuration from Configuration Service
3. Connect to database
4. Register with Service Registry
5. Connect to Event Bus
6. Subscribe to events
7. Start HTTP server

## Shutdown Sequence

1. Stop accepting new requests
2. Deregister from Service Registry
3. Close Event Bus connections
4. Close database connections
5. Exit process

## Troubleshooting

### Service Not Registering
- Check Consul is running: `curl http://localhost:8500/v1/status/leader`
- Verify `SERVICE_REGISTRY_HOST` and `SERVICE_REGISTRY_PORT`

### Configuration Not Loading
- Check Consul KV: `curl http://localhost:8500/v1/kv/`
- Service uses defaults if Consul unavailable

### Metrics Not Updating
- Verify middleware is applied in index.ts
- Check metric tracking functions are called

### Trace Context Missing
- Ensure tracing middleware is applied before routes
- Use `addTraceHeaders()` for outgoing requests
