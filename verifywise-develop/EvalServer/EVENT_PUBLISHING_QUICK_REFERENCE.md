# Event Publishing Quick Reference - Evaluation Service

## Overview

The Evaluation Service publishes domain events to notify other microservices about evaluation lifecycle changes.

## Published Events

### 1. evaluation.started
**When**: Evaluation begins running  
**Payload**:
```json
{
    "evaluationId": "deepeval_tenant_20260115_120000",
    "tenant": "tenant-id",
    "modelName": "model-name",
    "startedAt": "2026-01-15T12:00:00Z"
}
```

### 2. evaluation.completed
**When**: Evaluation finishes successfully  
**Payload**:
```json
{
    "evaluationId": "deepeval_tenant_20260115_120000",
    "tenant": "tenant-id",
    "modelName": "model-name",
    "completedAt": "2026-01-15T12:30:00Z",
    "summary": {
        "total_samples": 100,
        "metrics": {...}
    }
}
```

### 3. evaluation.failed
**When**: Evaluation encounters an error  
**Payload**:
```json
{
    "evaluationId": "deepeval_tenant_20260115_120000",
    "tenant": "tenant-id",
    "modelName": "model-name",
    "failedAt": "2026-01-15T12:15:00Z",
    "error": "Error message"
}
```

### 4. benchmark.completed
**When**: Arena comparison completes  
**Payload**:
```json
{
    "benchmarkId": "arena_tenant_20260115_120000",
    "tenant": "tenant-id",
    "winner": "Model A",
    "winCounts": {
        "Model A": 7,
        "Model B": 3
    },
    "totalPrompts": 10,
    "completedAt": "2026-01-15T12:45:00Z"
}
```

## Configuration

### Environment Variables

```bash
# RabbitMQ connection URL
RABBITMQ_URL=amqp://guest:guest@localhost:5672/

# Service name for event source
SERVICE_NAME=evaluation-service

# Enable/disable event publishing
EVENT_BUS_ENABLED=true
```

### Docker Compose

```yaml
evaluation-service:
  environment:
    - RABBITMQ_URL=amqp://rabbitmq:5672/
    - EVENT_BUS_ENABLED=true
    - SERVICE_NAME=evaluation-service
  depends_on:
    - rabbitmq
```

## Usage in Code

### Publishing an Event

```python
from utils.event_publisher import event_publisher

# Publish event
await event_publisher.publish(
    event_type='evaluation.completed',
    payload={
        'evaluationId': eval_id,
        'tenant': tenant,
        'modelName': model_name,
        'completedAt': datetime.now().isoformat()
    },
    metadata={
        'tenantId': tenant
    }
)
```

### Checking Connection Status

```python
if event_publisher.is_event_bus_connected():
    print("Connected to event bus")
else:
    print("Not connected to event bus")
```

## Event Exchange

- **Exchange Name**: `evaluation.events`
- **Exchange Type**: `topic`
- **Routing Key**: Event type (e.g., `evaluation.completed`)
- **Durability**: Durable (survives broker restart)

## Subscribing to Events (Other Services)

To subscribe to evaluation events from another service:

```python
import pika

connection = pika.BlockingConnection(
    pika.URLParameters('amqp://guest:guest@localhost:5672/')
)
channel = connection.channel()

# Declare exchange
channel.exchange_declare(
    exchange='evaluation.events',
    exchange_type='topic',
    durable=True
)

# Create queue
channel.queue_declare(queue='my-service-queue', durable=True)

# Bind to specific events
channel.queue_bind(
    exchange='evaluation.events',
    queue='my-service-queue',
    routing_key='evaluation.completed'
)

# Consume messages
def callback(ch, method, properties, body):
    event = json.loads(body)
    print(f"Received event: {event['type']}")
    # Process event...
    ch.basic_ack(delivery_tag=method.delivery_tag)

channel.basic_consume(
    queue='my-service-queue',
    on_message_callback=callback
)

channel.start_consuming()
```

## Monitoring

### RabbitMQ Management UI

Access at: http://localhost:15672 (default credentials: guest/guest)

**Check**:
- Exchange `evaluation.events` exists
- Messages are being published
- Queues are consuming messages
- No message buildup in queues

### Application Logs

Look for log entries:
```
[INFO] Published event: evaluation.completed
[INFO] Connected to event bus
[WARNING] Failed to publish event: connection error
```

## Troubleshooting

### Event Not Publishing

1. **Check RabbitMQ is running**:
   ```bash
   docker ps | grep rabbitmq
   ```

2. **Check connection URL**:
   ```bash
   echo $RABBITMQ_URL
   ```

3. **Check event bus enabled**:
   ```bash
   echo $EVENT_BUS_ENABLED
   ```

4. **Check application logs**:
   ```bash
   tail -f logs/evaluation-service.log | grep "event"
   ```

### Connection Failures

The event publisher automatically reconnects with exponential backoff:
- Initial delay: 5 seconds
- Max attempts: 10
- Service continues to function even if event bus is unavailable

### Disable Event Publishing

For testing or troubleshooting:
```bash
export EVENT_BUS_ENABLED=false
```

## Integration Examples

### Notification Service

Subscribe to `evaluation.completed` to send notifications:
```python
# When evaluation completes, send email to model owner
await subscribeToEvent('evaluation.completed', async (event) => {
    const { evaluationId, modelName } = event.payload;
    await sendEmail({
        to: modelOwner,
        subject: `Evaluation Complete: ${modelName}`,
        body: `Your evaluation ${evaluationId} has completed.`
    });
});
```

### Model Service

Subscribe to `evaluation.completed` to update model metrics:
```python
# When evaluation completes, update model metrics
await subscribeToEvent('evaluation.completed', async (event) => {
    const { modelName, summary } = event.payload;
    await updateModelMetrics(modelName, summary.metrics);
});
```

### Reporting Service

Subscribe to all evaluation events for activity logging:
```python
# Log all evaluation events
await subscribeToEvent('evaluation.*', async (event) => {
    await logActivity({
        entityType: 'evaluation',
        entityId: event.payload.evaluationId,
        action: event.type,
        timestamp: event.timestamp
    });
});
```

## Best Practices

1. **Always include tenant information** in event payloads for multi-tenancy
2. **Use correlation IDs** for distributed tracing
3. **Keep payloads small** - include only essential data
4. **Handle publishing failures gracefully** - don't block evaluation execution
5. **Monitor event bus health** - set up alerts for connection failures
6. **Version your events** - include version in metadata for schema evolution
7. **Document event schemas** - maintain clear documentation of event structures

## Related Documentation

- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
- [Event Bus Deployment Guide](../../kubernetes/microservices/EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Service Integration Guide](../../kubernetes/microservices/README.md)

## Support

For issues or questions:
1. Check application logs
2. Verify RabbitMQ is running and accessible
3. Review event bus configuration
4. Consult microservices architecture documentation
