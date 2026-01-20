# Risk Service Checkpoint - Quick Reference

Quick reference for validating the Risk Service (Task 47).

## Quick Start

```bash
# Start Risk Service
cd services/risk-service
npm run dev

# Run validation
./scripts/validate-checkpoint.sh    # Linux/Mac
scripts\validate-checkpoint.bat     # Windows
```

## Validation Categories

### 1. Service Health ✓
```bash
curl http://localhost:3003/health
```

### 2. Risk Management ✓
```bash
# Create
POST /api/risks

# Read
GET /api/risks/{id}

# Update
PUT /api/risks/{id}

# Delete
DELETE /api/risks/{id}

# List
GET /api/risks
```

### 3. Vendor Risk Assessment ✓
```bash
# Vendors
POST /api/vendors
GET /api/vendors/{id}
PUT /api/vendors/{id}
DELETE /api/vendors/{id}

# Vendor Risks
POST /api/vendors/{id}/risks
GET /api/vendors/{id}/risks
```

### 4. Risk Mitigation ✓
```bash
# Create mitigation
POST /api/risks/{id}/mitigations

# Update mitigation
PUT /api/risks/{id}/mitigations/{mitigationId}

# List mitigations
GET /api/risks/{id}/mitigations
```

### 5. External Repositories ✓
```bash
# Sync MIT
POST /api/external-risks/sync {"repository": "mit"}

# Sync IBM
POST /api/external-risks/sync {"repository": "ibm"}

# List external risks
GET /api/external-risks
```

### 6. Event Publishing ✓
Events published:
- `risk.identified`
- `risk.assessed`
- `risk.mitigated`
- `risk.escalated`
- `vendor.added`
- `vendor.risk_identified`

### 7. Event Consumption ✓
Events consumed:
- `project.created`
- `model.registered`
- `assessment.completed`

### 8. Infrastructure ✓
```bash
# Metrics
GET /metrics

# Health
GET /health
```

## Success Criteria

- ✅ All API endpoints respond correctly
- ✅ CRUD operations work for risks and vendors
- ✅ Mitigation tracking functional
- ✅ External repository sync works
- ✅ Events published and consumed
- ✅ Infrastructure integration working

## Common Commands

```bash
# Check service status
curl http://localhost:3003/health

# View logs
cd services/risk-service
npm run dev

# Check database
psql -U postgres -d risk_service -c "SELECT COUNT(*) FROM risks;"

# Check RabbitMQ
curl http://localhost:15672/api/exchanges (guest/guest)
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Service not responding | Check if `npm run dev` is running |
| Database errors | Verify PostgreSQL is running |
| Event errors | Check RabbitMQ is running |
| External sync fails | Check internet connectivity |

## Next Steps

After validation passes:
1. Mark Task 47 complete
2. Update tasks.md
3. Proceed to Phase 7 (Policy Service)

## Documentation

- [Full Validation Guide](./CHECKPOINT_VALIDATION_GUIDE.md)
- [Risk Service README](./README.md)
- [Quick Reference](./QUICK_REFERENCE.md)

---

**Quick Validation:** `./scripts/validate-checkpoint.sh`
