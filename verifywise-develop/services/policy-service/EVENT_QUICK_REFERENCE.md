# Event Publishing and Consumption - Quick Reference

## Events Published by Policy Service

| Event Type | When Published | Key Payload Fields |
|------------|----------------|-------------------|
| `policy.created` | New policy created | policyId, title, category, status, ownerId, version |
| `policy.updated` | Policy updated | policyId, title, version, changes |
| `policy.approved` | Policy approved | policyId, approvedBy, approvedAt |
| `policy.published` | Policy published | policyId, title, content, effectiveDate |
| `policy.archived` | Policy archived | policyId, archivedAt |
| `policy.acknowledged` | User acknowledges policy | acknowledgmentId, policyId, userId, version |

## Events Consumed by Policy Service

| Event Type | Source Service | Handler Action |
|------------|----------------|----------------|
| `project.created` | Project Service | Suggest relevant policies based on compliance frameworks |
| `assessment.completed` | Project Service | Identify policy gaps and recommend policies |

## Quick Commands

```bash
# Test event publishing
npm run test:events publish

# Test event subscription (keeps running)
npm run test:events subscribe

# Test event bus connection
npm run test:events connection

# Test project.created event
npm run test:events project-created

# Test assessment.completed event
npm run test:events assessment-completed

# Run all tests
npm run test:events all
```

## Event Publisher Usage

```typescript
import { eventPublisher } from './utils/eventPublisher';

// Publish an event
await eventPublisher.publish('policy.created', {
  policyId: 'pol-123',
  title: 'My Policy',
  // ... other fields
}, {
  userId: 'user-456',
});
```

## Event Subscriber Usage

```typescript
import { eventSubscriber } from './utils/eventSubscriber';

// Connect and subscribe
await eventSubscriber.connect();
await eventSubscriber.subscribe();

// Events are automatically routed to EventHandlerService
```

## Event Handler Usage

```typescript
import { eventHandlerService } from './services/EventHandlerService';

// Handle an event
await eventHandlerService.handleEvent(event);

// Or handle specific event types
await eventHandlerService.handleProjectCreated(event);
await eventHandlerService.handleAssessmentCompleted(event);
```

## Configuration

Set these environment variables:

```bash
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/
RABBITMQ_EXCHANGE=verifywise.events
```

## Monitoring

Check event bus status:
```bash
# Check if publisher is connected
curl http://localhost:3007/health

# Check RabbitMQ management UI
open http://localhost:15672
```

View logs:
```bash
# View all logs
docker logs policy-service

# View event-related logs
docker logs policy-service | grep "Event"

# View published events
docker logs policy-service | grep "Event published"

# View consumed events
docker logs policy-service | grep "Received event"
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Events not publishing | Check RabbitMQ connection: `npm run test:events connection` |
| Events not consuming | Check subscriber logs: `docker logs policy-service \| grep "Event subscriber"` |
| Dead letter queue growing | Check RabbitMQ UI: http://localhost:15672 → Queues → policy-service.events.dlq |
| Connection errors | Verify RabbitMQ is running: `docker ps \| grep rabbitmq` |

## Event Flow Diagrams

### Policy Publication Flow
```
User → Policy Service → policy.published event → Notification Service → Users
```

### Project-Policy Integration Flow
```
Project Service → project.created event → Policy Service → Suggest Policies
```

### Assessment-Policy Gap Flow
```
Project Service → assessment.completed event → Policy Service → Identify Gaps → Recommend Policies
```

## Related Files

- Event Publisher: `src/utils/eventPublisher.ts`
- Event Subscriber: `src/utils/eventSubscriber.ts`
- Event Handler: `src/services/EventHandlerService.ts`
- Test Script: `scripts/test-events.ts`
- Full Documentation: `EVENT_PUBLISHING_CONSUMPTION.md`
