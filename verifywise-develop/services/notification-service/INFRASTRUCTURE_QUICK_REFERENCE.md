# Infrastructure Integration Quick Reference

## Environment Variables

```bash
# Service Registry
CONSUL_HOST=localhost
CONSUL_PORT=8500
SERVICE_ID=notification-service-1
SERVICE_HOST=localhost
SERVICE_PORT=3003

# Configuration Service
CONFIG_SERVICE_URL=http://localhost:8888
CONFIG_SERVICE_ENABLED=false

# Monitoring
ENABLE_METRICS=true
METRICS_PORT=9090
LOG_LEVEL=info
```

## Key Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /health` | Health check for Consul |
| `GET /ready` | Readiness check |
| `GET /metrics` | Prometheus metrics |

## Common Commands

### Check Service Registration
```bash
curl http://localhost:8500/v1/agent/services | jq '.["notification-service-1"]'
```

### View Metrics
```bash
curl http://localhost:3003/metrics
```

### Test with Correlation ID
```bash
curl -H "X-Correlation-ID: test-123" http://localhost:3003/health
```

### View Logs with Trace
```bash
tail -f logs/combined.log | grep "test-123"
```

## Code Snippets

### Track Email Sent
```typescript
import { trackEmailSent } from './utils/metrics';
trackEmailSent('smtp', true);
```

### Trace Operation
```typescript
import { traceOperation } from './utils/tracing';
await traceOperation('send-email', async () => {
  await emailService.send(email);
});
```

### Add Trace Headers
```typescript
import { addTraceHeaders } from './utils/tracing';
const headers = addTraceHeaders({ 'Content-Type': 'application/json' });
await axios.get(url, { headers });
```

### Discover Service
```typescript
import { discoverService } from './utils/serviceRegistry';
const authServiceUrl = await discoverService('auth-service');
```

### Get Configuration
```typescript
import { configServiceClient } from './utils/configService';
const value = await configServiceClient.getConfig('key', 'default');
```

## Metrics Labels

### HTTP Metrics
- `method`: GET, POST, PUT, DELETE
- `route`: API route path
- `status_code`: HTTP status code

### Email Metrics
- `provider`: smtp, ses, resend
- `status`: success, failure

### Event Metrics
- `event_type`: Event type name
- `status`: success, failure

### Automation Metrics
- `rule_id`: Automation rule ID
- `status`: success, failure

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Service not registering | Check Consul connectivity and logs |
| Metrics not showing | Verify `ENABLE_METRICS=true` |
| Tracing not working | Check correlation ID in headers |
| Config not loading | Verify Configuration Service URL |

## Health Status Codes

| Metric | Value | Meaning |
|--------|-------|---------|
| `service_health_status` | 1 | Healthy |
| `service_health_status` | 0 | Unhealthy |
| `database_connection_status` | 1 | Connected |
| `database_connection_status` | 0 | Disconnected |
| `event_bus_connection_status` | 1 | Connected |
| `event_bus_connection_status` | 0 | Disconnected |
