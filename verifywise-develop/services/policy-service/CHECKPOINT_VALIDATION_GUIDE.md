# Policy Service Checkpoint Validation Guide

This guide provides comprehensive instructions for validating the Policy Service as part of Phase 7 checkpoint (Task 55).

## Overview

The checkpoint validation ensures that all Policy Service functionality is working correctly:

1. ✅ Policy management workflows
2. ✅ Policy versioning
3. ✅ Approval workflows
4. ✅ Template library
5. ✅ Compliance framework mappings
6. ✅ Event publishing and consumption
7. ✅ Service health monitoring

## Prerequisites

Before running the validation, ensure:

1. **Policy Service is running**
   ```bash
   cd services/policy-service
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
   cd services/policy-service
   npm install
   ```

## Running the Validation

### Option 1: Automated Validation Script

Run the comprehensive validation script:

**Linux/Mac:**
```bash
cd services/policy-service
chmod +x scripts/validate-checkpoint.sh
./scripts/validate-checkpoint.sh
```

**Windows:**
```cmd
cd services\policy-service
scripts\validate-checkpoint.bat
```

### Option 2: Manual Validation

Follow these steps to manually validate each component:

#### 1. Service Health Check

```bash
curl http://localhost:3006/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-17T...",
  "service": "policy-service"
}
```

#### 2. Policy Management Workflows

**Create a Policy:**
```bash
curl -X POST http://localhost:3006/api/policies \
  -H "Content-Type: application/json" \
  -d '{
    "title": "AI Ethics Policy",
    "description": "Guidelines for ethical AI development",
    "content": "This policy outlines ethical principles for AI development...",
    "category": "ethics",
    "status": "draft"
  }'
```

**Get Policy:**
```bash
curl http://localhost:3006/api/policies/{policyId}
```

**Update Policy:**
```bash
curl -X PUT http://localhost:3006/api/policies/{policyId} \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Updated AI Ethics Policy",
    "content": "Updated policy content..."
  }'
```

**List Policies:**
```bash
curl http://localhost:3006/api/policies
```

**Delete Policy:**
```bash
curl -X DELETE http://localhost:3006/api/policies/{policyId}
```

#### 3. Policy Versioning

**Create Policy Version:**
```bash
curl -X POST http://localhost:3006/api/policies/{policyId}/versions \
  -H "Content-Type: application/json" \
  -d '{
    "version": "2.0",
    "changes": "Updated ethical guidelines",
    "content": "Version 2.0 content..."
  }'
```

**List Policy Versions:**
```bash
curl http://localhost:3006/api/policies/{policyId}/versions
```

**Get Specific Version:**
```bash
curl http://localhost:3006/api/policies/{policyId}/versions/{versionId}
```

#### 4. Approval Workflows

**Submit Policy for Approval:**
```bash
curl -X PUT http://localhost:3006/api/policies/{policyId} \
  -H "Content-Type: application/json" \
  -d '{
    "status": "pending_approval"
  }'
```

**Approve Policy:**
```bash
curl -X PUT http://localhost:3006/api/policies/{policyId} \
  -H "Content-Type: application/json" \
  -d '{
    "status": "approved",
    "approvedBy": "approver-user-id",
    "approvedAt": "2024-01-17T10:00:00Z"
  }'
```

**Publish Policy:**
```bash
curl -X PUT http://localhost:3006/api/policies/{policyId} \
  -H "Content-Type: application/json" \
  -d '{
    "status": "published",
    "effectiveDate": "2024-02-01T00:00:00Z"
  }'
```

#### 5. Policy Template Library

**List Templates:**
```bash
curl http://localhost:3006/api/policy-templates
```

**Get Template:**
```bash
curl http://localhost:3006/api/policy-templates/{templateId}
```

**Create Policy from Template:**
```bash
curl -X POST http://localhost:3006/api/policies \
  -H "Content-Type: application/json" \
  -d '{
    "templateId": "{templateId}",
    "title": "My Policy from Template",
    "variables": {
      "organizationName": "Acme Corp",
      "effectiveDate": "2024-02-01"
    }
  }'
```

#### 6. Compliance Framework Mappings

**List Compliance Frameworks:**
```bash
curl http://localhost:3006/api/compliance-frameworks
```

**Get Framework:**
```bash
curl http://localhost:3006/api/compliance-frameworks/{frameworkId}
```

**Create Control Mapping:**
```bash
curl -X POST http://localhost:3006/api/policies/{policyId}/mappings \
  -H "Content-Type: application/json" \
  -d '{
    "framework": "EU_AI_ACT",
    "controls": ["Article 9", "Article 10"],
    "requirements": ["High-risk AI systems", "Data governance"]
  }'
```

**List Policy Mappings:**
```bash
curl http://localhost:3006/api/policies/{policyId}/mappings
```

#### 7. Policy Distribution

**Publish Policy to Users:**
```bash
curl -X POST http://localhost:3006/api/policies/{policyId}/distribute \
  -H "Content-Type: application/json" \
  -d '{
    "userIds": ["user-1", "user-2", "user-3"]
  }'
```

**Track Acknowledgments:**
```bash
curl http://localhost:3006/api/policies/{policyId}/acknowledgments
```

**Record Acknowledgment:**
```bash
curl -X POST http://localhost:3006/api/policies/{policyId}/acknowledge \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-1",
    "acknowledgedAt": "2024-01-17T10:00:00Z"
  }'
```

#### 8. Event Publishing

Check RabbitMQ Management UI to verify events are being published:
- URL: http://localhost:15672
- Default credentials: guest/guest
- Look for `policy.events` exchange
- Verify messages are being published

Expected events:
- `policy.created` - When a policy is created
- `policy.updated` - When a policy is updated
- `policy.approved` - When a policy is approved
- `policy.published` - When a policy is published
- `policy.archived` - When a policy is archived
- `policy.acknowledged` - When a user acknowledges a policy

#### 9. Event Consumption

The Policy Service should be subscribed to:
- `project.created` - To suggest relevant policies
- `assessment.completed` - To identify policy gaps

Verify subscriptions in RabbitMQ Management UI:
- Check queues for `policy-service-*`
- Verify bindings to appropriate exchanges

#### 10. Infrastructure Integration

**Check Metrics:**
```bash
curl http://localhost:3006/metrics
```

**Check Service Registry:**
```bash
# If using Consul
curl http://localhost:8500/v1/catalog/service/policy-service
```

## Validation Checklist

Use this checklist to track validation progress:

### Policy Management
- [ ] Create policy successfully
- [ ] Retrieve policy by ID
- [ ] Update policy successfully
- [ ] List all policies
- [ ] Delete policy successfully
- [ ] Filter policies by category
- [ ] Filter policies by status

### Policy Versioning
- [ ] Create new policy version
- [ ] List all versions for a policy
- [ ] Retrieve specific version
- [ ] Version numbering works correctly
- [ ] Version history tracked

### Approval Workflows
- [ ] Submit policy for approval
- [ ] Approve policy
- [ ] Reject policy
- [ ] Track approval history
- [ ] Publish approved policy

### Template Library
- [ ] List all templates
- [ ] Retrieve template by ID
- [ ] Create policy from template
- [ ] Template variable substitution works
- [ ] Templates categorized by framework

### Compliance Framework Mappings
- [ ] List compliance frameworks
- [ ] Retrieve framework details
- [ ] Create control mapping
- [ ] List policy mappings
- [ ] Support EU AI Act
- [ ] Support ISO 42001
- [ ] Support NIST AI RMF
- [ ] Support ISO 27001

### Policy Distribution
- [ ] Publish policy to users
- [ ] Track distribution status
- [ ] Record acknowledgments
- [ ] List acknowledgments
- [ ] Track acknowledgment rate

### Event Publishing
- [ ] policy.created event published
- [ ] policy.updated event published
- [ ] policy.approved event published
- [ ] policy.published event published
- [ ] policy.archived event published
- [ ] policy.acknowledged event published

### Event Consumption
- [ ] Subscribed to project.created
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
- ✅ Policy versioning functional
- ✅ Approval workflows operational
- ✅ Template library accessible
- ✅ Compliance mappings working
- ✅ Events being published and consumed
- ✅ Infrastructure integration working

### Common Issues and Solutions

#### Issue: Service not responding
**Solution:**
```bash
# Check if service is running
ps aux | grep policy-service

# Check logs
cd services/policy-service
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
psql -U postgres -c "\l" | grep policy_service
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

## Validation Report

After running the validation, you should see a report like:

```
╔════════════════════════════════════════════════════════════════════════════╗
║                  POLICY SERVICE CHECKPOINT VALIDATION                      ║
╚════════════════════════════════════════════════════════════════════════════╝

Health: 1/1 tests passed (100%)
Policy Management: 7/7 tests passed (100%)
Policy Versioning: 5/5 tests passed (100%)
Approval Workflows: 5/5 tests passed (100%)
Template Library: 4/4 tests passed (100%)
Compliance Mappings: 8/8 tests passed (100%)
Policy Distribution: 5/5 tests passed (100%)
Event Publishing: 1/1 tests passed (100%)
Event Consumption: 2/2 tests passed (100%)
Infrastructure: 2/2 tests passed (100%)

╔════════════════════════════════════════════════════════════════════════════╗
║                    ✅ VALIDATION SUCCESSFUL                                 ║
╚════════════════════════════════════════════════════════════════════════════╝

OVERALL: 40/40 tests passed (100%)
```

## Next Steps

After successful validation:

1. ✅ Mark Task 55 as complete
2. ✅ Update task status in tasks.md
3. ✅ Document any issues or observations
4. ✅ Proceed to Phase 8: Extract Project Service

## Troubleshooting

If validation fails:

1. **Review the error messages** in the validation report
2. **Check service logs** for detailed error information
3. **Verify prerequisites** are all met
4. **Run individual tests** to isolate the issue
5. **Consult the documentation** for specific components
6. **Ask for help** if issues persist

## Additional Resources

- [Policy Service README](../README.md)
- [Event Publishing Guide](../EVENT_QUICK_REFERENCE.md)
- [Infrastructure Integration](../INFRASTRUCTURE_QUICK_REFERENCE.md)
- [Deployment Guide](../DEPLOYMENT_GUIDE.md)
- [Migration Guide](../MIGRATION_GUIDE.md)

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
