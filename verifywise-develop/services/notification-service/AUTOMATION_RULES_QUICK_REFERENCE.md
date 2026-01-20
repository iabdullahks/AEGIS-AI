# Automation Rules Quick Reference

## Quick Start

### 1. Create a Simple Rule

```bash
curl -X POST http://localhost:3002/api/automation-rules \
  -H "Content-Type: application/json" \
  -d '{
    "organizationId": "your-org-id",
    "name": "Welcome Email",
    "triggerType": "event",
    "triggerConfig": {
      "eventType": "user.registered"
    },
    "conditions": [],
    "actions": [{
      "type": "send_email",
      "config": {
        "to": "{{eventPayload.email}}",
        "subject": "Welcome!",
        "body": "<h1>Welcome {{eventPayload.firstName}}!</h1>"
      }
    }],
    "status": "active",
    "priority": 10,
    "createdBy": "your-user-id"
  }'
```

### 2. Test a Rule

```bash
curl -X POST http://localhost:3002/api/automation-rules/test \
  -H "Content-Type: application/json" \
  -d '{
    "rule": {
      "name": "Test",
      "triggerType": "event",
      "triggerConfig": {"eventType": "test"},
      "conditions": [],
      "actions": [{"type": "send_email", "config": {...}}]
    },
    "context": {
      "event": {
        "type": "test",
        "payload": {"email": "test@example.com"},
        "source": "test",
        "timestamp": "2024-01-15T10:00:00Z"
      }
    }
  }'
```

## Trigger Types

| Type | Config | Example |
|------|--------|---------|
| `event` | `eventType`, `eventSource` | `{"eventType": "user.registered"}` |
| `webhook` | `webhookId` | `{"webhookId": "123e4567..."}` |
| `schedule` | `cron` or `interval` | `{"cron": "0 9 * * 1"}` |

## Condition Operators

| Operator | Use Case | Example |
|----------|----------|---------|
| `equals` | Exact match | `{"field": "status", "operator": "equals", "value": "active"}` |
| `not_equals` | Not equal | `{"field": "status", "operator": "not_equals", "value": "deleted"}` |
| `contains` | String/array contains | `{"field": "tags", "operator": "contains", "value": "urgent"}` |
| `greater_than` | Numeric > | `{"field": "score", "operator": "greater_than", "value": 0.8}` |
| `less_than` | Numeric < | `{"field": "score", "operator": "less_than", "value": 0.5}` |
| `in` | Value in array | `{"field": "severity", "operator": "in", "value": ["high", "critical"]}` |
| `exists` | Field exists | `{"field": "email", "operator": "exists", "value": null}` |

## Action Types

| Type | Required Config | Example |
|------|----------------|---------|
| `send_email` | `to`, `subject`, `body` | `{"to": "user@example.com", "subject": "Alert", "body": "..."}` |
| `send_slack` | `channel` or `userId`, `message` | `{"channel": "#alerts", "message": "Alert!"}` |
| `trigger_webhook` | `webhookId` or `url` | `{"url": "https://api.example.com", "method": "POST"}` |
| `create_notification` | `recipientId`, `message` | `{"recipientId": "123", "message": "Alert"}` |

## Variable Interpolation

Use `{{path}}` to insert dynamic values:

```typescript
// Event context
"{{eventType}}"                    // Event type
"{{eventPayload.user.email}}"      // Nested field
"{{eventTimestamp}}"               // Event timestamp

// Webhook context
"{{webhookPayload.data}}"          // Webhook data
"{{webhookHeaders.X-Custom}}"      // Webhook header

// Schedule context
"{{executionTime}}"                // Execution time

// Metadata
"{{metadata.organizationId}}"      // Organization ID
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/automation-rules` | Create rule |
| `GET` | `/api/automation-rules/organization/:orgId` | List rules |
| `GET` | `/api/automation-rules/:id` | Get rule |
| `PUT` | `/api/automation-rules/:id` | Update rule |
| `DELETE` | `/api/automation-rules/:id` | Delete rule |
| `POST` | `/api/automation-rules/:id/pause` | Pause rule |
| `POST` | `/api/automation-rules/:id/resume` | Resume rule |
| `POST` | `/api/automation-rules/test` | Test rule |
| `POST` | `/api/automation-rules/validate` | Validate rule |
| `GET` | `/api/automation-rules/:id/stats` | Get stats |

## Common Patterns

### 1. Send Email on Event

```json
{
  "triggerType": "event",
  "triggerConfig": {"eventType": "user.registered"},
  "conditions": [],
  "actions": [{
    "type": "send_email",
    "config": {
      "to": "{{eventPayload.email}}",
      "subject": "Welcome!",
      "body": "<h1>Welcome {{eventPayload.firstName}}!</h1>"
    }
  }]
}
```

### 2. Conditional Slack Alert

```json
{
  "triggerType": "event",
  "triggerConfig": {"eventType": "risk.identified"},
  "conditions": [{
    "field": "eventPayload.severity",
    "operator": "in",
    "value": ["high", "critical"]
  }],
  "actions": [{
    "type": "send_slack",
    "config": {
      "channel": "#alerts",
      "message": "🚨 High Priority Risk: {{eventPayload.title}}"
    }
  }]
}
```

### 3. Multi-Action Rule

```json
{
  "triggerType": "event",
  "triggerConfig": {"eventType": "project.created"},
  "conditions": [],
  "actions": [
    {
      "type": "send_email",
      "config": {
        "to": "{{eventPayload.ownerEmail}}",
        "subject": "Project Created",
        "body": "..."
      }
    },
    {
      "type": "send_slack",
      "config": {
        "channel": "#projects",
        "message": "New project: {{eventPayload.name}}"
      }
    }
  ]
}
```

### 4. Complex Conditions (OR Logic)

```json
{
  "conditions": [
    {
      "field": "eventPayload.accuracy",
      "operator": "less_than",
      "value": 0.7,
      "logicalOperator": "OR"
    },
    {
      "field": "eventPayload.biasScore",
      "operator": "greater_than",
      "value": 0.5
    }
  ]
}
```

### 5. Webhook Trigger

```json
{
  "triggerType": "webhook",
  "triggerConfig": {"webhookId": "123e4567..."},
  "conditions": [{
    "field": "webhookPayload.status",
    "operator": "equals",
    "value": "completed"
  }],
  "actions": [...]
}
```

## Rule Statuses

| Status | Description |
|--------|-------------|
| `active` | Rule is enabled and will execute |
| `paused` | Rule is temporarily disabled |
| `inactive` | Rule is permanently disabled |

## Priority Levels

| Range | Use Case |
|-------|----------|
| 20-30 | Critical alerts |
| 10-19 | Standard notifications |
| 1-9 | Low priority |

## Testing Workflow

```bash
# 1. Validate structure
POST /api/automation-rules/validate

# 2. Test with sample data
POST /api/automation-rules/test

# 3. Create in paused state
POST /api/automation-rules (status: "paused")

# 4. Activate
POST /api/automation-rules/:id/resume

# 5. Monitor
GET /api/automation-rules/:id/stats
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Rule not executing | Check status is `active`, verify trigger config |
| Actions failing | Check execution stats, verify action config |
| Variables not working | Verify field path, check context structure |
| Conditions not matching | Test with `/test` endpoint, review condition logic |

## Event Types Reference

### Auth Service
- `user.registered`, `user.logged_in`, `user.updated`, `user.deleted`
- `role.assigned`, `role.revoked`

### Project Service
- `project.created`, `project.updated`, `project.deleted`
- `assessment.created`, `assessment.completed`
- `task.created`, `task.assigned`, `task.completed`

### Risk Service
- `risk.identified`, `risk.assessed`, `risk.mitigated`, `risk.escalated`
- `vendor.added`, `vendor.risk_identified`

### Model Service
- `model.registered`, `model.updated`, `model.deployed`, `model.retired`
- `model.version_created`, `model.risk_identified`

### Policy Service
- `policy.created`, `policy.updated`, `policy.approved`, `policy.published`
- `policy.archived`, `policy.acknowledged`

### Evaluation Service
- `evaluation.started`, `evaluation.completed`, `evaluation.failed`
- `benchmark.completed`

## Examples Location

See `examples/automation-rules-example.ts` for complete examples.

## Documentation

Full documentation: `AUTOMATION_RULES_GUIDE.md`
