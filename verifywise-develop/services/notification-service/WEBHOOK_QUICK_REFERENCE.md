# Webhook Management - Quick Reference Guide

## Overview

The Notification Service provides comprehensive webhook management capabilities for integrating VerifyWise with external systems.

## Base URL

```
http://localhost:3002/api/webhooks
```

## Quick Start

### 1. Create a Webhook

```bash
curl -X POST http://localhost:3002/api/webhooks \
  -H "Content-Type: application/json" \
  -d '{
    "organizationId": "your-org-id",
    "name": "My First Webhook",
    "url": "https://your-domain.com/webhook",
    "method": "POST",
    "events": ["project.created", "risk.identified"],
    "secret": "your-secret-key"
  }'
```

### 2. Test the Webhook

```bash
curl -X POST http://localhost:3002/api/webhooks/{webhook-id}/test
```

### 3. View Webhook Statistics

```bash
curl http://localhost:3002/api/webhooks/{webhook-id}/stats
```

## API Endpoints

### List Webhooks

```http
GET /api/webhooks/organization/:organizationId
```

**Query Parameters:**
- `status` (optional): Filter by status (active, inactive, failed)
- `event` (optional): Filter by event type

**Response:**
```json
{
  "success": true,
  "data": [...],
  "count": 5
}
```

### Get Webhook Details

```http
GET /api/webhooks/:id
```

### Create Webhook

```http
POST /api/webhooks
```

**Request Body:**
```json
{
  "organizationId": "uuid",
  "name": "Webhook Name",
  "description": "Optional description",
  "url": "https://example.com/webhook",
  "method": "POST",
  "headers": {
    "Authorization": "Bearer token"
  },
  "events": ["event.type1", "event.type2"],
  "secret": "optional-secret-for-signature",
  "retryConfig": {
    "maxRetries": 3,
    "retryDelay": 1000,
    "backoffMultiplier": 2
  }
}
```

### Update Webhook

```http
PUT /api/webhooks/:id
```

**Request Body:** (all fields optional)
```json
{
  "name": "Updated Name",
  "url": "https://new-url.com/webhook",
  "status": "active",
  "events": ["new.event"]
}
```

### Delete Webhook

```http
DELETE /api/webhooks/:id
```

### Test Webhook

```http
POST /api/webhooks/:id/test
```

Sends a test payload to verify webhook configuration.

### Get Statistics

```http
GET /api/webhooks/:id/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "successCount": 45,
    "failureCount": 2,
    "lastTriggeredAt": "2026-01-15T10:30:00Z",
    "lastSuccessAt": "2026-01-15T10:30:00Z",
    "lastFailureAt": "2026-01-14T15:20:00Z",
    "status": "active"
  }
}
```

### Reset Webhook

```http
POST /api/webhooks/:id/reset
```

Clears failure count and reactivates a failed webhook.

### Manual Trigger

```http
POST /api/webhooks/:id/trigger
```

**Request Body:**
```json
{
  "event": "custom.event",
  "data": {
    "key": "value"
  }
}
```

## Webhook Payload Format

When a webhook is triggered, it receives a payload in this format:

```json
{
  "event": "project.created",
  "timestamp": "2026-01-15T10:30:00Z",
  "data": {
    "projectId": "uuid",
    "projectName": "AI Safety Assessment",
    "createdBy": "user-id"
  },
  "metadata": {
    "organizationId": "org-id"
  }
}
```

## Webhook Signature Verification

If a webhook has a `secret` configured, each request includes an `X-Webhook-Signature` header:

```
X-Webhook-Signature: sha256=<hex_digest>
```

### Verify Signature (Node.js Example)

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return signature === `sha256=${expectedSignature}`;
}

// In your webhook handler
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const isValid = verifyWebhookSignature(req.body, signature, 'your-secret');
  
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  // Process webhook...
  res.json({ received: true });
});
```

## Supported Events

Common event types you can subscribe to:

### User Events
- `user.registered`
- `user.logged_in`
- `user.updated`
- `user.deleted`

### Project Events
- `project.created`
- `project.updated`
- `project.deleted`
- `assessment.created`
- `assessment.completed`
- `task.created`
- `task.assigned`
- `task.completed`

### Risk Events
- `risk.identified`
- `risk.assessed`
- `risk.mitigated`
- `risk.escalated`

### Model Events
- `model.registered`
- `model.updated`
- `model.deployed`
- `model.version_created`

### Policy Events
- `policy.created`
- `policy.approved`
- `policy.published`

### Evaluation Events
- `evaluation.started`
- `evaluation.completed`
- `evaluation.failed`

## Retry Mechanism

### Default Configuration

- **Max Retries**: 3 attempts
- **Initial Delay**: 1000ms (1 second)
- **Backoff Multiplier**: 2x

### Retry Schedule Example

1. Initial attempt: Immediate
2. Retry 1: After 1 second
3. Retry 2: After 2 seconds
4. Retry 3: After 4 seconds

### Custom Retry Configuration

```json
{
  "retryConfig": {
    "maxRetries": 5,
    "retryDelay": 2000,
    "backoffMultiplier": 3
  }
}
```

This creates the schedule: 2s → 6s → 18s → 54s → 162s

## Webhook Status

### Status Values

- **active**: Webhook is operational and will receive events
- **inactive**: Webhook is disabled and won't receive events
- **failed**: Webhook has failed 10+ times and is automatically disabled

### Automatic Disabling

Webhooks are automatically set to `failed` status after 10 consecutive failures. Use the reset endpoint to reactivate.

## Best Practices

### 1. Use HTTPS URLs

Always use HTTPS endpoints for security:
```
✅ https://example.com/webhook
❌ http://example.com/webhook
```

### 2. Implement Signature Verification

Always verify webhook signatures to ensure authenticity:
```javascript
if (!verifySignature(payload, signature, secret)) {
  return res.status(401).send('Invalid signature');
}
```

### 3. Return 2xx Status Codes Quickly

Respond with 200-299 status codes as quickly as possible:
```javascript
app.post('/webhook', async (req, res) => {
  // Acknowledge receipt immediately
  res.status(200).json({ received: true });
  
  // Process asynchronously
  processWebhookAsync(req.body);
});
```

### 4. Handle Idempotency

Webhooks may be delivered multiple times. Use event IDs to prevent duplicate processing:
```javascript
const processedEvents = new Set();

app.post('/webhook', (req, res) => {
  const eventId = req.body.id;
  
  if (processedEvents.has(eventId)) {
    return res.status(200).json({ message: 'Already processed' });
  }
  
  processedEvents.add(eventId);
  // Process event...
});
```

### 5. Monitor Webhook Health

Regularly check webhook statistics:
```bash
curl http://localhost:3002/api/webhooks/{id}/stats
```

### 6. Set Appropriate Retry Configuration

Balance between reliability and resource usage:
- **Critical webhooks**: Higher retry count (5-10)
- **Non-critical webhooks**: Lower retry count (2-3)

## Troubleshooting

### Webhook Not Triggering

1. **Check webhook status**: Ensure status is `active`
2. **Verify event subscription**: Confirm webhook is subscribed to the event
3. **Check organization ID**: Ensure webhook belongs to correct organization

### Webhook Failing

1. **Check endpoint availability**: Verify URL is accessible
2. **Review error logs**: Check notification service logs
3. **Test webhook**: Use test endpoint to diagnose issues
4. **Verify signature**: Ensure signature verification is correct

### High Failure Count

1. **Review webhook stats**: Check failure patterns
2. **Verify endpoint stability**: Ensure target endpoint is reliable
3. **Adjust retry config**: Increase delays if endpoint is slow
4. **Reset webhook**: Clear failure count after fixing issues

## Example Integration

### Complete Webhook Setup

```javascript
// 1. Create webhook
const webhook = await fetch('http://localhost:3002/api/webhooks', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    organizationId: 'org-123',
    name: 'Project Notifications',
    url: 'https://myapp.com/webhooks/projects',
    method: 'POST',
    events: ['project.created', 'project.updated'],
    secret: 'my-secret-key',
    headers: {
      'X-Custom-Header': 'value'
    }
  })
});

const { data } = await webhook.json();
console.log('Webhook created:', data.id);

// 2. Test webhook
const testResult = await fetch(`http://localhost:3002/api/webhooks/${data.id}/test`, {
  method: 'POST'
});

console.log('Test result:', await testResult.json());

// 3. Monitor webhook
setInterval(async () => {
  const stats = await fetch(`http://localhost:3002/api/webhooks/${data.id}/stats`);
  const { data: statsData } = await stats.json();
  
  console.log('Webhook stats:', {
    success: statsData.successCount,
    failures: statsData.failureCount,
    status: statsData.status
  });
}, 60000); // Check every minute
```

## Support

For issues or questions:
1. Check notification service logs
2. Review webhook statistics
3. Test webhook with test endpoint
4. Consult TASK_20.6_IMPLEMENTATION_SUMMARY.md for detailed documentation

## Related Documentation

- [Task 20.6 Implementation Summary](./TASK_20.6_IMPLEMENTATION_SUMMARY.md)
- [Notification Service README](./README.md)
- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
