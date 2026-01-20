# Event Publishing and Consumption - Policy Service

## Overview

The Policy Service implements event-driven architecture to communicate with other microservices in the VerifyWise platform. This document describes the events published and consumed by the Policy Service.

## Architecture

The Policy Service uses RabbitMQ as the event bus for asynchronous communication:

- **Event Publisher**: Publishes domain events when policy-related actions occur
- **Event Subscriber**: Subscribes to events from other services to trigger policy-related workflows
- **Event Handler**: Processes incoming events and performs appropriate actions

## Events Published

The Policy Service publishes the following events:

### 1. policy.created

Published when a new policy is created.

**Event Type**: `policy.created`

**Payload**:
```typescript
{
  policyId: string;
  title: string;
  description?: string;
  category: string;
  status: string;
  ownerId: string;
  version: string;
  createdAt: string;
}
```

**Metadata**:
```typescript
{
  userId: string;
}
```

**Example**:
```json
{
  "id": "evt-123",
  "type": "policy.created",
  "source": "policy-service",
  "timestamp": "2024-01-17T10:00:00Z",
  "correlationId": "corr-456",
  "payload": {
    "policyId": "pol-789",
    "title": "AI Model Documentation Policy",
    "description": "Policy for documenting AI models",
    "category": "documentation",
    "status": "draft",
    "ownerId": "user-123",
    "version": "1.0.0",
    "createdAt": "2024-01-17T10:00:00Z"
  },
  "metadata": {
    "version": "1.0",
    "userId": "user-123"
  }
}
```

### 2. policy.updated

Published when a policy is updated.

**Event Type**: `policy.updated`

**Payload**:
```typescript
{
  policyId: string;
  title: string;
  description?: string;
  category: string;
  status: string;
  version: string;
  updatedAt: string;
  changes: Record<string, any>;
}
```

**Metadata**:
```typescript
{
  userId: string;
}
```

### 3. policy.approved

Published when a policy is approved.

**Event Type**: `policy.approved`

**Payload**:
```typescript
{
  policyId: string;
  title: string;
  category: string;
  version: string;
  approvedBy: string;
  approvedAt: string;
  ownerId: string;
}
```

**Metadata**:
```typescript
{
  userId: string;
}
```

### 4. policy.published

Published when a policy is published and becomes active.

**Event Type**: `policy.published`

**Payload**:
```typescript
{
  policyId: string;
  title: string;
  description?: string;
  category: string;
  version: string;
  effectiveDate?: string;
  expiryDate?: string;
  ownerId: string;
  content: string;
}
```

**Use Cases**:
- Notification Service sends notifications to all users
- Project Service links policy to relevant projects
- Reporting Service updates compliance dashboards

### 5. policy.archived

Published when a policy is archived.

**Event Type**: `policy.archived`

**Payload**:
```typescript
{
  policyId: string;
  title: string;
  category: string;
  version: string;
  ownerId: string;
  archivedAt: string;
}
```

### 6. policy.acknowledged

Published when a user acknowledges a policy.

**Event Type**: `policy.acknowledged`

**Payload**:
```typescript
{
  acknowledgmentId: string;
  policyId: string;
  policyTitle: string;
  userId: string;
  version: string;
  acknowledgedAt: string;
}
```

**Metadata**:
```typescript
{
  userId: string;
}
```

**Use Cases**:
- Reporting Service tracks acknowledgment rates
- Notification Service sends confirmation to user
- Compliance tracking updates

## Events Consumed

The Policy Service subscribes to the following events:

### 1. project.created

Consumed from Project Service when a new project is created.

**Event Type**: `project.created`

**Payload**:
```typescript
{
  projectId: string;
  name: string;
  description?: string;
  ownerId: string;
  complianceFrameworks?: string[];
  startDate?: string;
  endDate?: string;
}
```

**Handler Action**:
- Suggests relevant policies based on compliance frameworks
- Auto-assigns mandatory policies
- Notifies project owner about recommended policies

**Example Handler Logic**:
```typescript
async handleProjectCreated(event: DomainEvent): Promise<void> {
  const payload = event.payload as ProjectCreatedPayload;
  
  // Suggest policies based on compliance frameworks
  if (payload.complianceFrameworks) {
    for (const framework of payload.complianceFrameworks) {
      // Query policy templates for the framework
      // Create policy recommendations
      // Notify project owner
    }
  }
}
```

### 2. assessment.completed

Consumed from Project Service when an assessment is completed.

**Event Type**: `assessment.completed`

**Payload**:
```typescript
{
  assessmentId: string;
  projectId: string;
  framework: string;
  status: string;
  completionPercentage: number;
  questions?: Array<{
    id: string;
    question: string;
    answer?: string;
    score?: number;
    riskLevel?: string;
  }>;
  identifiedRisks?: Array<{
    title: string;
    description: string;
    category: string;
    severity: string;
  }>;
  policyGaps?: Array<{
    area: string;
    description: string;
    recommendedPolicies: string[];
  }>;
}
```

**Handler Action**:
- Identifies policy gaps from assessment results
- Recommends policies to address gaps
- Creates policy review tasks for high-risk areas
- Notifies relevant stakeholders

**Example Handler Logic**:
```typescript
async handleAssessmentCompleted(event: DomainEvent): Promise<void> {
  const payload = event.payload as AssessmentCompletedPayload;
  
  // Process policy gaps
  if (payload.policyGaps) {
    for (const gap of payload.policyGaps) {
      // Create policy gap records
      // Suggest recommended policies
      // Notify stakeholders
    }
  }
  
  // Analyze high-risk questions
  const highRiskQuestions = payload.questions?.filter(
    q => q.riskLevel === 'high' || q.score < 50
  );
  
  // Recommend policy updates
}
```

## Event Flow Examples

### Example 1: Policy Publication Flow

```
1. User approves policy
   ↓
2. Policy Service publishes policy.approved event
   ↓
3. User publishes policy
   ↓
4. Policy Service publishes policy.published event
   ↓
5. Notification Service receives event
   ↓
6. Notification Service sends notifications to all users
   ↓
7. Users acknowledge policy
   ↓
8. Policy Service publishes policy.acknowledged events
   ↓
9. Reporting Service tracks acknowledgment rates
```

### Example 2: Project-Policy Integration Flow

```
1. Project Service creates new project with EU AI Act framework
   ↓
2. Project Service publishes project.created event
   ↓
3. Policy Service receives event
   ↓
4. Policy Service queries EU AI Act policy templates
   ↓
5. Policy Service suggests relevant policies
   ↓
6. Policy Service notifies project owner (via Notification Service)
```

### Example 3: Assessment-Policy Gap Flow

```
1. Project Service completes assessment
   ↓
2. Project Service publishes assessment.completed event
   ↓
3. Policy Service receives event
   ↓
4. Policy Service analyzes policy gaps
   ↓
5. Policy Service identifies missing documentation policy
   ↓
6. Policy Service recommends "AI Documentation Policy"
   ↓
7. Policy Service creates policy review task
   ↓
8. Policy Service notifies project owner
```

## Testing

### Test Event Publishing

Test all policy events:
```bash
npm run test:events publish
```

### Test Event Subscription

Test event consumption (keeps running):
```bash
npm run test:events subscribe
```

### Test Event Bus Connection

Test connection to RabbitMQ:
```bash
npm run test:events connection
```

### Test Specific Events

Test project.created event:
```bash
npm run test:events project-created
```

Test assessment.completed event:
```bash
npm run test:events assessment-completed
```

### Run All Tests

Run all event tests:
```bash
npm run test:events all
```

## Configuration

Event bus configuration is in `src/config/index.ts`:

```typescript
eventBus: {
  host: process.env.RABBITMQ_HOST || 'localhost',
  port: parseInt(process.env.RABBITMQ_PORT || '5672', 10),
  user: process.env.RABBITMQ_USER || 'guest',
  password: process.env.RABBITMQ_PASSWORD || 'guest',
  vhost: process.env.RABBITMQ_VHOST || '/',
  exchange: process.env.RABBITMQ_EXCHANGE || 'verifywise.events',
}
```

## Error Handling

### Retry Logic

- Failed events are retried up to 3 times
- Exponential backoff between retries
- After max retries, events are sent to dead letter queue

### Dead Letter Queue

- Failed events are stored in `policy-service.events.dlq`
- Can be manually inspected and reprocessed
- Helps with debugging and recovery

### Connection Resilience

- Automatic reconnection on connection loss
- Up to 10 reconnection attempts
- 5-second delay between attempts

## Monitoring

### Event Metrics

Monitor these metrics:
- Events published per type
- Events consumed per type
- Event processing time
- Event failures and retries
- Dead letter queue size

### Logging

All events are logged with:
- Event ID
- Event type
- Correlation ID
- Processing time
- Success/failure status

## Best Practices

1. **Always include correlation ID**: Helps trace events across services
2. **Use structured logging**: Makes debugging easier
3. **Handle errors gracefully**: Don't let one failed event break the system
4. **Monitor event queues**: Watch for growing queues or dead letters
5. **Version your events**: Include version in metadata for compatibility
6. **Test event handlers**: Write tests for all event handlers
7. **Document event schemas**: Keep this document up to date

## Troubleshooting

### Events Not Being Published

1. Check RabbitMQ connection:
   ```bash
   npm run test:events connection
   ```

2. Check RabbitMQ is running:
   ```bash
   docker ps | grep rabbitmq
   ```

3. Check event publisher logs:
   ```bash
   docker logs policy-service | grep "Event published"
   ```

### Events Not Being Consumed

1. Check event subscriber connection:
   ```bash
   npm run test:events subscribe
   ```

2. Check queue bindings in RabbitMQ management UI:
   - Navigate to http://localhost:15672
   - Check `policy-service.events` queue
   - Verify bindings to `verifywise.events` exchange

3. Check event handler logs:
   ```bash
   docker logs policy-service | grep "Received event"
   ```

### Dead Letter Queue Growing

1. Check dead letter queue:
   ```bash
   # Access RabbitMQ management UI
   # Navigate to Queues → policy-service.events.dlq
   ```

2. Inspect failed messages:
   - Check error messages
   - Identify common failure patterns
   - Fix event handler bugs

3. Reprocess messages:
   - Move messages back to main queue
   - Or process manually

## Related Documentation

- [Policy Service README](./README.md)
- [Event Bus Deployment Guide](../../kubernetes/microservices/EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)

## Support

For issues or questions:
1. Check logs: `docker logs policy-service`
2. Check RabbitMQ management UI: http://localhost:15672
3. Review event handler code: `src/services/EventHandlerService.ts`
4. Contact the platform team
