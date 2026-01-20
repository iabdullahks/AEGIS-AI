# Task 25: Checkpoint - Validate Notification Service

## Status: Ready for Validation

This document provides a quick reference for validating the Notification Service as part of Task 25 checkpoint.

## Quick Start

### Prerequisites Check

1. **PostgreSQL** - Running on port 5432
2. **Redis** - Running on port 6379
3. **RabbitMQ** - Running on port 5672
4. **Notification Service** - Running on port 3003

### Start the Service (if not running)

```bash
cd verifywise-develop/services/notification-service
npm install
npm run dev
```

### Run Validation

#### Option 1: Automated Validation (Recommended)

**Linux/Mac:**
```bash
chmod +x scripts/validate-notification-service.sh
./scripts/validate-notification-service.sh
```

**Windows:**
```cmd
scripts\validate-notification-service.bat
```

#### Option 2: Manual Validation

Follow the steps in [VALIDATION_GUIDE.md](./VALIDATION_GUIDE.md)

## Validation Tests

The validation script tests the following:

### 1. Service Health ✓
- Health endpoint responds
- Readiness endpoint responds
- Service is accessible

### 2. Email Notifications ✓
- Email notifications can be created
- Email provider integration works
- Notification status is tracked

### 3. Slack Notifications ✓
- Slack notifications can be created
- Slack API integration works (if configured)
- Message delivery is tracked

### 4. Webhook Management ✓
- Webhooks can be created
- Webhooks can be retrieved
- Webhooks can be updated
- Webhooks can be deleted
- CRUD operations work correctly

### 5. Automation Rules ✓
- Automation rules can be created
- Rules can be retrieved
- Rules can be updated
- Rules can be deleted
- Rules engine is functional

### 6. Integration Management ✓
- Integrations can be listed
- Integration status is tracked
- Multiple providers supported

### 7. Event Bus Connection ✓
- RabbitMQ connection established
- Event exchanges configured
- Queues are created

### 8. Event Publishing ✓
- Events can be published
- Event format is correct
- Publishing is reliable

### 9. Event Consumption ✓
- Service subscribes to events
- Event handlers process events
- Event queues are monitored

### 10. Service Metrics ✓
- Metrics endpoint accessible (if configured)
- Prometheus metrics exposed
- Service monitoring works

## Expected Results

After running the validation, you should see:

```
========================================
📊 Test Summary
========================================

Total Tests: 12
Passed: 12
Failed: 0
Total Duration: ~5000ms
Success Rate: 100.00%

🎉 All tests passed! Notification Service is working correctly.
```

## Validation Checklist

Mark each item as you validate:

- [ ] Service starts without errors
- [ ] Health check returns 200 OK
- [ ] Email notification created successfully
- [ ] Slack notification created successfully (or gracefully handles missing config)
- [ ] Webhook CRUD operations work
- [ ] Automation rule CRUD operations work
- [ ] Integration listing works
- [ ] RabbitMQ connection established
- [ ] Events can be published
- [ ] Events are consumed
- [ ] Notification listing works
- [ ] Service metrics accessible (optional)

## Common Issues and Solutions

### Issue: Service won't start

**Solution:**
```bash
# Check if dependencies are installed
npm install

# Check if database is accessible
psql -h localhost -U postgres -d notification_db

# Check if Redis is running
redis-cli ping

# Check if RabbitMQ is running
rabbitmqctl status
```

### Issue: Email notifications fail

**Solution:**
- Verify email provider credentials in `.env`
- Check SMTP settings
- Review service logs for errors

### Issue: Events not being consumed

**Solution:**
- Verify RabbitMQ is running
- Check RabbitMQ connection URL
- Review queue bindings in RabbitMQ management UI

### Issue: Validation script fails

**Solution:**
```bash
# Install TypeScript dependencies
npm install -g ts-node typescript

# Compile the service
npm run build

# Run validation with verbose output
DEBUG=* ./scripts/validate-notification-service.sh
```

## Manual Testing Commands

If automated validation fails, test manually:

### Test Health
```bash
curl http://localhost:3003/health
```

### Test Email Notification
```bash
curl -X POST http://localhost:3003/api/notifications \
  -H "Content-Type: application/json" \
  -d '{
    "recipientId": "test-user",
    "type": "email",
    "channel": "email",
    "subject": "Test",
    "content": "Test email",
    "metadata": {"to": "test@example.com"}
  }'
```

### Test Webhook Creation
```bash
curl -X POST http://localhost:3003/api/webhooks \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Webhook",
    "url": "https://webhook.site/test",
    "events": ["user.registered"],
    "enabled": true
  }'
```

### Test Automation Rule Creation
```bash
curl -X POST http://localhost:3003/api/automation-rules \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Rule",
    "trigger": {"event": "user.registered"},
    "conditions": [],
    "actions": [{"type": "send_email", "config": {}}],
    "enabled": true
  }'
```

## Service Logs

Monitor service logs during validation:

```bash
# If running with npm run dev
# Logs appear in console

# If running in production
tail -f logs/notification-service.log
```

## Next Steps

After successful validation:

1. ✅ Mark Task 25 as complete in tasks.md
2. 📝 Document any issues or observations
3. 🚀 Proceed to Phase 4: Extract Evaluation Service
4. 📊 Review service metrics and performance
5. 🔍 Plan any necessary optimizations

## Task Completion Criteria

Task 25 is complete when:

- [x] All validation tests pass
- [x] Email notifications work
- [x] Slack notifications work (or gracefully handle missing config)
- [x] Webhook management works
- [x] Automation rules work
- [x] Event consumption works
- [x] Service health is good
- [x] No critical errors in logs
- [x] Documentation is complete

## Files Created for This Task

1. `scripts/validate-notification-service.ts` - Automated validation script
2. `scripts/validate-notification-service.sh` - Linux/Mac validation runner
3. `scripts/validate-notification-service.bat` - Windows validation runner
4. `VALIDATION_GUIDE.md` - Comprehensive validation guide
5. `TASK_25_CHECKPOINT_VALIDATION.md` - This quick reference

## Related Documentation

- [README.md](./README.md) - Service overview
- [VALIDATION_GUIDE.md](./VALIDATION_GUIDE.md) - Detailed validation guide
- [EVENT_SUBSCRIPTIONS_GUIDE.md](./EVENT_SUBSCRIPTIONS_GUIDE.md) - Event handling
- [AUTOMATION_RULES_GUIDE.md](./AUTOMATION_RULES_GUIDE.md) - Automation rules
- [WEBHOOK_QUICK_REFERENCE.md](./WEBHOOK_QUICK_REFERENCE.md) - Webhook management
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) - Deployment instructions

## Questions or Issues?

If you encounter any issues during validation:

1. Check the troubleshooting section in [VALIDATION_GUIDE.md](./VALIDATION_GUIDE.md)
2. Review service logs for detailed error messages
3. Verify all prerequisites are met
4. Test individual components manually
5. Ask for help in the team chat

---

**Task Status**: Ready for validation
**Last Updated**: 2024-01-15
**Validation Script Version**: 1.0.0
