# Infrastructure Integration Guide

This document describes the infrastructure integrations implemented in the Notification Service.

## Overview

The Notification Service integrates with the following infrastructure components:

1. **Service Registry (Consul)** - Service discovery and health monitoring
2. **Configuration Service** - Centralized configuration management
3. **Event Bus (RabbitMQ)** - Asynchronous event-driven communication
4. **Distributed Tracing** - Request correlation and tracing across services
5. **Structured Logging** - Centralized logging with trace context
6. **Metrics Collection (Prometheus)** - Service metrics and monitoring

## 1. Service Registry Integration

### Overview
The service registers itself with Consul for service discovery and health monitoring.

### Configuration
```env
CONSUL_HOST=localhost
CONSUL_PORT=8500
SERVICE_ID=notification-service-1
SERVICE_HOST=localhost
SERVICE_PORT=3003
```

### Features
- **Automatic Registration**: Service registers on startup
- **Health Checks**: Consul performs periodic health checks via `/health` endpoint
- **Service Discovery**: Other services can discover this service via Consul
- **Graceful Deregistration**: Service deregisters on shutdown

### Usage
```typescript
import { registerService, deregisterService, discoverService } from './utils/serviceRegistry';

// Register service (called automatically on startup)
await registerService();

// Discover another service
const authServiceUrl = await discoverService('auth-service');

// Deregister (called automatically on shutdown)
await deregisterService();
```

## 2. Configuration Service Integration

### Overview
Fetches configuration from a centralized Configuration Service (Spring Cloud Config or Consul KV).

### Configuration
```env
CONFIG_SERVICE_URL=http://localhost:8888
CONFIG_SERVICE_ENABLED=false
```

### Features
- **Remote Configuration**: Fetch configuration from central service
- **Environment-Specific**: Supports dev, staging, production configs
- **Caching**: Caches configuration with TTL
- **Fallback**: Falls back to environment variables if unavailable
- **Hot Reload**: Watch for configuration changes

### Usage
```typescript
import { configServiceClient } from './utils/configService';

// Fetch all configuration
const config = await configServiceClient.fetchConfig();

// Get specific config value
const emailProvider = await configServiceClient.getConfig('email.provider', 'smtp');

// Merge with environment variables
const mergedConfig = await configServiceClient.mergeWithEnv(process.env);

// Watch for changes
const watcher = configServiceClient.watchConfig((newConfig) => {
  console.log('Configuration changed:', newConfig);
}, 30000);
```

## 3. Distributed Tracing

### Overview
Implements distributed tracing with correlation IDs to track requests across services.

### Features
- **Correlation ID Propagation**: Tracks requests across service boundaries
- **Span Creation**: Creates child spans for operations
- **Trace Context**: Stores trace context in async local storage
- **HTTP Header Propagation**: Adds trace headers to outgoing requests

### Headers
- `X-Correlation-ID`: Unique identifier for the entire request flow
- `X-Span-ID`: Unique identifier for the current operation
- `X-Parent-Span-ID`: Parent span identifier

### Usage
```typescript
import { tracingMiddleware, traceOperation, addTraceHeaders } from './utils/tracing';

// Add to Express app (already configured in app.ts)
app.use(tracingMiddleware('notification-service'));

// Trace an async operation
await traceOperation('send-email', async () => {
  await emailService.send(email);
});

// Add trace headers to outgoing HTTP request
const headers = addTraceHeaders({
  'Content-Type': 'application/json',
});
await axios.get(url, { headers });
```

### Log Output
```
2024-01-15 10:30:45 [info] [a1b2c3d4] [e5f6g7h8]: Incoming request: POST /api/notifications
2024-01-15 10:30:45 [info] [a1b2c3d4] [i9j0k1l2]: Operation completed: send-email
```

## 4. Structured Logging

### Overview
Winston-based structured logging with trace context integration.

### Configuration
```env
LOG_LEVEL=info
```

### Features
- **Structured JSON Logs**: All logs in JSON format
- **Trace Context**: Automatically includes correlation ID and span ID
- **Multiple Transports**: Console, file, and error logs
- **Log Levels**: error, warn, info, debug

### Usage
```typescript
import { logger } from './utils/logger';

// Logs automatically include trace context
logger.info('Processing notification', { notificationId: '123' });
logger.error('Failed to send email', { error: err.message });
logger.debug('Email provider selected', { provider: 'smtp' });
```

### Log Format
```json
{
  "timestamp": "2024-01-15 10:30:45",
  "level": "info",
  "message": "Processing notification",
  "service": "notification-service",
  "correlationId": "a1b2c3d4-e5f6-g7h8-i9j0-k1l2m3n4o5p6",
  "spanId": "e5f6g7h8-i9j0-k1l2-m3n4-o5p6q7r8s9t0",
  "traceId": "a1b2c3d4-e5f6-g7h8-i9j0-k1l2m3n4o5p6",
  "notificationId": "123"
}
```

## 5. Metrics Collection

### Overview
Prometheus metrics for monitoring service health and performance.

### Configuration
```env
ENABLE_METRICS=true
METRICS_PORT=9090
```

### Endpoints
- **Main Service**: `http://localhost:3003/metrics`
- **Metrics Server**: `http://localhost:9090/metrics` (separate port)

### Available Metrics

#### HTTP Metrics
- `notification_service_http_request_duration_seconds` - Request duration histogram
- `notification_service_http_requests_total` - Total HTTP requests counter

#### Email Metrics
- `notification_service_emails_sent_total` - Total emails sent
- `notification_service_email_send_duration_seconds` - Email send duration

#### Slack Metrics
- `notification_service_slack_messages_sent_total` - Total Slack messages

#### Webhook Metrics
- `notification_service_webhooks_triggered_total` - Total webhooks triggered
- `notification_service_webhook_execution_duration_seconds` - Webhook execution duration

#### Event Metrics
- `notification_service_events_received_total` - Total events received
- `notification_service_events_processed_total` - Total events processed
- `notification_service_event_processing_duration_seconds` - Event processing duration

#### Automation Metrics
- `notification_service_automation_rules_executed_total` - Total automation rules executed

#### Database Metrics
- `notification_service_database_queries_total` - Total database queries
- `notification_service_database_query_duration_seconds` - Query duration

#### Health Metrics
- `notification_service_health_status` - Service health (1=healthy, 0=unhealthy)
- `notification_service_database_connection_status` - Database connection status
- `notification_service_event_bus_connection_status` - Event bus connection status

### Usage
```typescript
import { 
  trackEmailSent, 
  trackSlackMessage, 
  trackWebhook,
  trackEvent,
  trackAutomationRule 
} from './utils/metrics';

// Track email sent
trackEmailSent('smtp', true);

// Track Slack message
trackSlackMessage(true);

// Track webhook
trackWebhook(true);

// Track event processing
trackEvent('user.registered', true);

// Track automation rule
trackAutomationRule('rule-123', true);
```

### Prometheus Configuration
```yaml
scrape_configs:
  - job_name: 'notification-service'
    static_configs:
      - targets: ['localhost:3003']
    metrics_path: '/metrics'
    scrape_interval: 15s
```

## 6. Health Checks

### Endpoints

#### Health Check
```
GET /health
```

Response:
```json
{
  "status": "healthy",
  "service": "notification-service",
  "timestamp": "2024-01-15T10:30:45.123Z"
}
```

#### Ready Check
```
GET /ready
```

Response:
```json
{
  "status": "ready",
  "service": "notification-service",
  "timestamp": "2024-01-15T10:30:45.123Z"
}
```

### Consul Health Check Configuration
Consul performs health checks every 10 seconds:
- **Interval**: 10s
- **Timeout**: 5s
- **Deregister After**: 30s (if unhealthy)

## Integration Testing

### Test Service Registration
```bash
# Check if service is registered
curl http://localhost:8500/v1/agent/services | jq '.["notification-service-1"]'

# Check service health
curl http://localhost:8500/v1/health/service/notification-service
```

### Test Metrics
```bash
# Get all metrics
curl http://localhost:3003/metrics

# Get specific metric
curl http://localhost:3003/metrics | grep notification_service_http_requests_total
```

### Test Tracing
```bash
# Send request with correlation ID
curl -H "X-Correlation-ID: test-123" http://localhost:3003/health

# Check logs for correlation ID
tail -f logs/combined.log | grep "test-123"
```

## Troubleshooting

### Service Not Registering
1. Check Consul is running: `curl http://localhost:8500/v1/status/leader`
2. Check network connectivity to Consul
3. Verify `CONSUL_HOST` and `CONSUL_PORT` environment variables
4. Check service logs for registration errors

### Configuration Not Loading
1. Verify Configuration Service is running
2. Check `CONFIG_SERVICE_URL` environment variable
3. Verify service name and environment in config path
4. Check service logs for configuration fetch errors

### Metrics Not Available
1. Verify `ENABLE_METRICS=true` in environment
2. Check metrics endpoint: `curl http://localhost:3003/metrics`
3. Verify Prometheus scrape configuration
4. Check service logs for metrics errors

### Tracing Not Working
1. Verify correlation ID in request headers
2. Check logs for correlation ID presence
3. Verify tracing middleware is configured in app.ts
4. Check for async context loss in async operations

## Best Practices

1. **Always use trace operations** for important async operations
2. **Track metrics** for all business operations (emails, webhooks, etc.)
3. **Use structured logging** with meaningful context
4. **Monitor health metrics** in production
5. **Set up alerts** for critical metrics (error rates, latency)
6. **Use correlation IDs** for debugging across services
7. **Keep configuration in Configuration Service** for production
8. **Test infrastructure integration** in staging before production

## References

- [Consul Documentation](https://www.consul.io/docs)
- [Spring Cloud Config](https://spring.io/projects/spring-cloud-config)
- [Prometheus Documentation](https://prometheus.io/docs)
- [Winston Logger](https://github.com/winstonjs/winston)
- [OpenTelemetry](https://opentelemetry.io/)
