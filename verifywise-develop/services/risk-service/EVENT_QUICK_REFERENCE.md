# Risk Service - Event Publishing and Consumption Quick Reference

## Published Events

### risk.identified
**When**: A new risk is created
**Payload**:
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  likelihood: string;
  riskScore: number;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  ownerId: string;
}
```

### risk.assessed
**When**: Risk status changes to ASSESSED
**Payload**:
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  likelihood: string;
  riskScore: number;
  status: 'assessed';
  relatedEntityType: string;
  relatedEntityId: string;
  ownerId: string;
}
```

### risk.mitigated
**When**: Risk status changes to MITIGATED
**Payload**:
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  riskScore: number;
  status: 'mitigated';
  relatedEntityType: string;
  relatedEntityId: string;
  ownerId: string;
}
```

### risk.escalated
**When**: Risk severity increases to HIGH or CRITICAL
**Payload**:
```typescript
{
  riskId: string;
  title: string;
  description: string;
  category: string;
  previousSeverity: string;
  newSeverity: 'high' | 'critical';
  riskScore: number;
  relatedEntityType: string;
  relatedEntityId: string;
  ownerId: string;
}
```

### vendor.added
**When**: A new vendor is created
**Payload**:
```typescript
{
  vendorId: string;
  name: string;
  description: string;
  riskLevel: string;
  complianceStatus: string;
  contactInfo: object;
}
```

### vendor.risk_identified
**When**: A risk is associated with a vendor
**Payload**:
```typescript
{
  vendorId: string;
  vendorName: string;
  riskId: string;
  riskTitle: string;
  riskSeverity: string;
  riskScore: number;
  vendorRiskLevel: string;
  assessmentNotes?: string;
}
```

## Consumed Events

### project.created
**From**: Project Service
**Action**: Creates initial project risks
**Handler**: `EventHandlerService.handleProjectCreated()`

### model.registered
**From**: Model Service
**Action**: Creates initial model risks
**Handler**: `EventHandlerService.handleModelRegistered()`

### assessment.completed
**From**: Project Service
**Action**: Identifies compliance risks from assessment
**Handler**: `EventHandlerService.handleAssessmentCompleted()`

## Configuration

```bash
# .env file
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_VHOST=/
RABBITMQ_EXCHANGE=verifywise.events
```

## Usage Examples

### Publishing an Event
```typescript
import { eventPublisher } from './utils/eventPublisher';

await eventPublisher.publish('risk.identified', {
  riskId: risk.id,
  title: risk.title,
  // ... other fields
});
```

### Handling an Event
```typescript
// Automatically handled by EventHandlerService
// Events are routed based on event type
```

## Monitoring

### Health Check
```bash
curl http://localhost:3003/health
```

### RabbitMQ Management UI
- URL: http://localhost:15672
- Default credentials: guest/guest
- Queue: `risk-service.events`
- Dead Letter Queue: `risk-service.events.dlq`

## Troubleshooting

### Event Not Published
1. Check RabbitMQ connection: `eventPublisher.isEventBusConnected()`
2. Check logs for connection errors
3. Verify RabbitMQ is running: `docker ps | grep rabbitmq`

### Event Not Consumed
1. Check subscriber connection: `eventSubscriber.isEventBusConnected()`
2. Verify queue bindings in RabbitMQ Management UI
3. Check dead letter queue for failed messages
4. Review logs for processing errors

### Connection Issues
- Service automatically reconnects (max 10 attempts)
- Check network connectivity to RabbitMQ
- Verify credentials in environment variables
- Check RabbitMQ logs: `docker logs rabbitmq`

## Common Commands

```bash
# Start RabbitMQ
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management

# View RabbitMQ logs
docker logs -f rabbitmq

# Stop RabbitMQ
docker stop rabbitmq

# Remove RabbitMQ container
docker rm rabbitmq

# Start Risk Service
npm run dev

# View Risk Service logs
# (logs are output to console)
```

## Event Flow Examples

### Project Risk Assessment Flow
1. Project Service creates project → publishes `project.created`
2. Risk Service receives `project.created` → creates initial risks
3. Risk Service publishes `risk.identified` for each risk
4. Notification Service receives `risk.identified` → sends notifications

### Model Risk Assessment Flow
1. Model Service registers model → publishes `model.registered`
2. Risk Service receives `model.registered` → creates initial risks
3. Risk Service publishes `risk.identified` for each risk
4. Model Service receives `risk.identified` → updates model metadata

### Compliance Risk Flow
1. Project Service completes assessment → publishes `assessment.completed`
2. Risk Service receives `assessment.completed` → analyzes results
3. Risk Service creates compliance risks → publishes `risk.identified`
4. Notification Service receives `risk.identified` → alerts stakeholders
