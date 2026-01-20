# Event Subscriptions Quick Reference

## Subscribed Events

| Event Type | Description | Default Action |
|------------|-------------|----------------|
| `user.registered` | New user registration | Send welcome email |
| `project.created` | New project created | Notify team members |
| `task.assigned` | Task assigned to user | Notify assignee |
| `risk.escalated` | Risk severity increased | Alert stakeholders |
| `assessment.completed` | Assessment finished | Notify project owner |
| `policy.published` | Policy published | Notify all users |
| `evaluation.completed` | LLM evaluation done | Notify model owner |

## Event Payload Examples

### user.registered
```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "firstName": "John",
  "lastName": "Doe"
}
```

### project.created
```json
{
  "projectId": "uuid",
  "name": "Project Name",
  "ownerId": "uuid",
  "teamMembers": ["uuid1", "uuid2"]
}
```

### task.assigned
```json
{
  "taskId": "uuid",
  "title": "Task Title",
  "assigneeId": "uuid",
  "priority": "high",
  "dueDate": "2024-12-31"
}
```

### risk.escalated
```json
{
  "riskId": "uuid",
  "title": "Risk Title",
  "severity": "critical",
  "stakeholders": ["uuid1", "uuid2"]
}
```

### assessment.completed
```json
{
  "assessmentId": "uuid",
  "projectId": "uuid",
  "framework": "EU AI Act",
  "complianceScore": 85
}
```

### policy.published
```json
{
  "policyId": "uuid",
  "title": "Policy Title",
  "version": "1.0",
  "effectiveDate": "2024-01-01"
}
```

### evaluation.completed
```json
{
  "evaluationId": "uuid",
  "modelId": "uuid",
  "overallScore": 87.5,
  "biasScore": 92
}
```

## Quick Commands

### Start Service
```bash
cd services/notification-service
npm run dev
```

### Test Event Publishing
```bash
# Using test script
npm run test:events

# Or manually via RabbitMQ Management UI
# http://localhost:15672
```

### View Logs
```bash
# Development
npm run dev

# Production
docker logs notification-service
```

### Check Event Subscriptions
```bash
# View RabbitMQ queue bindings
curl -u guest:guest http://localhost:15672/api/queues/%2F/notification-service-queue/bindings
```

## Automation Rule Example

```json
{
  "name": "High Priority Task Alert",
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
        "subject": "High Priority Task: {{eventPayload.title}}",
        "body": "You have been assigned a high priority task."
      }
    }
  ]
}
```

## Variable Interpolation

Access event data in automation rules:

- `{{eventType}}` - Event type
- `{{eventSource}}` - Source service
- `{{eventPayload.field}}` - Payload field
- `{{eventTimestamp}}` - Event timestamp

## Environment Variables

```bash
RABBITMQ_URL=amqp://localhost:5672
RABBITMQ_EXCHANGE=verifywise.events
RABBITMQ_QUEUE=notification-service-queue
```

## Troubleshooting

### Events not received?
1. Check RabbitMQ is running: `docker ps | grep rabbitmq`
2. Verify queue bindings in RabbitMQ UI
3. Check service logs for connection errors

### Rules not triggering?
1. Verify rule status is "ACTIVE"
2. Check event type matches trigger config
3. Test conditions with sample data
4. Review action configuration

## Related Files

- `src/services/EventSubscriptionService.ts` - Main subscription logic
- `src/services/AutomationRulesEngine.ts` - Rule execution engine
- `src/utils/eventBus.ts` - Event bus utilities
- `EVENT_SUBSCRIPTIONS_GUIDE.md` - Detailed documentation
