# Model Service - Event Publishing & Consumption Quick Reference

## Published Events

| Event Type | Trigger | Location |
|------------|---------|----------|
| `model.registered` | Model created | `ModelService.createModel()` |
| `model.updated` | Model updated | `ModelService.updateModel()` |
| `model.deployed` | Status → DEPLOYED | `ModelService.updateModelStatus()` |
| `model.retired` | Status → RETIRED | `ModelService.updateModelStatus()` |
| `model.version_created` | Version created | `ModelVersionService.createVersion()` |

## Consumed Events

| Event Type | Source | Handler | Purpose |
|------------|--------|---------|---------|
| `evaluation.completed` | Evaluation Service | `handleEvaluationCompleted()` | Record model metrics |
| `risk.identified` | Risk Service | `handleRiskIdentified()` | Link risks to models |

## Event Structure

```typescript
{
  id: string;                    // Unique event ID
  type: string;                  // Event type (e.g., 'model.registered')
  source: string;                // Source service (e.g., 'model-service')
  timestamp: string;             // ISO 8601 timestamp
  correlationId: string;         // For distributed tracing
  payload: Record<string, any>;  // Event-specific data
  metadata: {
    version: string;             // Event schema version
    retryCount: number;          // Number of retry attempts
    userId?: string;             // User who triggered the event
    tenantId?: string;           // Multi-tenancy support
  };
}
```

## Configuration

```env
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/
```

## Key Files

- **Event Publisher**: `src/utils/eventPublisher.ts`
- **Event Subscriber**: `src/utils/eventSubscriber.ts`
- **Event Handlers**: `src/services/EventHandlerService.ts`
- **Tests**: `src/__tests__/event*.test.ts`

## Testing Events

### Publish a Test Event
```typescript
import { eventPublisher } from './utils/eventPublisher';

await eventPublisher.publish('model.registered', {
  modelId: 'test-123',
  name: 'Test Model',
  type: 'classification',
  ownerId: 'user-456'
});
```

### Simulate Event Consumption
```typescript
import { eventHandlerService } from './services/EventHandlerService';

const event = {
  id: 'event-123',
  type: 'evaluation.completed',
  source: 'evaluation-service',
  timestamp: new Date().toISOString(),
  payload: { /* ... */ }
};

await eventHandlerService.handleEvent(event);
```

## Monitoring

Check event processing logs:
```bash
# View event publishing
grep "Event published" logs/model-service.log

# View event consumption
grep "Event processed successfully" logs/model-service.log

# View errors
grep "Failed to" logs/model-service.log
```

## Troubleshooting

### Events Not Being Published
1. Check RabbitMQ connection: `eventPublisher.connect()`
2. Verify exchange exists: `verifywise.events`
3. Check logs for connection errors

### Events Not Being Consumed
1. Check subscription status: `eventSubscriber.isEventBusConnected()`
2. Verify queue bindings: `model-service.events`
3. Check dead letter queue: `model-service.events.dlq`

### Dead Letter Queue
```bash
# View messages in DLQ
rabbitmqctl list_queues name messages

# Purge DLQ (careful!)
rabbitmqctl purge_queue model-service.events.dlq
```

## Requirements Validated

✅ **3.3**: Services publish events to notify other services of state changes  
✅ **3.4**: Event Bus delivers events reliably with at-least-once delivery guarantees
