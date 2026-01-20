# Policy Service Checkpoint - Quick Reference

Quick reference for Task 55 checkpoint validation.

## Quick Start

```bash
# Start the service
cd services/policy-service
npm run dev

# Run validation (when script is complete)
./scripts/validate-checkpoint.sh
```

## Service Info

- **Port**: 3006
- **Health**: http://localhost:3006/health
- **Metrics**: http://localhost:3006/metrics
- **Database**: policy_service_db

## Key Endpoints

### Policies
- `POST /api/policies` - Create policy
- `GET /api/policies` - List policies
- `GET /api/policies/:id` - Get policy
- `PUT /api/policies/:id` - Update policy
- `DELETE /api/policies/:id` - Delete policy

### Versions
- `POST /api/policies/:id/versions` - Create version
- `GET /api/policies/:id/versions` - List versions

### Templates
- `GET /api/policy-templates` - List templates
- `GET /api/policy-templates/:id` - Get template

### Frameworks
- `GET /api/compliance-frameworks` - List frameworks
- `GET /api/compliance-frameworks/:id` - Get framework
- `POST /api/policies/:id/mappings` - Create mapping

### Distribution
- `POST /api/policies/:id/distribute` - Distribute policy
- `GET /api/policies/:id/acknowledgments` - List acknowledgments
- `POST /api/policies/:id/acknowledge` - Record acknowledgment

## Quick Tests

### 1. Health Check
```bash
curl http://localhost:3006/health
```

### 2. Create Policy
```bash
curl -X POST http://localhost:3006/api/policies \
  -H "Content-Type: application/json" \
  -d '{"title":"Test Policy","content":"Test","category":"ethics","status":"draft"}'
```

### 3. List Policies
```bash
curl http://localhost:3006/api/policies
```

### 4. List Templates
```bash
curl http://localhost:3006/api/policy-templates
```

### 5. List Frameworks
```bash
curl http://localhost:3006/api/compliance-frameworks
```

## Events

### Published
- `policy.created`
- `policy.updated`
- `policy.approved`
- `policy.published`
- `policy.archived`
- `policy.acknowledged`

### Consumed
- `project.created`
- `assessment.completed`

## Validation Checklist

- [ ] Service health check passes
- [ ] Policy CRUD operations work
- [ ] Policy versioning works
- [ ] Approval workflow works
- [ ] Template library accessible
- [ ] Compliance mappings work
- [ ] Policy distribution works
- [ ] Events published correctly
- [ ] Events consumed correctly
- [ ] Infrastructure integrated

## Common Issues

### Service won't start
```bash
# Check if port is in use
netstat -an | grep 3006

# Check database connection
psql -U postgres -c "\l" | grep policy_service
```

### Database errors
```bash
# Run migrations
npm run migrate

# Check database exists
psql -U postgres -c "CREATE DATABASE policy_service_db;"
```

### Event errors
```bash
# Check RabbitMQ
docker ps | grep rabbitmq

# Check RabbitMQ UI
open http://localhost:15672
```

## Success Criteria

✅ All API endpoints respond correctly
✅ Policy workflows functional
✅ Versioning works
✅ Approval process works
✅ Templates accessible
✅ Compliance mappings work
✅ Events published and consumed
✅ Infrastructure integrated

## Next Steps

After validation:
1. Mark Task 55 complete
2. Update tasks.md
3. Proceed to Phase 8 (Project Service)

---

**Quick Links:**
- [Full Validation Guide](./CHECKPOINT_VALIDATION_GUIDE.md)
- [README](./README.md)
- [Event Guide](./EVENT_QUICK_REFERENCE.md)
