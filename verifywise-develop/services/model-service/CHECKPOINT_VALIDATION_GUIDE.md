# Model Service Checkpoint Validation Guide

This guide provides instructions for validating the Model Service as part of Task 39 checkpoint.

## Overview

The checkpoint validation ensures that all Model Service functionality is working correctly:

1. ✅ Model registration and management
2. ✅ Version management
3. ✅ Metrics tracking
4. ✅ MLFlow integration
5. ✅ Event publishing and consumption
6. ✅ Service health and infrastructure

## Prerequisites

Before running the validation, ensure:

1. **Model Service is running**:
   ```bash
   cd services/model-service
   npm start
   ```

2. **Database is set up**:
   ```bash
   # PostgreSQL should be running with model_service_db created
   psql -U postgres -c "CREATE DATABASE model_service_db;"
   ```

3. **RabbitMQ is running**:
   ```bash
   # RabbitMQ should be accessible at localhost:5672
   # Management UI at http://localhost:15672
   ```

4. **Dependencies are installed**:
   ```bash
   cd services/model-service
   npm install
   ```

## Running the Validation

### Option 1: Automated Script (Recommended)

**Linux/Mac**:
```bash
cd services/model-service
chmod +x scripts/validate-checkpoint.sh
./scripts/validate-checkpoint.sh
```

**Windows**:
```cmd
cd services\model-service
scripts\validate-checkpoint.bat
```

### Option 2: Manual TypeScript Execution

```bash
cd services/model-service
npx ts-node scripts/validate-checkpoint.ts
```

### Option 3: Custom Environment

```bash
# Set custom URLs
export MODEL_SERVICE_URL=http://localhost:3003
export RABBITMQ_URL=amqp://localhost:5672

# Run validation
./scripts/validate-checkpoint.sh
```

## Validation Tests

### 1. Service Health Check

**What it tests**:
- Service is running and responding
- Health endpoint returns correct status
- Service metadata is present

**Expected result**:
```json
{
  "status": "healthy",
  "service": "model-service",
  "version": "1.0.0",
  "timestamp": "2024-01-16T..."
}
```

### 2. Model Registration and Management

**What it tests**:
- Create new model
- Retrieve model by ID
- Update model details
- List all models
- Delete model

**Test flow**:
1. POST `/api/models` - Create test model
2. GET `/api/models/:id` - Retrieve created model
3. PUT `/api/models/:id` - Update model description
4. GET `/api/models` - List all models
5. DELETE `/api/models/:id` - Cleanup test model

### 3. Version Management

**What it tests**:
- Create new model version
- List model versions
- Retrieve specific version
- Version metadata tracking

**Test flow**:
1. POST `/api/models/:id/versions` - Create version 1.1.0
2. GET `/api/models/:id/versions` - List all versions
3. GET `/api/models/:id/versions/:versionId` - Get specific version

### 4. Metrics Tracking

**What it tests**:
- Record model metrics
- Retrieve metrics history
- Track metrics over time
- Custom metrics support

**Test flow**:
1. POST `/api/models/:id/metrics` - Record metrics
2. GET `/api/models/:id/metrics` - Retrieve metrics history
3. Verify timestamps and metric values

### 5. MLFlow Integration

**What it tests**:
- MLFlow sync functionality
- MLFlow models listing
- Integration with MLFlow API

**Test flow**:
1. POST `/api/mlflow/sync` - Trigger sync
2. GET `/api/mlflow/models` - List MLFlow models

**Note**: MLFlow tests may fail if MLFlow is not configured. This is expected in test environments.

### 6. Event Publishing

**What it tests**:
- Events published to RabbitMQ
- Event format and structure
- Event routing to correct exchange

**Test flow**:
1. Create temporary queue bound to `model.events` exchange
2. Create a model to trigger `model.registered` event
3. Verify event received with correct structure

**Expected event structure**:
```json
{
  "id": "event-uuid",
  "type": "model.registered",
  "source": "model-service",
  "timestamp": "2024-01-16T...",
  "correlationId": "correlation-uuid",
  "payload": {
    "modelId": "model-uuid",
    "name": "Model Name",
    ...
  },
  "metadata": {
    "version": "1.0",
    "retryCount": 0
  }
}
```

### 7. Event Consumption

**What it tests**:
- Service subscribes to events
- Event handlers process events
- Integration with evaluation service

**Test flow**:
1. Publish test `evaluation.completed` event
2. Verify service processes event (check logs)

### 8. Service Infrastructure

**What it tests**:
- Service registry integration
- Prometheus metrics endpoint
- Distributed tracing headers
- Configuration service integration

**Test flow**:
1. Check health endpoint for service info
2. GET `/metrics` - Verify Prometheus metrics
3. Check response headers for correlation IDs

## Interpreting Results

### Success Output

```
==========================================================
VALIDATION SUMMARY
==========================================================

Total Tests: 15
Passed: 15
Failed: 0
Success Rate: 100.0%

==========================================================
✓ ALL VALIDATIONS PASSED
==========================================================
```

### Partial Failure Output

```
==========================================================
VALIDATION SUMMARY
==========================================================

Total Tests: 15
Passed: 13
Failed: 2
Success Rate: 86.7%

Failed Tests:
  - MLFlow Integration: MLFlow not configured (expected in test environment)
  - Event Consumption: Event consumption validation failed

==========================================================
✗ SOME VALIDATIONS FAILED
==========================================================
```

## Common Issues and Solutions

### Issue: Service Not Running

**Error**: `Failed to connect to service`

**Solution**:
```bash
cd services/model-service
npm start
```

### Issue: Database Connection Failed

**Error**: `Database connection error`

**Solution**:
1. Ensure PostgreSQL is running
2. Create database: `psql -U postgres -c "CREATE DATABASE model_service_db;"`
3. Run migrations: `npm run migrate`

### Issue: RabbitMQ Not Available

**Error**: `Event publishing validation failed`

**Solution**:
1. Start RabbitMQ: `docker run -d -p 5672:5672 -p 15672:15672 rabbitmq:3-management`
2. Or install locally and start service

### Issue: MLFlow Not Configured

**Error**: `MLFlow integration tests failed`

**Solution**: This is expected if MLFlow is not set up. MLFlow is optional for basic Model Service functionality.

### Issue: Port Already in Use

**Error**: `EADDRINUSE: address already in use`

**Solution**:
1. Stop other services using port 3003
2. Or change port: `export PORT=3004`

## Manual Testing

If automated validation fails, you can test manually:

### 1. Test Model Creation

```bash
curl -X POST http://localhost:3003/api/models \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Model",
    "description": "Manual test model",
    "type": "classification",
    "framework": "tensorflow",
    "version": "1.0.0",
    "status": "development",
    "ownerId": "test-user",
    "trainingData": "test-dataset",
    "parameters": {}
  }'
```

### 2. Test Model Retrieval

```bash
# Replace {modelId} with actual ID from creation
curl http://localhost:3003/api/models/{modelId}
```

### 3. Test Version Creation

```bash
curl -X POST http://localhost:3003/api/models/{modelId}/versions \
  -H "Content-Type: application/json" \
  -d '{
    "version": "1.1.0",
    "changes": "Test version",
    "performanceMetrics": {
      "accuracy": 0.95
    },
    "deploymentStatus": "testing"
  }'
```

### 4. Test Metrics Recording

```bash
curl -X POST http://localhost:3003/api/models/{modelId}/metrics \
  -H "Content-Type: application/json" \
  -d '{
    "accuracy": 0.96,
    "precision": 0.94,
    "recall": 0.95,
    "f1Score": 0.945
  }'
```

### 5. Test Health Endpoint

```bash
curl http://localhost:3003/health
```

## Next Steps

After successful validation:

1. ✅ Mark Task 39 as complete
2. ✅ Document any issues found
3. ✅ Proceed to Phase 6: Extract Risk Service
4. ✅ Update deployment documentation

## Troubleshooting

### Enable Debug Logging

```bash
export LOG_LEVEL=debug
npm start
```

### Check Service Logs

```bash
# View real-time logs
tail -f logs/model-service.log

# Search for errors
grep ERROR logs/model-service.log
```

### Verify Database State

```bash
psql -U postgres -d model_service_db -c "SELECT * FROM models;"
psql -U postgres -d model_service_db -c "SELECT * FROM model_versions;"
psql -U postgres -d model_service_db -c "SELECT * FROM model_metrics;"
```

### Check RabbitMQ Queues

Visit http://localhost:15672 (default credentials: guest/guest)
- Check exchanges: `model.events`, `evaluation.events`
- Check queues and message rates
- Verify bindings

## Success Criteria

The checkpoint is considered successful when:

- ✅ All core functionality tests pass (model CRUD, versions, metrics)
- ✅ Service health check passes
- ✅ Event publishing works (if RabbitMQ available)
- ✅ Service infrastructure is properly configured
- ⚠️ MLFlow integration may fail (optional component)

## Contact

If you encounter issues not covered in this guide:
1. Check service logs for detailed error messages
2. Review the implementation documentation
3. Consult the microservices architecture design document
