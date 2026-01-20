# Event Subscriptions Quick Reference

## Quick Start

```bash
# 1. Ensure RabbitMQ is running
docker ps | grep rabbitmq

# 2. Set environment variables
export RABBITMQ_URL=amqp://guest:guest@localhost:5672/
export AUTO_EVALUATION_ENABLED=true

# 3. Start Evaluation Service
python src/app.py

# 4. Test event subscriptions
python scripts/test-event-subscriptions.py
```

## Subscribed Events

| Event Type | Purpose | Auto-Action |
|------------|---------|-------------|
| `model.registered` | New model registered | Trigger initial evaluation |
| `model.version_created` | New model version created | Trigger version evaluation |

## Event Handlers

### model.registered Handler

```python
# Payload
{
  "modelId": "model-123",
  "modelName": "GPT-4 Fine-tuned",
  "modelType": "llm",
  "version": "1.0.0"
}

# Action
- Validates modelId exists
- Checks AUTO_EVALUATION_ENABLED
- Triggers initial evaluation
- Publishes evaluation.started event
```

### model.version_created Handler

```python
# Payload
{
  "modelId": "model-123",
  "versionId": "version-456",
  "version": "2.0.0",
  "previousVersion": "1.0.0"
}

# Action
- Validates modelId exists
- Checks AUTO_EVALUATION_ENABLED
- Triggers version evaluation
- Publishes evaluation.started event
```

## Configuration

```bash
# Required
RABBITMQ_URL=amqp://guest:guest@localhost:5672/

# Optional
EVENT_BUS_ENABLED=true                    # Default: true
AUTO_EVALUATION_ENABLED=true              # Default: true
DEFAULT_TEST_SUITE_ID=default-suite-123   # Default: None
```

## Testing

### Publish Test Event

```python
import pika
import json

# Connect to RabbitMQ
connection = pika.BlockingConnection(
    pika.URLParameters('amqp://guest:guest@localhost:5672/')
)
channel = connection.channel()

# Publish event
event = {
    'type': 'model.registered',
    'payload': {'modelId': 'test-123', 'modelName': 'Test Model'}
}
channel.basic_publish(
    exchange='model.events',
    routing_key='model.registered',
    body=json.dumps(event)
)
```

### Check Queue

```bash
# RabbitMQ Management UI
http://localhost:15672

# Queue name
evaluation-service-queue

# Check bindings
- Exchange: model.events
- Routing keys: model.registered, model.version_created
```

## Monitoring

### Log Messages

```bash
# Successful subscription
INFO: Subscribed to model.registered event
INFO: Subscribed to model.version_created event
INFO: Event subscriptions initialized successfully

# Event received
INFO: Received event: model.registered
INFO: Processing model.registered event for model: Test Model

# Evaluation triggered
INFO: Triggering automatic evaluation for model test-123
INFO: Evaluation queued successfully: eval-test-123-initial
```

### Metrics

```bash
# Check service health
curl http://localhost:8000/health

# Check metrics
curl http://localhost:8000/metrics
```

## Troubleshooting

### Events Not Received

```bash
# 1. Check RabbitMQ connection
docker logs <rabbitmq-container>

# 2. Verify queue exists
# Access RabbitMQ UI and check evaluation-service-queue

# 3. Check service logs
grep "Connected to RabbitMQ" logs/app.log
grep "Event subscriptions initialized" logs/app.log
```

### Events Not Processed

```bash
# 1. Check AUTO_EVALUATION_ENABLED
echo $AUTO_EVALUATION_ENABLED

# 2. Check for errors
grep "Error handling event" logs/app.log

# 3. Verify handler registration
grep "Subscribed to" logs/app.log
```

### Connection Issues

```bash
# 1. Verify RabbitMQ URL
echo $RABBITMQ_URL

# 2. Test connection
python -c "import pika; pika.BlockingConnection(pika.URLParameters('$RABBITMQ_URL'))"

# 3. Check reconnection attempts
grep "Attempting to reconnect" logs/app.log
```

## Common Commands

```bash
# Start service with event subscriptions
python src/app.py

# Test event subscriptions
python scripts/test-event-subscriptions.py

# Check RabbitMQ status
docker exec <rabbitmq-container> rabbitmqctl status

# List queues
docker exec <rabbitmq-container> rabbitmqctl list_queues

# List bindings
docker exec <rabbitmq-container> rabbitmqctl list_bindings

# Purge queue (for testing)
docker exec <rabbitmq-container> rabbitmqctl purge_queue evaluation-service-queue
```

## Architecture

```
┌─────────────────┐
│  Model Service  │
└────────┬────────┘
         │ Publishes
         │ model.registered
         │ model.version_created
         ▼
┌─────────────────┐
│   Event Bus     │
│   (RabbitMQ)    │
└────────┬────────┘
         │ Routes to
         │ evaluation-service-queue
         ▼
┌─────────────────┐
│  Event          │
│  Subscriber     │
└────────┬────────┘
         │ Dispatches to
         ▼
┌─────────────────┐
│  Event          │
│  Subscription   │
│  Service        │
└────────┬────────┘
         │ Triggers
         ▼
┌─────────────────┐
│  Evaluation     │
│  Execution      │
└─────────────────┘
```

## Files

```
EvalServer/
├── src/
│   ├── utils/
│   │   ├── event_subscriber.py      # Event subscription utility
│   │   └── event_publisher.py       # Event publishing utility
│   ├── services/
│   │   └── event_subscription_service.py  # Event handlers
│   └── app.py                        # Service initialization
├── scripts/
│   └── test-event-subscriptions.py  # Test script
└── EVENT_SUBSCRIPTIONS_GUIDE.md     # Full documentation
```

## Next Steps

1. ✅ Event subscriptions implemented
2. ⏭️ Implement actual evaluation triggering logic
3. ⏭️ Add evaluation job queue
4. ⏭️ Implement evaluation execution
5. ⏭️ Add evaluation result storage
6. ⏭️ Publish evaluation.completed events

## Related Documentation

- [Event Subscriptions Guide](EVENT_SUBSCRIPTIONS_GUIDE.md)
- [Event Publishing Quick Reference](EVENT_PUBLISHING_QUICK_REFERENCE.md)
- [Microservice Quick Reference](MICROSERVICE_QUICK_REFERENCE.md)
