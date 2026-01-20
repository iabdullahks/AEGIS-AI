# Model Service Checkpoint - Quick Reference

## Quick Start

### Option 1: Docker Compose (Recommended)

```bash
cd verifywise-develop/services/model-service
docker-compose up -d
sleep 10
npx ts-node scripts/validate-checkpoint.ts
```

### Option 2: Local Development

```bash
# Terminal 1: Start PostgreSQL and RabbitMQ
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:14-alpine
docker run -d -p 5672:5672 -p 15672:15672 rabbitmq:3-management

# Terminal 2: Start Model Service
cd verifywise-develop/services/model-service
npm install
npm run migrate
npm run dev

# Terminal 3: Run validation
cd verifywise-develop/services/model-service
npx ts-node scripts/validate-checkpoint.ts
```

## Quick Validation Tests

### 1. Health Check
```bash
curl http://localhost:3003/health
```

### 2. Create Model
```bash
curl -X POST http://localhost:3003/api/models \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Model","type":"classification","framework":"tensorflow","version":"1.0.0","status":"development","ownerId":"test-user","trainingData":"test-data","parameters":{}}'
```

### 3. List Models
```bash
curl http://localhost:3003/api/models
```

### 4. Create Version
```bash
# Replace {modelId} with actual ID
curl -X POST http://localhost:3003/api/models/{modelId}/versions \
  -H "Content-Type: application/json" \
  -d '{"version":"1.1.0","changes":"Test version","performanceMetrics":{"accuracy":0.95},"deploymentStatus":"testing"}'
```

### 5. Record Metrics
```bash
# Replace {modelId} with actual ID
curl -X POST http://localhost:3003/api/models/{modelId}/metrics \
  -H "Content-Type: application/json" \
  -d '{"accuracy":0.96,"precision":0.94,"recall":0.95,"f1Score":0.945}'
```

### 6. Check Metrics
```bash
curl http://localhost:3003/metrics
```

## Validation Checklist

- [ ] Service health check passes
- [ ] Model CRUD operations work
- [ ] Version management works
- [ ] Metrics tracking works
- [ ] MLFlow integration works (optional)
- [ ] Events published to RabbitMQ
- [ ] Prometheus metrics available
- [ ] Distributed tracing headers present

## Common Issues

### Port Already in Use
```bash
# Windows
netstat -ano | findstr :3003
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:3003 | xargs kill -9
```

### Database Not Created
```bash
psql -U postgres -c "CREATE DATABASE model_service_db;"
```

### RabbitMQ Not Running
```bash
docker run -d -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

## Success Criteria

✅ All core functionality tests pass (model CRUD, versions, metrics)
✅ Service health check passes
✅ Event publishing works (if RabbitMQ available)
⚠️ MLFlow integration may fail (optional component)

## Next Steps

After validation:
1. Mark Task 39 as complete
2. Proceed to Phase 6: Extract Risk Service

## Documentation

- Full validation guide: `CHECKPOINT_VALIDATION_GUIDE.md`
- Detailed validation: `TASK_39_CHECKPOINT_VALIDATION.md`
- Implementation summary: `TASK_37_IMPLEMENTATION_SUMMARY.md`
