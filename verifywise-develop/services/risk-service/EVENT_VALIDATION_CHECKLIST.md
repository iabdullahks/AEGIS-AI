# Risk Service Event Implementation - Validation Checklist

## Prerequisites

- [ ] RabbitMQ is running
  ```bash
  docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
  ```

- [ ] Environment variables are configured in `.env`
  ```bash
  RABBITMQ_HOST=localhost
  RABBITMQ_PORT=5672
  RABBITMQ_USER=guest
  RABBITMQ_PASSWORD=guest
  RABBITMQ_VHOST=/
  ```

- [ ] Dependencies are installed
  ```bash
  npm install
  ```

## Connection Tests

### 1. Check Event Bus Connections
```bash
npm run test:events check
```

**Expected Output**:
```
✅ Publisher connected: true
✅ Subscriber connected: true
✅ All connections successful
```

### 2. Verify Health Endpoint
```bash
curl http://localhost:3003/health
```

**Expected Response**:
```json
{
  "status": "healthy",
  "service": "risk-service",
  "timestamp": "...",
  "eventBus": true
}
```

## Event Publishing Tests

### 3. Test Event Publishing
```bash
npm run test:events publish
```

**Expected Output**:
```
✅ Event publisher connected
✅ Published risk.identified event
✅ Published vendor.added event
✅ Event publishing test completed successfully
```

### 4. Verify Events in RabbitMQ
- [ ] Open RabbitMQ Management UI: http://localhost:15672
- [ ] Login with guest/guest
- [ ] Navigate to "Exchanges" tab
- [ ] Verify `verifywise.events` exchange exists
- [ ] Check message rates (should show published messages)

## Event Subscription Tests

### 5. Test Event Subscription
```bash
npm run test:events subscribe
```

**Expected Output**:
```
✅ Event subscriber connected
✅ Subscribed to events

Subscribed to the following event patterns:
  - project.created
  - model.registered
  - assessment.completed
```

### 6. Verify Queue in RabbitMQ
- [ ] Navigate to "Queues" tab in RabbitMQ UI
- [ ] Verify `risk-service.events` queue exists
- [ ] Check queue bindings (should show 3 bindings)
- [ ] Verify dead letter queue `risk-service.events.dlq` exists

## Event Flow Tests

### 7. Test Complete Event Flow
```bash
npm run test:events flow
```

**Expected Output**:
```
✅ Event publisher connected
✅ Event subscriber connected and subscribed
Publishing project.created event...
✅ Published project.created event
Waiting for event to be processed...
✅ Event flow test completed
```

### 8. Verify Event Processing in Logs
Check service logs for:
- [ ] "Received event" message
- [ ] "Handling project.created event" message
- [ ] "Created initial project risk" messages
- [ ] "Event processed successfully" message

## Integration Tests

### 9. Test Risk Creation Event Publishing
```bash
# Start the service
npm run dev

# In another terminal, create a risk
curl -X POST http://localhost:3003/api/risks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Risk",
    "description": "Test Description",
    "category": "technical",
    "severity": "medium",
    "likelihood": "possible",
    "ownerId": "user-123",
    "relatedEntityType": "project",
    "relatedEntityId": "project-123"
  }'
```

**Verify**:
- [ ] Risk is created successfully (201 response)
- [ ] Service logs show "Event published: risk.identified"
- [ ] RabbitMQ shows message published to exchange

### 10. Test Risk Update Event Publishing
```bash
# Update the risk (use the ID from previous response)
curl -X PUT http://localhost:3003/api/risks/{riskId} \
  -H "Content-Type: application/json" \
  -d '{
    "status": "assessed"
  }'
```

**Verify**:
- [ ] Risk is updated successfully (200 response)
- [ ] Service logs show "Event published: risk.assessed"
- [ ] RabbitMQ shows message published

### 11. Test Risk Escalation Event
```bash
# Update risk severity to trigger escalation
curl -X PUT http://localhost:3003/api/risks/{riskId} \
  -H "Content-Type: application/json" \
  -d '{
    "severity": "critical"
  }'
```

**Verify**:
- [ ] Risk is updated successfully
- [ ] Service logs show "Event published: risk.escalated"
- [ ] RabbitMQ shows message published

### 12. Test Vendor Creation Event
```bash
curl -X POST http://localhost:3003/api/vendors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Vendor",
    "description": "Test Description",
    "contactInfo": {
      "email": "test@vendor.com",
      "phone": "123-456-7890"
    }
  }'
```

**Verify**:
- [ ] Vendor is created successfully
- [ ] Service logs show "Event published: vendor.added"
- [ ] RabbitMQ shows message published

### 13. Test Vendor Risk Association Event
```bash
# Add risk to vendor (use vendor ID and risk ID from previous responses)
curl -X POST http://localhost:3003/api/vendors/{vendorId}/risks \
  -H "Content-Type: application/json" \
  -d '{
    "riskId": "{riskId}",
    "assessmentNotes": "Test assessment"
  }'
```

**Verify**:
- [ ] Risk is associated with vendor successfully
- [ ] Service logs show "Event published: vendor.risk_identified"
- [ ] RabbitMQ shows message published

## Error Handling Tests

### 14. Test Dead Letter Queue
```bash
# Publish an invalid event that will fail processing
# (This requires modifying the test script or using RabbitMQ UI)
```

**Verify**:
- [ ] Failed messages appear in `risk-service.events.dlq`
- [ ] Service logs show retry attempts
- [ ] Service logs show "Max retries exceeded"

### 15. Test Reconnection
```bash
# Start the service
npm run dev

# Stop RabbitMQ
docker stop rabbitmq

# Wait 10 seconds

# Start RabbitMQ
docker start rabbitmq
```

**Verify**:
- [ ] Service logs show "RabbitMQ connection closed"
- [ ] Service logs show reconnection attempts
- [ ] Service successfully reconnects
- [ ] Service continues processing events

## Performance Tests

### 16. Test High Volume Publishing
```bash
# Create multiple risks in quick succession
for i in {1..10}; do
  curl -X POST http://localhost:3003/api/risks \
    -H "Content-Type: application/json" \
    -d "{
      \"title\": \"Test Risk $i\",
      \"description\": \"Test\",
      \"category\": \"technical\",
      \"severity\": \"medium\",
      \"likelihood\": \"possible\",
      \"ownerId\": \"user-123\",
      \"relatedEntityType\": \"project\",
      \"relatedEntityId\": \"project-123\"
    }"
done
```

**Verify**:
- [ ] All risks are created successfully
- [ ] All events are published
- [ ] No errors in service logs
- [ ] RabbitMQ shows all messages processed

## Monitoring Tests

### 17. Check RabbitMQ Metrics
- [ ] Open RabbitMQ Management UI
- [ ] Check message rates (publish/deliver)
- [ ] Check queue depth (should be near 0 when idle)
- [ ] Check consumer count (should be 1 for risk-service.events)
- [ ] Check connection count (should be 2: publisher + subscriber)

### 18. Check Service Logs
- [ ] Logs show structured JSON format
- [ ] Logs include correlation IDs
- [ ] Logs include event types
- [ ] Logs include processing times
- [ ] No error messages (except during error tests)

## Cleanup

### 19. Stop Services
```bash
# Stop Risk Service (Ctrl+C)

# Stop RabbitMQ
docker stop rabbitmq

# Remove RabbitMQ container (optional)
docker rm rabbitmq
```

## Validation Summary

Total Checks: 19

- [ ] All connection tests passed
- [ ] All publishing tests passed
- [ ] All subscription tests passed
- [ ] All integration tests passed
- [ ] All error handling tests passed
- [ ] All monitoring checks passed

## Common Issues and Solutions

### Issue: Cannot connect to RabbitMQ
**Solution**: 
- Verify RabbitMQ is running: `docker ps | grep rabbitmq`
- Check environment variables in `.env`
- Check network connectivity

### Issue: Events not being consumed
**Solution**:
- Verify queue bindings in RabbitMQ UI
- Check subscriber logs for errors
- Verify event patterns match exactly

### Issue: Dead letter queue filling up
**Solution**:
- Check event handler logic for errors
- Review failed messages in DLQ
- Fix handler code and reprocess messages

### Issue: High memory usage
**Solution**:
- Check for event processing bottlenecks
- Verify prefetch setting (should be 1)
- Monitor queue depth

## Next Steps After Validation

1. [ ] Deploy to development environment
2. [ ] Run integration tests with other services
3. [ ] Set up monitoring and alerting
4. [ ] Document event schemas in API documentation
5. [ ] Create runbook for operations team

---

**Last Updated**: January 16, 2026  
**Version**: 1.0  
**Status**: Ready for validation
