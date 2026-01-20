# Event Subscriptions Guide - Evaluation Service

## Overview

The Evaluation Service subscribes to model-related events from the event bus (RabbitMQ) to automatically trigger evaluations when models are registered or updated. This enables a reactive, event-driven architecture where model changes automatically initiate quality assessments.

## Architecture

### Event Flow

```
Model Service                Event Bus              Evaluation Service
     |                          |                          |
     |-- model.registered -->   |                          |
     |                          |-- model.registered -->   |
     |                          |                          |-- Trigger Evaluation
     |                          |                          |-- evaluation.started -->
     |                          |                          |
     |-- model.version_created->|                          |
     |                          |-- model.version_created->|
     |                          |                          |-- Trigger Evaluation
     |                          |                          |-- evaluation.started -->
```

## Subscribed Events

### 1. model.registered

**Purpose**: Trigger initial evaluation when a new model is registered

**Event Schema**:
```json
{
  "id": "event-uuid",
  "type": "model.registered",
  "source": "model-service",
  "timestamp": "2024-01-15T10:30:00Z",
  "correlationId": "correlation-uuid",
  "payload": {
    "modelId": "model-123",
    "modelName": "GPT-4 Fine-tuned",
    "modelType": "llm",
    "framework": "transformers",
    "version": "1.0.0",
    "ownerId": "user-456",
    "projectId": "project-789"
  },
  "metadata": {
    "version": "1.0",
    "retryCount": 0
  }
}
```

**Handler Behavior**:
1. Extracts model ID and name from payload
2. Checks if auto-evaluation is enabled
3. Triggers initial evaluation for the model
4. Publishes `evaluation.started` event

### 2. model.version_created

**Purpose**: Trigger evaluation when a new model version is created

**Event Schema**:
```json
{
  "id": "event-uuid",
  "type": "model.version_created",
  "source": "model-service",
  "timestamp": "2024-01-15T11:00:00Z",
  "correlationId": "correlation-uuid",
  "payload": {
    "modelId": "model-123",
    "versionId": "version-456",
    "version": "2.0.0",
    "changes": "Updated training data",
    "previousVersion": "1.0.0"
  },
  "metadata": {
    "version": "1.0",
    "retryCount": 0
  }
}
```

**Handler Behavior**:
1. Extracts model ID and version information
2. Checks if auto-evaluation is enabled
3. Triggers evaluation for the new version
4. Publishes `evaluation.started` event

## Configuration

### Environment Variables

```bash
# Event Bus Configuration
RABBITMQ_URL=amqp://guest:guest@localhost:5672/
EVENT_BUS_ENABLED=true

# Auto-Evaluation Configuration
AUTO_EVALUATION_ENABLED=true
DEFAULT_TEST_SUITE_ID=default-suite-123

# Service Configuration
SERVICE_NAME=evaluation-service
```

### Configuration Options

| Variable | Default | Description |
|----------|---------|-------------|
| `RABBITMQ_URL` | `amqp://guest:guest@localhost:5672/` | RabbitMQ connection URL |
| `EVENT_BUS_ENABLED` | `true` | Enable/disable event bus integration |
| `AUTO_EVALUATION_ENABLED` | `true` | Enable/disable automatic evaluation triggering |
| `DEFAULT_TEST_SUITE_ID` | `None` | Default test suite to use for auto-evaluations |

## Implementation Details

### Event Subscriber

**File**: `src/utils/event_subscriber.py`

The `EventSubscriber` class handles:
- Connection to RabbitMQ
- Queue declaration and binding
- Message consumption
- Event routing to handlers
- Error handling and acknowledgment

**Key Features**:
- Automatic reconnection on connection loss
- QoS configuration (prefetch_count=1)
- Durable queues and exchanges
- Manual message acknowledgment
- Structured logging with correlation IDs

### Event Subscription Service

**File**: `src/services/event_subscription_service.py`

The `EventSubscriptionService` class handles:
- Event subscription initialization
- Event handler registration
- Automatic evaluation triggering
- Event publishing for evaluation lifecycle

**Key Features**:
- Configurable auto-evaluation
- Correlation ID propagation
- Error handling with failed event publishing
- Extensible handler architecture

## Usage

### Starting the Service

The event subscriptions are automatically initialized when the Evaluation Service starts:

```python
# In app.py startup event
await event_subscriber.connect()
await event_subscription_service.initialize_subscriptions()
```

### Testing Event Subscriptions

Use the test script to publish test events:

```bash
# Navigate to EvalServer directory
cd verifywise-develop/EvalServer

# Run test script
python scripts/test-event-subscriptions.py
```

The script will:
1. Check RabbitMQ connectivity
2. Verify the evaluation service queue exists
3. Publish test `model.registered` and `model.version_created` events
4. Provide instructions for verifying event processing

### Monitoring Event Processing

Check the service logs for event processing:

```bash
# Look for these log messages
INFO: Received event: model.registered
INFO: Processing model.registered event for model: Test LLM Model
INFO: Successfully triggered initial evaluation for model: test-model-123
INFO: Evaluation queued successfully: eval-test-model-123-initial
```

## Event Processing Flow

### 1. Event Reception

```
RabbitMQ → EventSubscriber.on_message() → Parse JSON → Route to Handler
```

### 2. Event Handling

```
Handler → Validate Payload → Check Auto-Evaluation → Trigger Evaluation
```

### 3. Evaluation Triggering

```
Create Evaluation Record → Queue Evaluation Job → Publish evaluation.started
```

### 4. Acknowledgment

```
Success → ACK Message
Failure → NACK Message (no requeue)
```

## Error Handling

### Connection Errors

- Automatic reconnection with exponential backoff
- Maximum 10 reconnection attempts
- 5-second delay between attempts

### Event Processing Errors

- Errors are logged with full context
- Failed events are NACK'd without requeue
- `evaluation.failed` event is published
- Dead letter queue can be configured for failed events

### Example Error Handling

```python
try:
    await handler(event)
    channel.basic_ack(delivery_tag=method.delivery_tag)
except Exception as error:
    logger.error(f'Error handling event: {error}', exc_info=True)
    channel.basic_nack(delivery_tag=method.delivery_tag, requeue=False)
    
    # Publish failure event
    await event_publisher.publish(
        event_type='evaluation.failed',
        payload={'modelId': model_id, 'error': str(error)}
    )
```

## Extending Event Subscriptions

### Adding New Event Subscriptions

1. **Add subscription in `event_subscription_service.py`**:

```python
async def subscribe_to_new_events(self) -> None:
    """Subscribe to new event type"""
    event_subscriber.subscribe('new.event.type', self.handle_new_event)
    logger.info('Subscribed to new.event.type event')
```

2. **Implement event handler**:

```python
async def handle_new_event(self, event: Dict[str, Any]) -> None:
    """Handle new event type"""
    try:
        payload = event.get('payload', {})
        # Process event
        logger.info(f'Processing new event: {event.get("type")}')
    except Exception as error:
        logger.error(f'Error handling new event: {error}')
        raise
```

3. **Call subscription in `initialize_subscriptions()`**:

```python
async def initialize_subscriptions(self) -> None:
    await self.subscribe_to_model_events()
    await self.subscribe_to_new_events()  # Add this line
    await event_subscriber.start_consuming()
```

## Troubleshooting

### Events Not Being Received

1. **Check RabbitMQ connection**:
   ```bash
   # Verify RabbitMQ is running
   docker ps | grep rabbitmq
   
   # Check RabbitMQ logs
   docker logs <rabbitmq-container-id>
   ```

2. **Verify queue bindings**:
   ```bash
   # Access RabbitMQ management UI
   http://localhost:15672
   
   # Check queue bindings for evaluation-service-queue
   ```

3. **Check service logs**:
   ```bash
   # Look for connection messages
   grep "Connected to RabbitMQ" logs/evaluation-service.log
   grep "Event subscriptions initialized" logs/evaluation-service.log
   ```

### Events Not Being Processed

1. **Check handler registration**:
   - Verify handlers are registered in `initialize_subscriptions()`
   - Check for typos in event type names

2. **Check auto-evaluation setting**:
   ```bash
   # Verify AUTO_EVALUATION_ENABLED is true
   echo $AUTO_EVALUATION_ENABLED
   ```

3. **Review error logs**:
   ```bash
   # Look for processing errors
   grep "Error handling event" logs/evaluation-service.log
   ```

### High Message Queue Depth

1. **Check consumer status**:
   - Verify service is running and consuming
   - Check for processing bottlenecks

2. **Scale consumers**:
   - Increase service replicas
   - Adjust QoS prefetch count

3. **Monitor processing time**:
   - Review evaluation execution time
   - Optimize slow operations

## Best Practices

### 1. Idempotency

Ensure event handlers are idempotent:
- Check if evaluation already exists before creating
- Use unique evaluation IDs based on model ID and version
- Handle duplicate events gracefully

### 2. Error Recovery

- Don't requeue failed events indefinitely
- Publish failure events for monitoring
- Implement dead letter queue for manual review

### 3. Monitoring

- Track event processing metrics
- Monitor queue depth
- Alert on processing failures
- Log correlation IDs for tracing

### 4. Testing

- Test event handlers in isolation
- Use test events for integration testing
- Verify error handling paths
- Test reconnection logic

## Related Documentation

- [Event Publishing Quick Reference](EVENT_PUBLISHING_QUICK_REFERENCE.md)
- [Microservice Quick Reference](MICROSERVICE_QUICK_REFERENCE.md)
- [Event Bus Deployment Guide](../kubernetes/microservices/EVENT_BUS_DEPLOYMENT_GUIDE.md)

## Support

For issues or questions:
1. Check service logs for error messages
2. Verify RabbitMQ connectivity
3. Review event payload format
4. Consult the troubleshooting section above
