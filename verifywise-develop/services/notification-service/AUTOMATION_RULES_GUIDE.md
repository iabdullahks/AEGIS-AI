# Automation Rules Engine Guide

## Overview

The Automation Rules Engine allows you to create powerful automation workflows that respond to events, webhooks, and schedules. Rules consist of triggers, conditions, and actions that execute automatically when conditions are met.

## Table of Contents

- [Architecture](#architecture)
- [Trigger Types](#trigger-types)
- [Condition Operators](#condition-operators)
- [Action Types](#action-types)
- [Rule Structure](#rule-structure)
- [API Endpoints](#api-endpoints)
- [Examples](#examples)
- [Best Practices](#best-practices)

## Architecture

The Automation Rules Engine consists of several components:

1. **AutomationRulesEngine**: Core engine that parses rules, evaluates conditions, and executes actions
2. **AutomationRuleService**: Service layer that integrates the engine with event consumption
3. **AutomationRuleRepository**: Data access layer for managing rules in the database
4. **AutomationRuleController**: REST API controller for rule management

### Flow Diagram

```
Event/Webhook/Schedule
        ↓
AutomationRuleService
        ↓
Find Matching Rules
        ↓
AutomationRulesEngine
        ↓
Evaluate Conditions
        ↓
Execute Actions
        ↓
Update Statistics
```

## Trigger Types

### 1. Event Trigger

Triggers when a specific event is published to the event bus.

```typescript
{
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'user.registered',      // Required: Event type to listen for
    eventSource: 'auth-service'        // Optional: Filter by event source
  }
}
```

**Common Event Types:**
- `user.registered`, `user.logged_in`, `user.updated`, `user.deleted`
- `project.created`, `project.updated`, `project.deleted`
- `assessment.created`, `assessment.completed`
- `risk.identified`, `risk.assessed`, `risk.escalated`
- `model.registered`, `model.deployed`, `model.retired`
- `policy.created`, `policy.published`, `policy.acknowledged`
- `evaluation.started`, `evaluation.completed`, `evaluation.failed`

### 2. Webhook Trigger

Triggers when a specific webhook receives a request.

```typescript
{
  triggerType: TriggerType.WEBHOOK,
  triggerConfig: {
    webhookId: '123e4567-e89b-12d3-a456-426614174010'  // Required: Webhook ID
  }
}
```

### 3. Schedule Trigger

Triggers at scheduled times (future implementation).

```typescript
{
  triggerType: TriggerType.SCHEDULE,
  triggerConfig: {
    cron: '0 9 * * 1',        // Cron expression (every Monday at 9 AM)
    interval: 3600000         // Or interval in milliseconds (1 hour)
  }
}
```

## Condition Operators

Conditions determine whether a rule should execute. Multiple conditions can be combined with AND/OR logic.

### Available Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `equals` | Exact match | `field: "status", operator: "equals", value: "active"` |
| `not_equals` | Not equal to | `field: "status", operator: "not_equals", value: "deleted"` |
| `contains` | String/array contains | `field: "tags", operator: "contains", value: "urgent"` |
| `not_contains` | String/array does not contain | `field: "tags", operator: "not_contains", value: "archived"` |
| `greater_than` | Numeric greater than | `field: "score", operator: "greater_than", value: 0.8` |
| `less_than` | Numeric less than | `field: "score", operator: "less_than", value: 0.5` |
| `in` | Value in array | `field: "severity", operator: "in", value: ["high", "critical"]` |
| `not_in` | Value not in array | `field: "status", operator: "not_in", value: ["draft", "archived"]` |
| `exists` | Field exists | `field: "email", operator: "exists", value: null` |
| `not_exists` | Field does not exist | `field: "deletedAt", operator: "not_exists", value: null` |

### Logical Operators

Combine multiple conditions with `AND` or `OR`:

```typescript
conditions: [
  {
    field: 'eventPayload.accuracy',
    operator: ConditionOperator.LESS_THAN,
    value: 0.7,
    logicalOperator: 'OR'  // This condition OR the next one
  },
  {
    field: 'eventPayload.biasScore',
    operator: ConditionOperator.GREATER_THAN,
    value: 0.5
  }
]
```

### Field Path Notation

Use dot notation to access nested fields:

```typescript
{
  field: 'eventPayload.user.email',      // Access nested object
  operator: 'exists',
  value: null
}
```

## Action Types

Actions are executed when conditions are met. Multiple actions can be defined for a single rule.

### 1. Send Email

```typescript
{
  type: ActionType.SEND_EMAIL,
  config: {
    to: 'user@example.com',              // Required: Recipient email
    subject: 'Welcome!',                  // Required: Email subject
    body: '<h1>Welcome!</h1>',           // Required: HTML body
    from: 'noreply@example.com',         // Optional: Sender email
    template: 'welcome-template'         // Optional: Use template instead of body
  }
}
```

### 2. Send Slack Message

```typescript
{
  type: ActionType.SEND_SLACK,
  config: {
    channel: '#alerts',                   // Required: Channel name or ID
    // OR
    userId: 'U123456',                    // Required: User ID for DM
    message: 'Alert message',             // Required: Message text
    template: 'alert-template'            // Optional: Use template instead of message
  }
}
```

### 3. Trigger Webhook

```typescript
{
  type: ActionType.TRIGGER_WEBHOOK,
  config: {
    webhookId: '123e4567...',            // Option 1: Use existing webhook
    // OR
    url: 'https://api.example.com',      // Option 2: Direct URL
    method: 'POST',                       // Optional: HTTP method (default: POST)
    headers: {                            // Optional: Custom headers
      'X-API-Key': 'key'
    },
    payload: {                            // Optional: Custom payload
      data: 'value'
    }
  }
}
```

### 4. Create Notification

```typescript
{
  type: ActionType.CREATE_NOTIFICATION,
  config: {
    recipientId: '123e4567...',          // Required: User ID
    message: 'Notification message'       // Required: Message text
  }
}
```

## Rule Structure

### Complete Rule Example

```typescript
{
  organizationId: '123e4567-e89b-12d3-a456-426614174000',
  name: 'High Priority Risk Alert',
  description: 'Send alerts when high-priority risks are identified',
  
  // Trigger configuration
  triggerType: TriggerType.EVENT,
  triggerConfig: {
    eventType: 'risk.identified',
    eventSource: 'risk-service'
  },
  
  // Conditions (all must be met unless using OR)
  conditions: [
    {
      field: 'eventPayload.severity',
      operator: ConditionOperator.IN,
      value: ['high', 'critical']
    },
    {
      field: 'eventPayload.projectId',
      operator: ConditionOperator.EXISTS,
      value: null
    }
  ],
  
  // Actions to execute
  actions: [
    {
      type: ActionType.SEND_EMAIL,
      config: {
        to: '{{eventPayload.ownerEmail}}',
        subject: 'High Priority Risk: {{eventPayload.title}}',
        body: '<h2>Risk Alert</h2><p>{{eventPayload.description}}</p>'
      }
    },
    {
      type: ActionType.SEND_SLACK,
      config: {
        channel: '#risk-alerts',
        message: '🚨 High Priority Risk: {{eventPayload.title}}'
      }
    }
  ],
  
  // Rule metadata
  status: AutomationRuleStatus.ACTIVE,
  priority: 20,
  createdBy: '123e4567-e89b-12d3-a456-426614174001'
}
```

## Variable Interpolation

Use `{{variable}}` syntax to insert dynamic values from the context:

### Available Variables

**For Event Triggers:**
- `{{eventType}}` - Event type
- `{{eventSource}}` - Event source
- `{{eventTimestamp}}` - Event timestamp
- `{{eventPayload.field}}` - Any field from event payload

**For Webhook Triggers:**
- `{{webhookPayload.field}}` - Any field from webhook payload
- `{{webhookHeaders.header}}` - Any header from webhook request

**For Schedule Triggers:**
- `{{executionTime}}` - Scheduled execution time

**Metadata:**
- `{{metadata.organizationId}}` - Organization ID
- `{{metadata.field}}` - Any custom metadata field

### Example with Variables

```typescript
{
  type: ActionType.SEND_EMAIL,
  config: {
    to: '{{eventPayload.user.email}}',
    subject: 'Welcome {{eventPayload.user.firstName}}!',
    body: `
      <h1>Hello {{eventPayload.user.firstName}} {{eventPayload.user.lastName}}</h1>
      <p>You registered at {{eventTimestamp}}</p>
      <p>Your user ID is: {{eventPayload.user.id}}</p>
    `
  }
}
```

## API Endpoints

### Create Rule

```http
POST /api/automation-rules
Content-Type: application/json

{
  "organizationId": "...",
  "name": "Rule Name",
  "triggerType": "event",
  "triggerConfig": { ... },
  "conditions": [ ... ],
  "actions": [ ... ],
  "status": "active",
  "priority": 10,
  "createdBy": "..."
}
```

### Get All Rules

```http
GET /api/automation-rules/organization/:organizationId?status=active&triggerType=event&limit=10&offset=0
```

### Get Rule by ID

```http
GET /api/automation-rules/:id
```

### Update Rule

```http
PUT /api/automation-rules/:id
Content-Type: application/json

{
  "name": "Updated Name",
  "status": "paused"
}
```

### Delete Rule

```http
DELETE /api/automation-rules/:id
```

### Pause Rule

```http
POST /api/automation-rules/:id/pause
```

### Resume Rule

```http
POST /api/automation-rules/:id/resume
```

### Test Rule

Test a rule without saving it:

```http
POST /api/automation-rules/test
Content-Type: application/json

{
  "rule": { ... },
  "context": {
    "event": {
      "type": "test.event",
      "payload": { ... },
      "source": "test",
      "timestamp": "2024-01-15T10:00:00Z"
    }
  }
}
```

### Validate Rule

Validate a rule without executing it:

```http
POST /api/automation-rules/validate
Content-Type: application/json

{
  "name": "Rule Name",
  "triggerType": "event",
  "triggerConfig": { ... },
  "conditions": [ ... ],
  "actions": [ ... ]
}
```

### Get Execution Statistics

```http
GET /api/automation-rules/:id/stats
```

Response:
```json
{
  "success": true,
  "data": {
    "executionCount": 42,
    "lastExecutedAt": "2024-01-15T10:30:00Z",
    "lastSuccessAt": "2024-01-15T10:30:00Z",
    "lastFailureAt": null,
    "errorMessage": null
  }
}
```

## Examples

See `examples/automation-rules-example.ts` for comprehensive examples including:

1. Send welcome email on user registration
2. Slack notification for high-priority risks
3. Webhook trigger on assessment completion
4. Multi-action rules (email + Slack)
5. Complex conditions with AND/OR logic
6. Webhook trigger rules
7. Scheduled rules

## Best Practices

### 1. Rule Naming

Use descriptive names that clearly indicate what the rule does:

✅ Good: "Send Welcome Email on User Registration"
❌ Bad: "Rule 1"

### 2. Rule Priority

Set appropriate priorities for rules that may conflict:
- Critical alerts: 20-30
- Standard notifications: 10-19
- Low priority: 1-9

### 3. Condition Design

- Keep conditions simple and focused
- Use `exists` checks before accessing nested fields
- Combine related conditions with appropriate logical operators

### 4. Action Configuration

- Always use variable interpolation for dynamic values
- Test actions with the `/test` endpoint before deploying
- Handle missing fields gracefully in templates

### 5. Error Handling

- Monitor execution statistics regularly
- Set up alerts for rules with high failure rates
- Use the `errorMessage` field to diagnose issues

### 6. Performance

- Avoid creating too many rules for the same event type
- Use specific event sources when possible
- Consider rule priority to control execution order

### 7. Testing

Always test rules before activating:

```bash
# 1. Validate the rule structure
POST /api/automation-rules/validate

# 2. Test with sample data
POST /api/automation-rules/test

# 3. Create in paused state
POST /api/automation-rules (with status: "paused")

# 4. Activate when ready
POST /api/automation-rules/:id/resume
```

### 8. Monitoring

Monitor rule execution:

```bash
# Check execution statistics
GET /api/automation-rules/:id/stats

# Review error messages
GET /api/automation-rules/:id
# Check the errorMessage field
```

### 9. Maintenance

- Regularly review and update rules
- Remove unused rules
- Update rules when event schemas change
- Document complex rules with detailed descriptions

## Troubleshooting

### Rule Not Executing

1. Check rule status (must be `active`)
2. Verify trigger configuration matches event
3. Test conditions with sample data
4. Check execution statistics for errors

### Actions Failing

1. Review error message in execution stats
2. Verify action configuration (email addresses, Slack channels, etc.)
3. Check service integrations (email provider, Slack workspace)
4. Test action independently

### Variable Interpolation Not Working

1. Verify field path is correct (use dot notation)
2. Check that field exists in context
3. Test with `/test` endpoint to see actual values
4. Review context structure in logs

## Support

For issues or questions:
1. Check execution statistics: `GET /api/automation-rules/:id/stats`
2. Review service logs for detailed error messages
3. Test rules with the `/test` endpoint
4. Validate rules with the `/validate` endpoint
