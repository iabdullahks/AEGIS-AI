# Risk Service Checkpoint Validation Guide

This guide provides comprehensive instructions for validating the Risk Service as part of Phase 6 checkpoint (Task 47).

## Overview

The checkpoint validation ensures that all Risk Service functionality is working correctly:

1. ✅ Risk management workflows
2. ✅ Vendor risk assessment
3. ✅ Risk mitigation tracking
4. ✅ External repository integration
5. ✅ Event publishing and consumption
6. ✅ Service health monitoring

## Prerequisites

Before running the validation, ensure:

1. **Risk Service is running**
   ```bash
   cd services/risk-service
   npm run dev
   ```

2. **PostgreSQL database is running**
   ```bash
   # Check if PostgreSQL is running
   docker ps | grep postgres
   ```

3. **RabbitMQ is running** (for event tests)
   ```bash
   # Check if RabbitMQ is running
   docker ps | grep rabbitmq
   ```

4. **Dependencies are installed**
   ```bash
   cd services/risk-service
   npm install
   ```

## Running the Validation

### Option 1: Automated Validation Script

Run the comprehensive validation script:

**Linux/Mac:**
```bash
cd services/risk-service
chmod +x scripts/validate-checkpoint.sh
./scripts/validate-checkpoint.sh
```

**Windows:**
```cmd
cd services\risk-service
scripts\validate-checkpoint.bat
```

The script will:
- Check service health
- Test all API endpoints
- Verify event publishing/consumption
- Test infrastructure integration
- Generate a detailed report

### Option 2: Manual Validation

Follow these steps to manually validate each component:

#### 1. Service Health Check

```bash
curl http://localhost:3003/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-17T...",
  "service": "risk-service"
}
```

#### 2. Risk Management Workflows

**Create a Risk:**
```bash
curl -X POST http://localhost:3003/api/risks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Data Privacy Risk",
    "description": "Potential data breach vulnerability",
    "category": "data_privacy",
    "severity": "high",
    "likelihood": "medium",
    "ownerId": "user-123",
    "relatedEntityType": "project",
    "relatedEntityId": "project-456"
  }'
```

**Get Risk:**
```bash
curl http://localhost:3003/api/risks/{riskId}
```

**Update Risk:**
```bash
curl -X PUT http://localhost:3003/api/risks/{riskId} \
  -H "Content-Type: application/json" \
  -d '{
    "severity": "critical",
    "status": "active"
  }'
```

**List Risks:**
```bash
curl http://localhost:3003/api/risks
```

**Delete Risk:**
```bash
curl -X DELETE http://localhost:3003/api/risks/{riskId}
```

#### 3. Vendor Risk Assessment

**Create a Vendor:**
```bash
curl -X POST http://localhost:3003/api/vendors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "AI Model Provider Inc.",
    "description": "Third-party AI model vendor",
    "contactInfo": {
      "email": "contact@aiprovider.com",
      "phone": "+1-555-0100"
    },
    "riskLevel": "medium",
    "complianceStatus": "pending"
  }'
```

**Create Vendor Risk:**
```bash
curl -X POST http://localhost:3003/api/vendors/{vendorId}/risks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Vendor Data Security Risk",
    "description": "Vendor may not have adequate security controls",
    "category": "security",
    "severity": "high",
    "likelihood": "low"
  }'
```

**List Vendor Risks:**
```bash
curl http://localhost:3003/api/vendors/{vendorId}/risks
```

#### 4. Risk Mitigation Tracking

**Create Mitigation:**
```bash
curl -X POST http://localhost:3003/api/risks/{riskId}/mitigations \
  -H "Content-Type: application/json" \
  -d '{
    "strategy": "Implement encryption and access controls",
    "status": "planned",
    "effectiveness": 0
  }'
```

**Update Mitigation:**
```bash
curl -X PUT http://localhost:3003/api/risks/{riskId}/mitigations/{mitigationId} \
  -H "Content-Type: application/json" \
  -d '{
    "status": "in_progress",
    "effectiveness": 50,
    "implementationDate": "2024-01-17T10:00:00Z"
  }'
```

**List Mitigations:**
```bash
curl http://localhost:3003/api/risks/{riskId}/mitigations
```

#### 5. External Repository Integration

**Sync MIT Repository:**
```bash
curl -X POST http://localhost:3003/api/external-risks/sync \
  -H "Content-Type: application/json" \
  -d '{
    "repository": "mit"
  }'
```

**Sync IBM Repository:**
```bash
curl -X POST http://localhost:3003/api/external-risks/sync \
  -H "Content-Type: application/json" \
  -d '{
    "repository": "ibm"
  }'
```

**List External Risks:**
```bash
curl http://localhost:3003/api/external-risks
```

#### 6. Event Publishing

Check RabbitMQ Management UI to verify events are being published:
- URL: http://localhost:15672
- Default credentials: guest/guest
- Look for `risk.events` exchange
- Verify messages are being published

Expected events:
- `risk.identified` - When a risk is created
- `risk.assessed` - When a risk is assessed
- `risk.mitigated` - When mitigation is applied
- `risk.escalated` - When a risk is escalated
- `vendor.added` - When a vendor is created
- `vendor.risk_identified` - When a vendor risk is identified

#### 7. Event Consumption

The Risk Service should be subscribed to:
- `project.created` - To assess project risks
- `model.registered` - To assess model risks
- `assessment.completed` - To identify compliance risks

Verify subscriptions in RabbitMQ Management UI:
- Check queues for `risk-service-*`
- Verify bindings to appropriate exchanges

#### 8. Infrastructure Integration

**Check Metrics:**
```bash
curl http://localhost:3003/metrics
```

**Check Service Registry:**
```bash
# If using Consul
curl http://localhost:8500/v1/catalog/service/risk-service
```

## Validation Checklist

Use this checklist to track validation progress:

### Risk Management
- [ ] Create risk successfully
- [ ] Retrieve risk by ID
- [ ] Update risk successfully
- [ ] List all risks
- [ ] Delete risk successfully
- [ ] Risk scoring calculation works
- [ ] Risk prioritization works

### Vendor Risk Assessment
- [ ] Create vendor successfully
- [ ] Retrieve vendor by ID
- [ ] Update vendor successfully
- [ ] List all vendors
- [ ] Create vendor risk
- [ ] List vendor risks
- [ ] Delete vendor successfully

### Risk Mitigation
- [ ] Create mitigation strategy
- [ ] Update mitigation status
- [ ] Track implementation progress
- [ ] Measure effectiveness
- [ ] List all mitigations for a risk

### External Repositories
- [ ] Sync from MIT repository
- [ ] Sync from IBM repository
- [ ] List external risks
- [ ] Map external risks to internal model

### Event Publishing
- [ ] risk.identified event published
- [ ] risk.assessed event published
- [ ] risk.mitigated event published
- [ ] risk.escalated event published
- [ ] vendor.added event published
- [ ] vendor.risk_identified event published

### Event Consumption
- [ ] Subscribed to project.created
- [ ] Subscribed to model.registered
- [ ] Subscribed to assessment.completed
- [ ] Event handlers process events correctly

### Infrastructure
- [ ] Service health check responds
- [ ] Metrics endpoint accessible
- [ ] Service registered in registry
- [ ] Configuration loaded correctly
- [ ] Distributed tracing working
- [ ] Structured logging working

## Expected Results

### Success Criteria

All validation tests should pass with:
- ✅ 100% of API endpoints responding correctly
- ✅ All CRUD operations working
- ✅ Events being published and consumed
- ✅ External repository integration functional
- ✅ Infrastructure integration working

### Common Issues and Solutions

#### Issue: Service not responding
**Solution:**
```bash
# Check if service is running
ps aux | grep risk-service

# Check logs
cd services/risk-service
npm run dev
```

#### Issue: Database connection errors
**Solution:**
```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Check connection string
echo $DATABASE_URL

# Verify database exists
psql -U postgres -c "\l" | grep risk_service
```

#### Issue: RabbitMQ connection errors
**Solution:**
```bash
# Check RabbitMQ is running
docker ps | grep rabbitmq

# Check RabbitMQ logs
docker logs <rabbitmq-container-id>

# Verify connection string
echo $RABBITMQ_URL
```

#### Issue: External repository sync fails
**Solution:**
- Check internet connectivity
- Verify API endpoints are accessible
- Check rate limiting
- Review error logs for specific issues

## Validation Report

After running the validation, you should see a report like:

```
╔════════════════════════════════════════════════════════════════════════════╗
║                   RISK SERVICE CHECKPOINT VALIDATION                       ║
╚════════════════════════════════════════════════════════════════════════════╝

Health: 1/1 tests passed (100%)
Risk Management: 5/5 tests passed (100%)
Vendor Risk: 5/5 tests passed (100%)
Risk Mitigation: 3/3 tests passed (100%)
External Repositories: 3/3 tests passed (100%)
Event Publishing: 1/1 tests passed (100%)
Event Consumption: 2/2 tests passed (100%)
Infrastructure: 2/2 tests passed (100%)

╔════════════════════════════════════════════════════════════════════════════╗
║                    ✅ VALIDATION SUCCESSFUL                                 ║
╚════════════════════════════════════════════════════════════════════════════╝

OVERALL: 22/22 tests passed (100%)
```

## Next Steps

After successful validation:

1. ✅ Mark Task 47 as complete
2. ✅ Update task status in tasks.md
3. ✅ Document any issues or observations
4. ✅ Proceed to Phase 7: Extract Policy Service

## Troubleshooting

If validation fails:

1. **Review the error messages** in the validation report
2. **Check service logs** for detailed error information
3. **Verify prerequisites** are all met
4. **Run individual tests** to isolate the issue
5. **Consult the documentation** for specific components
6. **Ask for help** if issues persist

## Additional Resources

- [Risk Service README](../README.md)
- [Risk Service Quick Reference](../QUICK_REFERENCE.md)
- [Event Publishing Guide](../EVENT_QUICK_REFERENCE.md)
- [Infrastructure Integration](../INFRASTRUCTURE_QUICK_REFERENCE.md)
- [Deployment Guide](../DEPLOYMENT_GUIDE.md)

## Support

If you encounter issues during validation:

1. Check the [Troubleshooting Guide](../README.md#troubleshooting)
2. Review service logs for errors
3. Verify all prerequisites are met
4. Consult the microservices architecture documentation

---

**Last Updated:** 2024-01-17
**Version:** 1.0.0
**Status:** Ready for validation
