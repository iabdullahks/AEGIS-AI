# Task 31: Checkpoint Validation Guide

## Overview

This guide provides comprehensive instructions for validating the Evaluation Service as part of Task 31: Checkpoint - Validate Evaluation Service.

## Validation Objectives

The checkpoint validation ensures that:

1. ✅ **Evaluation execution** - Service can execute evaluations
2. ✅ **Event publishing** - Service publishes events correctly
3. ✅ **Automatic evaluation triggering** - Service responds to model events
4. ✅ **Service health** - Service is healthy and operational

## Prerequisites

Before running validation:

1. **Kubernetes cluster** is running and accessible
2. **Evaluation Service** is deployed (Task 29 complete)
3. **API Gateway routing** is configured (Task 30 complete)
4. **RabbitMQ** is deployed and accessible
5. **Python 3** is installed on your machine
6. **kubectl** is installed and configured

## Quick Start

### Linux/Mac

```bash
cd verifywise-develop/EvalServer/scripts
./validate-checkpoint.sh
```

### Windows

```cmd
cd verifywise-develop\EvalServer\scripts
validate-checkpoint.bat
```

## Validation Tests

The validation script performs the following tests:

### Test 1: Service Health Check

**Purpose**: Verify all health endpoints are responding

**Endpoints Tested**:
- `GET /health` - Liveness probe
- `GET /ready` - Readiness probe
- `GET /metrics` - Prometheus metrics
- `GET /` - Root endpoint

**Expected Result**: All endpoints return 200 OK

**Troubleshooting**:
- If health check fails, check pod logs: `kubectl logs -f deployment/evaluation-service -n verifywise-services`
- Verify database connectivity
- Verify Redis connectivity

### Test 2: RabbitMQ Connection

**Purpose**: Verify the service can connect to RabbitMQ

**What's Tested**:
- Connection to RabbitMQ server
- Exchange declaration
- Queue creation

**Expected Result**: Successful connection to RabbitMQ

**Troubleshooting**:
- Check RabbitMQ is running: `kubectl get pods -n verifywise-services -l app=rabbitmq`
- Verify RabbitMQ service: `kubectl get svc rabbitmq-service -n verifywise-services`
- Check RabbitMQ logs: `kubectl logs -f deployment/rabbitmq -n verifywise-services`

### Test 3: Event Publishing

**Purpose**: Verify the service can publish events to RabbitMQ

**What's Tested**:
- Exchange declaration (`evaluation.events`)
- Event publishing
- Event consumption
- Event structure validation

**Events Tested**:
- `evaluation.started`
- `evaluation.completed`
- `evaluation.failed`
- `benchmark.completed`

**Expected Result**: Events are published and can be consumed

**Troubleshooting**:
- Check event publisher configuration in service
- Verify RabbitMQ exchange exists: Access RabbitMQ management UI at http://localhost:15672
- Check service logs for event publishing errors

### Test 4: Automatic Evaluation Triggering

**Purpose**: Verify the service automatically triggers evaluations when model events are received

**What's Tested**:
- Event subscription to `model.registered`
- Event subscription to `model.version_created`
- Automatic evaluation triggering
- Correlation ID propagation

**Test Flow**:
1. Publish `model.registered` event
2. Wait for service to consume event
3. Verify `evaluation.started` event is published
4. Validate correlation ID is propagated

**Expected Result**: Service consumes model events and triggers evaluations

**Troubleshooting**:
- Check `AUTO_EVALUATION_ENABLED` environment variable is set to `true`
- Verify event subscription service is running
- Check service logs for event consumption
- Verify model.events exchange exists in RabbitMQ

### Test 5: API Gateway Routing

**Purpose**: Verify API Gateway routes requests to Evaluation Service

**Routes Tested**:
- `/api/evaluations/*`
- `/api/test-suites/*`
- `/api/benchmarks/*`

**Expected Result**: Routes return 200, 401, or 403 (not 404)

**Troubleshooting**:
- Check API Gateway configuration: `kubectl get configmap api-gateway-config -n verifywise-dev`
- Verify API Gateway is running: `kubectl get pods -n verifywise-dev -l app=api-gateway`
- Check API Gateway logs: `kubectl logs -f deployment/api-gateway -n verifywise-dev`

### Test 6: Service Metrics

**Purpose**: Verify Prometheus metrics are being collected

**Metrics Tested**:
- `evaluation_service_health`
- `database_connection_status`
- `redis_connection_status`

**Expected Result**: All metrics are present in `/metrics` endpoint

**Troubleshooting**:
- Check metrics utility is initialized
- Verify Prometheus is scraping the service
- Check service logs for metrics errors

## Manual Validation

If you prefer to validate manually, follow these steps:

### 1. Check Service Health

```bash
# Port forward the service
kubectl port-forward -n verifywise-services svc/evaluation-service 8000:8000

# Test health endpoints
curl http://localhost:8000/health
curl http://localhost:8000/ready
curl http://localhost:8000/metrics
```

### 2. Check RabbitMQ

```bash
# Port forward RabbitMQ management UI
kubectl port-forward -n verifywise-services svc/rabbitmq-service 15672:15672

# Access management UI
# Open http://localhost:15672 in browser (guest/guest)

# Check exchanges
# Verify 'evaluation.events' exchange exists
# Verify 'model.events' exchange exists
```

### 3. Test Event Publishing

```bash
# Run the test script
cd verifywise-develop/EvalServer/scripts
python test-event-publishing.py consumer
```

In another terminal:
```bash
# Trigger an evaluation via API
curl -X POST http://localhost:8000/api/evaluations \
  -H "Content-Type: application/json" \
  -d '{
    "modelId": "test-model-123",
    "testSuiteId": "test-suite-123"
  }'
```

### 4. Test Automatic Evaluation Triggering

```bash
# Run the event subscription test
cd verifywise-develop/EvalServer/scripts
python test-event-subscriptions.py
```

### 5. Test API Gateway Routing

```bash
# Port forward API Gateway
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80

# Test routes
curl http://localhost:8080/api/evaluations
curl http://localhost:8080/api/test-suites
curl http://localhost:8080/api/benchmarks
```

## Expected Output

### Successful Validation

```
========================================
EVALUATION SERVICE - CHECKPOINT VALIDATION
Task 31: Validate Evaluation Service
========================================

ℹ Service URL: http://localhost:8000
ℹ API Gateway URL: http://localhost:8080
ℹ RabbitMQ URL: amqp://guest:guest@localhost:5672/

======================================================================
TEST 1: SERVICE HEALTH CHECK
======================================================================

Testing: Health endpoint
✓ Health endpoint returned 200 OK

Testing: Readiness endpoint
✓ Readiness endpoint returned 200 OK

Testing: Metrics endpoint
✓ Metrics endpoint returned 200 OK

Testing: Root endpoint
✓ Root endpoint returned 200 OK

======================================================================
TEST 2: RABBITMQ CONNECTION
======================================================================

Testing: RabbitMQ connectivity
✓ Connected to RabbitMQ

======================================================================
TEST 3: EVENT PUBLISHING
======================================================================

Testing: Exchange declaration
✓ Exchange 'evaluation.events' declared

Testing: Event listener setup
✓ Event listener configured

Testing: Publishing test event
✓ Test event published

Testing: Event consumption
✓ Test event received successfully

======================================================================
TEST 4: AUTOMATIC EVALUATION TRIGGERING
======================================================================

Testing: Setting up evaluation.started listener
✓ Listener configured

Testing: Publishing model.registered event
✓ model.registered event published

Testing: Waiting for automatic evaluation trigger (10s timeout)
ℹ The Evaluation Service should consume the model.registered event and trigger an evaluation
✓ Automatic evaluation triggered! Evaluation ID: eval-test-model-456-initial

======================================================================
TEST 5: API GATEWAY ROUTING
======================================================================

Testing: API Gateway connectivity
✓ API Gateway is accessible

Testing: Route: /api/evaluations
✓ Route /api/evaluations is configured (status: 401)

Testing: Route: /api/test-suites
✓ Route /api/test-suites is configured (status: 401)

Testing: Route: /api/benchmarks
✓ Route /api/benchmarks is configured (status: 401)

======================================================================
TEST 6: SERVICE METRICS
======================================================================

Testing: Prometheus metrics endpoint
✓ Metric 'evaluation_service_health' is present
✓ Metric 'database_connection_status' is present
✓ Metric 'redis_connection_status' is present

======================================================================
VALIDATION SUMMARY
======================================================================
Tests Run: 20
Tests Passed: 20
Tests Failed: 0

✓ ALL VALIDATIONS PASSED!
```

### Failed Validation

If validation fails, the output will show:

```
======================================================================
VALIDATION SUMMARY
======================================================================
Tests Run: 20
Tests Passed: 18
Tests Failed: 2

FAILURES:
1. Automatic evaluation not triggered
2. Route /api/evaluations not configured

✗ SOME VALIDATIONS FAILED
```

## Troubleshooting

### Service Not Running

**Symptom**: Health checks fail

**Solution**:
```bash
# Check pod status
kubectl get pods -n verifywise-services -l app=evaluation-service

# Check pod logs
kubectl logs -f deployment/evaluation-service -n verifywise-services

# Describe pod for events
kubectl describe pod <pod-name> -n verifywise-services
```

### RabbitMQ Connection Failed

**Symptom**: Cannot connect to RabbitMQ

**Solution**:
```bash
# Check RabbitMQ is running
kubectl get pods -n verifywise-services -l app=rabbitmq

# Check RabbitMQ service
kubectl get svc rabbitmq-service -n verifywise-services

# Test RabbitMQ connectivity from pod
kubectl exec -it <evaluation-pod> -n verifywise-services -- curl http://rabbitmq-service:15672
```

### Events Not Published

**Symptom**: Events are not appearing in RabbitMQ

**Solution**:
```bash
# Check EVENT_BUS_ENABLED is true
kubectl get deployment evaluation-service -n verifywise-services -o yaml | grep EVENT_BUS_ENABLED

# Check service logs for event publishing
kubectl logs -f deployment/evaluation-service -n verifywise-services | grep "event"

# Check RabbitMQ management UI
# Open http://localhost:15672 and check exchanges and queues
```

### Automatic Evaluation Not Triggered

**Symptom**: Model events don't trigger evaluations

**Solution**:
```bash
# Check AUTO_EVALUATION_ENABLED is true
kubectl get deployment evaluation-service -n verifywise-services -o yaml | grep AUTO_EVALUATION_ENABLED

# Check event subscription service is running
kubectl logs -f deployment/evaluation-service -n verifywise-services | grep "subscription"

# Verify model.events exchange exists
# Access RabbitMQ management UI and check exchanges
```

### API Gateway Routes Not Working

**Symptom**: Routes return 404

**Solution**:
```bash
# Check API Gateway configuration
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml

# Restart API Gateway
kubectl rollout restart deployment/api-gateway -n verifywise-dev

# Check API Gateway logs
kubectl logs -f deployment/api-gateway -n verifywise-dev
```

## Environment Variables

The validation script uses these environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `EVALUATION_SERVICE_URL` | `http://localhost:8000` | Evaluation Service URL |
| `API_GATEWAY_URL` | `http://localhost:8080` | API Gateway URL |
| `RABBITMQ_URL` | `amqp://guest:guest@localhost:5672/` | RabbitMQ connection URL |
| `NAMESPACE` | `verifywise-services` | Kubernetes namespace |

You can override these:

```bash
export EVALUATION_SERVICE_URL=http://localhost:9000
export RABBITMQ_URL=amqp://user:pass@rabbitmq.example.com:5672/
./validate-checkpoint.sh
```

## Success Criteria

The checkpoint validation is successful when:

- ✅ All health endpoints return 200 OK
- ✅ RabbitMQ connection is established
- ✅ Events are published successfully
- ✅ Automatic evaluation triggering works
- ✅ API Gateway routes are configured
- ✅ Service metrics are available
- ✅ No errors in recent logs
- ✅ Service is running with adequate resources

## Next Steps

After successful validation:

1. **Mark Task 31 as complete** in tasks.md
2. **Proceed to Phase 5**: Extract Model Service (Task 32)
3. **Monitor service** in production
4. **Set up alerts** for service health

## Related Documentation

- [Deployment Guide](DEPLOYMENT_GUIDE.md)
- [Kubernetes Quick Reference](KUBERNETES_QUICK_REFERENCE.md)
- [Event Publishing Guide](EVENT_PUBLISHING_QUICK_REFERENCE.md)
- [Event Subscriptions Guide](EVENT_SUBSCRIPTIONS_QUICK_REFERENCE.md)
- [Microservice Refactoring](MICROSERVICE_REFACTORING.md)

## Support

If you encounter issues:

1. Check this troubleshooting guide
2. Review service logs
3. Check RabbitMQ management UI
4. Verify all prerequisites are met
5. Consult related documentation

---

**Task**: Task 31 - Checkpoint: Validate Evaluation Service  
**Phase**: Phase 4 - Extract Evaluation Service  
**Requirements**: All Phase 4 requirements (Tasks 26-30)
