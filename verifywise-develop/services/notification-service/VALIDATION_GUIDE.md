# Notification Service Validation Guide

This guide provides instructions for validating the Notification Service as part of Task 25 checkpoint.

## Overview

The validation process tests all key functionalities of the Notification Service:

1. **Email Notifications** - Verify email sending capabilities
2. **Slack Notifications** - Test Slack integration
3. **Webhook Triggering** - Validate webhook management and triggering
4. **Automation Rules** - Test automation rules engine
5. **Event Consumption** - Verify event bus integration
6. **Service Health** - Monitor service health and metrics

## Prerequisites

Before running the validation, ensure the following are set up:

### 1. Service Dependencies

- **PostgreSQL** - Database must be running and accessible
- **Redis** - Required for BullMQ queue management
- **RabbitMQ** - Event bus for inter-service communication
- **Consul** (optional) - Service registry for production deployments

### 2. Environment Configuration

Create or update `.env` file in the notification-service directory:

```bash
# Database
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=notification_db
DATABASE_USER=postgres
DATABASE_PASSWORD=your_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# RabbitMQ
RABBITMQ_URL=amqp://localhost:5672

# Email Provider (choose one)
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Slack (optional)
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_SIGNING_SECRET=your-signing-secret

# Service Configuration
PORT=3003
NODE_ENV=development
```

### 3. Start the Service

```bash
cd services/notification-service
npm install
npm run dev
```

The service should start on port 3003 (or the port specified in your `.env` file).

## Running the Validation

### Automated Validation Script

The easiest way to validate the service is using the automated validation script:

#### Linux/Mac:

```bash
cd services/notification-service
chmod +x scripts/validate-notification-service.sh
./scripts/validate-notification-service.sh
```

#### Windows:

```cmd
cd services\notification-service
scripts\validate-notification-service.bat
```

### Custom Environment Variables

You can override default settings:

```bash
# Linux/Mac
export NOTIFICATION_SERVICE_URL=http://localhost:3003
export RABBITMQ_URL=amqp://localhost:5672
export TEST_EMAIL=your-test-email@example.com
export TEST_SLACK_CHANNEL=#your-test-channel
./scripts/validate-notification-service.sh

# Windows
set NOTIFICATION_SERVICE_URL=http://localhost:3003
set RABBITMQ_URL=amqp://localhost:5672
set TEST_EMAIL=your-test-email@example.com
set TEST_SLACK_CHANNEL=#your-test-channel
scripts\validate-notification-service.bat
```

## Manual Validation

If you prefer to test manually, follow these steps:

### 1. Test Service Health

```bash
curl http://localhost:3003/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:00:00.000Z"
}
```

### 2. Test Email Notification

```bash
curl -X POST http://localhost:3003/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-123",
    "type": "email",
    "channel": "email",
    "subject": "Test Email",
    "content": "This is a test email",
    "metadata": {
      "to": "test@example.com"
    }
  }'
```

Expected response:
```json
{
  "id": "notification-id",
  "status": "pending",
  "createdAt": "2024-01-15T10:00:00.000Z"
}
```

### 3. Test Slack Notification

```bash
curl -X POST http://localhost:3003/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user-123",
    "type": "slack",
    "channel": "slack",
    "subject": "Test Slack Message",
    "content": "This is a test Slack message",
    "metadata": {
      "channel": "#test-notifications"
    }
  }'
```

### 4. Test Webhook Management

#### Create Webhook:
```bash
curl -X POST http://localhost:3003/api/webhooks \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Webhook",
    "url": "https://webhook.site/your-unique-url",
    "events": ["user.registered", "project.created"],
    "enabled": true
  }'
```

#### List Webhooks:
```bash
curl http://localhost:3003/api/webhooks
```

#### Get Webhook:
```bash
curl http://localhost:3003/api/webhooks/{webhook-id}
```

#### Update Webhook:
```bash
curl -X PUT http://localhost:3003/api/webhooks/{webhook-id} \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Webhook",
    "enabled": false
  }'
```

#### Delete Webhook:
```bash
curl -X DELETE http://localhost:3003/api/webhooks/{webhook-id}
```

### 5. Test Automation Rules

#### Create Automation Rule:
```bash
curl -X POST http://localhost:3003/api/automation-rules \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Welcome Email Rule",
    "trigger": {
      "event": "user.registered"
    },
    "conditions": [
      {
        "field": "user.email",
        "operator": "contains",
        "value": "@example.com"
      }
    ],
    "actions": [
      {
        "type": "send_email",
        "config": {
          "template": "welcome_email",
          "to": "{{user.email}}"
        }
      }
    ],
    "enabled": true
  }'
```

#### List Automation Rules:
```bash
curl http://localhost:3003/api/automation-rules
```

#### Get Automation Rule:
```bash
curl http://localhost:3003/api/automation-rules/{rule-id}
```

#### Update Automation Rule:
```bash
curl -X PUT http://localhost:3003/api/automation-rules/{rule-id} \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Rule",
    "enabled": false
  }'
```

#### Delete Automation Rule:
```bash
curl -X DELETE http://localhost:3003/api/automation-rules/{rule-id}
```

### 6. Test Event Consumption

Publish a test event to RabbitMQ:

```bash
cd services/notification-service
npx ts-node scripts/publish-test-event.ts
```

Check the service logs to verify the event was consumed and processed.

### 7. Monitor Service Health

#### Check Metrics (if configured):
```bash
curl http://localhost:9090/metrics
```

#### Check Logs:
```bash
# View service logs
tail -f logs/notification-service.log

# Or if running with npm
# Logs will appear in the console
```

## Validation Checklist

Use this checklist to ensure all functionalities are validated:

- [ ] **Service Health**
  - [ ] Health endpoint returns 200 OK
  - [ ] Readiness endpoint returns 200 OK
  - [ ] Service is registered with Consul (if configured)

- [ ] **Email Notifications**
  - [ ] Email notification can be created
  - [ ] Email is sent successfully (check inbox)
  - [ ] Email delivery status is tracked
  - [ ] Failed emails are retried

- [ ] **Slack Notifications**
  - [ ] Slack notification can be created
  - [ ] Message is posted to Slack channel (if configured)
  - [ ] Slack delivery status is tracked

- [ ] **Webhook Management**
  - [ ] Webhooks can be created
  - [ ] Webhooks can be listed
  - [ ] Webhooks can be retrieved by ID
  - [ ] Webhooks can be updated
  - [ ] Webhooks can be deleted
  - [ ] Webhooks are triggered on events

- [ ] **Automation Rules**
  - [ ] Automation rules can be created
  - [ ] Automation rules can be listed
  - [ ] Automation rules can be retrieved by ID
  - [ ] Automation rules can be updated
  - [ ] Automation rules can be deleted
  - [ ] Rules are evaluated on events
  - [ ] Actions are executed when conditions match

- [ ] **Event Consumption**
  - [ ] Service subscribes to event bus
  - [ ] Events are consumed from queues
  - [ ] Event handlers process events correctly
  - [ ] Failed events are retried
  - [ ] Dead letter queue handles failed events

- [ ] **Integration Management**
  - [ ] Integrations can be listed
  - [ ] Integration status is tracked
  - [ ] Multiple email providers work (SMTP, SES, Resend)

- [ ] **Service Monitoring**
  - [ ] Metrics are exposed (if configured)
  - [ ] Logs are structured and informative
  - [ ] Distributed tracing works (if configured)
  - [ ] Health checks report accurate status

## Expected Results

After running the validation, you should see:

1. **All tests passing** - The validation script should report all tests as passed
2. **Email received** - Check the test email inbox for the test email
3. **Slack message posted** - Check the Slack channel for the test message (if configured)
4. **Webhooks working** - Webhook.site should show the triggered webhook (if used)
5. **Events processed** - Service logs should show events being consumed and processed
6. **No errors in logs** - Service logs should not contain critical errors

## Troubleshooting

### Service Won't Start

**Problem**: Service fails to start

**Solutions**:
- Check database connection settings
- Verify PostgreSQL is running
- Verify Redis is running
- Check for port conflicts (port 3003)
- Review error logs

### Email Not Sending

**Problem**: Email notifications are created but not sent

**Solutions**:
- Verify email provider credentials
- Check SMTP settings (host, port, authentication)
- Review email provider rate limits
- Check service logs for email errors
- Test email provider credentials separately

### Slack Not Working

**Problem**: Slack notifications fail

**Solutions**:
- Verify Slack bot token is valid
- Check bot has permission to post to channel
- Verify channel name is correct (include #)
- Review Slack API rate limits
- Check service logs for Slack errors

### Events Not Being Consumed

**Problem**: Service doesn't receive events from RabbitMQ

**Solutions**:
- Verify RabbitMQ is running
- Check RabbitMQ connection settings
- Verify exchanges and queues are created
- Check queue bindings
- Review RabbitMQ management UI
- Check service logs for connection errors

### Webhooks Not Triggering

**Problem**: Webhooks are created but not triggered

**Solutions**:
- Verify webhook URL is accessible
- Check webhook is enabled
- Verify events match webhook configuration
- Review webhook retry logic
- Check service logs for webhook errors

### Database Connection Issues

**Problem**: Service can't connect to database

**Solutions**:
- Verify PostgreSQL is running
- Check database credentials
- Verify database exists
- Run migrations: `npm run migrate`
- Check firewall settings

## Next Steps

After successful validation:

1. **Mark Task 25 as complete** in the tasks.md file
2. **Document any issues** encountered during validation
3. **Update configuration** based on validation results
4. **Proceed to Phase 4** - Extract Evaluation Service
5. **Monitor production deployment** when ready

## Additional Resources

- [Notification Service README](./README.md)
- [Event Subscriptions Guide](./EVENT_SUBSCRIPTIONS_GUIDE.md)
- [Automation Rules Guide](./AUTOMATION_RULES_GUIDE.md)
- [Webhook Quick Reference](./WEBHOOK_QUICK_REFERENCE.md)
- [Deployment Guide](./DEPLOYMENT_GUIDE.md)

## Support

If you encounter issues during validation:

1. Check the troubleshooting section above
2. Review service logs for detailed error messages
3. Consult the documentation links above
4. Ask questions in the team chat or issue tracker
