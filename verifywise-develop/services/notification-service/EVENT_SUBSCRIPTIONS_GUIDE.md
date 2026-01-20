# Event Subscriptions Guide

## Overview

The Notification Service subscribes to events from other microservices in the VerifyWise platform to trigger notifications, automation rules, and other actions. This guide explains how event subscriptions work and how to manage them.

## Architecture

### Event Flow

```
Other Services → Event Bus (RabbitMQ) → Notification Service → Automation Rules → Actions
                                                              ↓
                                                    Default Notifications
```

### Components

1. **Event Bus**: RabbitMQ message broker that handles event distribution
2. **EventSubscriptionService**: Manages all event subscriptions and routing
3. **AutomationRulesEngine**: Evaluates conditions and executes actions
4. **Action Handlers**: Email, Slack, Webhook, and Notification services

## Subscribed Events

The Notification Service subscribes to the following events:

### 1. User Events

#### `user.registered`
Triggered when a new user registers in the system.

**Payload:**
```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "organizationId": "uuid"
}
```

**Default Actions:**
- Send welcome email to new user
- Notify organization admins

---

### 2. Project Events

#### `project.created`
Triggered when a new project is created.

**Payload:**
```json
{
  "projectId": "uuid",
  "name": "Project Name",
  "ownerId": "uuid",
  "teamMembers": ["uuid1", "uuid2"],
  "organizationId": "uuid"
}
```

**Default Actions:**
- Notify team members about project creation
- Send project setup guide to owner

---

### 3. Task Events

#### `task.assigned`
Triggered when a task is assigned to a user.

**Payload:**
```json
{
  "taskId": "uuid",
  "title": "Task Title",
  "assigneeId": "uuid",
  "assignedBy": "uuid",
  "projectId": "uuid",
  "dueDate": "2024-12-31T23:59:59Z",
  "priority": "high"
}
```

**Default Actions:**
- Notify assignee about new task
- Send task details and due date

---

### 4. Risk Events

#### `risk.escalated`
Triggered when a risk is escalated to a higher severity level.

**Payload:**
```json
{
  "riskId": "uuid",
  "title": "Risk Title",
  "severity": "critical",
  "previousSeverity": "high",
  "projectId": "uuid",
  "stakeholders": ["uuid1", "uuid2"]
}
```

**Default Actions:**
- Alert stakeholders immediately
- Send risk mitigation recommendations
- Escalate to management if critical

---

### 5. Assessment Events

#### `assessment.completed`
Triggered when a compliance assessment is completed.

**Payload:**
```json
{
  "assessmentId": "uuid",
  "projectId": "uuid",
  "framework": "EU AI Act",
  "completionPercentage": 100,
  "complianceScore": 85,
  "completedBy": "uuid"
}
```

**Default Actions:**
- Notify project owner
- Send assessment report
- Notify compliance team

---

### 6. Policy Events

#### `policy.published`
Triggered when a policy is published and needs to be distributed.

**Payload:**
```json
{
  "policyId": "uuid",
  "title": "Policy Title",
  "version": "1.0",
  "effectiveDate": "2024-01-01",
  "category": "AI Governance",
  "organizationId": "uuid"
}
```

**Default Actions:**
- Notify all users in organization
- Send policy document
- Track acknowledgments

---

### 7. Evaluation Events

#### `evaluation.completed`
Triggered when an LLM evaluation is completed.

**Payload:**
```json
{
  "evaluationId": "uuid",
  "modelId": "uuid",
  "overallScore": 87.5,
  "biasScore": 92,
  "fairnessScore": 85,
  "completedBy": "uuid"
}
```

**Default Actions:**
- Notify model owner
- Send evaluation report
- Alert if scores below threshold

---

## Event Handler Implementation

### Basic Event Handler

```typescript
import { subscribeToEvent } from '../utils/eventBus';
import { logger } from '../utils/logger';

// Subscribe to an event
await subscribeToEvent('event.type', async (event) => {
  logger.info(`Received event: ${event.type}`, {
    eventId: event.id,
    source: event.source,
  });

  // Process event
  const { payload } = event;
  
  // Trigger actions
  await handleEventActions(payload);
});
```

### Event Handler with Automation Rules

```typescript
import { automationRulesEngine, AutomationContext } from './AutomationRulesEngine';
import { AutomationRuleRepository } from '../repositories/AutomationRuleRepository';

const automationRuleRepository = new AutomationRuleRepository();

async function handleEvent(eventType: string, event: any): Promise<void> {
  // Build automation context
  const context: AutomationContext = {
    event: {
      type: event.type,
      payload: event.payload,
      source: event.source,
      timestamp: new Date(event.timestamp),
    },
  };

  // Find matching automation rules
  const rules = await automationRuleRepository.findByTriggerType('EVENT');
  const matchingRules = rules.filter((rule) =>
    automationRulesEngine.shouldTriggerRule(rule, context)
  );

  // Execute each matching rule
  for (const rule of matchingRules) {
    const result = await automationRulesEngine.executeRule(rule, context);
    
    if (result.success) {
      logger.info(`Executed rule: ${rule.name}`, {
        actionsExecuted: result.actionsExecuted,
      });
    }
  }
}
```

## Automation Rules

### Creating Event-Based Automation Rules

Automation rules can be created to automatically respond to events:

```json
{
  "name": "Notify on High Priority Task Assignment",
  "triggerType": "EVENT",
  "triggerConfig": {
    "eventType": "task.assigned"
  },
  "conditions": [
    {
      "field": "eventPayload.priority",
      "operator": "EQUALS",
      "value": "high"
    }
  ],
  "actions": [
    {
      "type": "SEND_EMAIL",
      "config": {
        "to": "{{eventPayload.assigneeEmail}}",
        "subject": "High Priority Task Assigned: {{eventPayload.title}}",
        "body": "You have been assigned a high priority task..."
      }
    },
    {
      "type": "SEND_SLACK",
      "config": {
        "channel": "#tasks",
        "message": "🔴 High priority task assigned to {{eventPayload.assigneeName}}"
      }
    }
  ]
}
```

### Variable Interpolation

Event data can be accessed in automation rules using the `{{variable}}` syntax:

- `{{eventType}}` - The event type
- `{{eventSource}}` - The service that published the event
- `{{eventPayload.field}}` - Any field from the event payload
- `{{eventTimestamp}}` - When the event occurred

## Configuration

### Environment Variables

```bash
# RabbitMQ Configuration
RABBITMQ_URL=amqp://localhost:5672
RABBITMQ_EXCHANGE=verifywise.events
RABBITMQ_QUEUE=notification-service-queue

# Service Configuration
SERVICE_NAME=notification-service
NODE_ENV=development
```

### Event Bus Configuration

The event bus is configured in `src/config/index.ts`:

```typescript
rabbitmq: {
  url: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
  exchange: process.env.RABBITMQ_EXCHANGE || 'verifywise.events',
  queue: process.env.RABBITMQ_QUEUE || 'notification-service-queue',
}
```

## Testing Event Subscriptions

### Manual Testing

1. **Start RabbitMQ:**
   ```bash
   docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
   ```

2. **Start Notification Service:**
   ```bash
   cd services/notification-service
   npm run dev
   ```

3. **Publish Test Event:**
   ```bash
   # Using RabbitMQ Management UI (http://localhost:15672)
   # Or using a test script
   node scripts/publish-test-event.js
   ```

### Test Event Publisher

Create a test script to publish events:

```typescript
// scripts/publish-test-event.ts
import amqp from 'amqplib';

async function publishTestEvent() {
  const connection = await amqp.connect('amqp://localhost:5672');
  const channel = await connection.createChannel();

  const exchange = 'verifywise.events';
  await channel.assertExchange(exchange, 'topic', { durable: true });

  const event = {
    id: Date.now().toString(),
    type: 'task.assigned',
    source: 'test-script',
    timestamp: new Date().toISOString(),
    payload: {
      taskId: 'test-task-123',
      title: 'Test Task',
      assigneeId: 'user-123',
      assigneeEmail: 'user@example.com',
      assigneeName: 'John Doe',
      priority: 'high',
    },
  };

  channel.publish(
    exchange,
    'task.assigned',
    Buffer.from(JSON.stringify(event)),
    { persistent: true }
  );

  console.log('Test event published:', event);

  await channel.close();
  await connection.close();
}

publishTestEvent();
```

## Monitoring

### Event Processing Logs

The service logs all event processing:

```
[INFO] Subscribed to user.registered event
[INFO] Subscribed to project.created event
[INFO] Subscribed to task.assigned event
[INFO] Processing event: task.assigned (eventId: 123, source: project-service)
[INFO] Found 2 matching automation rules for event task.assigned
[INFO] Successfully executed automation rule: Notify on High Priority Task
```

### Metrics

Monitor these metrics:

- **Events Received**: Total number of events processed
- **Events Processed**: Successfully handled events
- **Events Failed**: Events that failed processing
- **Automation Rules Triggered**: Number of rules executed
- **Actions Executed**: Total actions performed
- **Processing Time**: Average time to process events

## Troubleshooting

### Events Not Being Received

1. **Check RabbitMQ Connection:**
   ```bash
   # Check if RabbitMQ is running
   docker ps | grep rabbitmq
   
   # Check service logs
   docker logs notification-service
   ```

2. **Verify Queue Binding:**
   - Open RabbitMQ Management UI (http://localhost:15672)
   - Check if queue is bound to exchange
   - Verify routing keys match event types

3. **Check Event Bus Configuration:**
   - Verify RABBITMQ_URL is correct
   - Ensure exchange and queue names match

### Automation Rules Not Triggering

1. **Check Rule Status:**
   - Ensure rule status is "ACTIVE"
   - Verify trigger type is "EVENT"
   - Check event type matches

2. **Verify Conditions:**
   - Log event payload to see actual data
   - Check if conditions match event data
   - Test conditions with sample data

3. **Check Action Configuration:**
   - Verify action types are valid
   - Ensure required fields are present
   - Test actions independently

## Best Practices

### 1. Event Handler Design

- **Keep handlers lightweight**: Process events quickly
- **Use async/await**: Handle asynchronous operations properly
- **Log important events**: Track event processing
- **Handle errors gracefully**: Don't crash on bad events

### 2. Automation Rules

- **Use specific conditions**: Avoid overly broad rules
- **Set appropriate priorities**: Control execution order
- **Test rules thoroughly**: Verify conditions and actions
- **Monitor rule execution**: Track success/failure rates

### 3. Performance

- **Batch operations**: Group similar actions together
- **Use queues**: Don't block event processing
- **Cache frequently accessed data**: Reduce database queries
- **Monitor resource usage**: Track memory and CPU

### 4. Security

- **Validate event data**: Don't trust event payloads blindly
- **Sanitize inputs**: Prevent injection attacks
- **Use authentication**: Verify event sources
- **Encrypt sensitive data**: Protect user information

## Next Steps

1. **Implement Default Notifications**: Add built-in notification logic for each event type
2. **Add Event Replay**: Support replaying events for debugging
3. **Implement Dead Letter Queue**: Handle failed events
4. **Add Event Filtering**: Support more complex event routing
5. **Create Event Dashboard**: Visualize event flow and metrics

## Related Documentation

- [Automation Rules Guide](./AUTOMATION_RULES_GUIDE.md)
- [Webhook Guide](./WEBHOOK_QUICK_REFERENCE.md)
- [Email Service Documentation](./docs/email-service.md)
- [Slack Integration Guide](./docs/slack-integration.md)
