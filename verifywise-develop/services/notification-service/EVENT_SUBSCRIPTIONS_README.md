# Event Subscriptions - Quick Start

## What Was Implemented

The Notification Service now subscribes to 7 key events from other microservices:

1. ✅ `user.registered` - New user registration
2. ✅ `project.created` - New project creation  
3. ✅ `task.assigned` - Task assignment
4. ✅ `risk.escalated` - Risk escalation
5. ✅ `assessment.completed` - Assessment completion
6. ✅ `policy.published` - Policy publication
7. ✅ `evaluation.completed` - Evaluation completion

## How It Works

```
Event Published → RabbitMQ → Notification Service → Automation Rules → Actions
```

When an event is received:
1. Service finds matching automation rules
2. Evaluates conditions against event data
3. Executes configured actions (email, Slack, webhook)

## Quick Test

### 1. Start RabbitMQ
```bash
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

### 2. Start Notification Service
```bash
cd services/notification-service
npm run dev
```

### 3. Publish Test Event
```bash
# Test single event
npm run test:events task.assigned

# Test all events
npm run test:events all
```

## Expected Output

Service startup:
```
[INFO] Event subscriptions initialized successfully
[INFO] Subscribed to user.registered event
[INFO] Subscribed to project.created event
...
```

Event received:
```
[INFO] Event received: task.assigned
[INFO] Found 2 matching automation rules
[INFO] Successfully executed automation rule: Notify on High Priority Task
```

## Files Created

- `src/services/EventSubscriptionService.ts` - Main subscription service
- `scripts/publish-test-event.ts` - Test utility
- `EVENT_SUBSCRIPTIONS_GUIDE.md` - Full documentation
- `EVENT_SUBSCRIPTIONS_QUICK_REFERENCE.md` - Quick reference

## Next Steps

1. Create automation rules to respond to events
2. Test with real events from other services
3. Monitor event processing in logs
4. Add custom notification logic as needed

## Documentation

- **Full Guide**: [EVENT_SUBSCRIPTIONS_GUIDE.md](./EVENT_SUBSCRIPTIONS_GUIDE.md)
- **Quick Reference**: [EVENT_SUBSCRIPTIONS_QUICK_REFERENCE.md](./EVENT_SUBSCRIPTIONS_QUICK_REFERENCE.md)
- **Implementation Summary**: [TASK_21_IMPLEMENTATION_SUMMARY.md](./TASK_21_IMPLEMENTATION_SUMMARY.md)
