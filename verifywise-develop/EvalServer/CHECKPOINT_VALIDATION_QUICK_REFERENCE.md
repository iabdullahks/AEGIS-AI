# Checkpoint Validation - Quick Reference

## Quick Start

### Run Validation (Linux/Mac)
```bash
cd verifywise-develop/EvalServer/scripts
./validate-checkpoint.sh
```

### Run Validation (Windows)
```cmd
cd verifywise-develop\EvalServer\scripts
validate-checkpoint.bat
```

## What Gets Validated

| # | Test | What It Checks |
|---|------|----------------|
| 1 | Service Health | `/health`, `/ready`, `/metrics`, `/` endpoints |
| 2 | RabbitMQ | Connection, exchange, queue |
| 3 | Event Publishing | Publish and consume events |
| 4 | Auto Evaluation | Model events trigger evaluations |
| 5 | API Gateway | Routes configured correctly |
| 6 | Metrics | Prometheus metrics available |

## Prerequisites

- ✅ Kubernetes cluster running
- ✅ Evaluation Service deployed
- ✅ RabbitMQ deployed
- ✅ API Gateway configured
- ✅ Python 3 installed
- ✅ kubectl configured

## Environment Variables

```bash
export EVALUATION_SERVICE_URL=http://localhost:8000
export API_GATEWAY_URL=http://localhost:8080
export RABBITMQ_URL=amqp://guest:guest@localhost:5672/
export NAMESPACE=verifywise-services
```

## Manual Health Check

```bash
# Port forward service
kubectl port-forward -n verifywise-services svc/evaluation-service 8000:8000

# Test endpoints
curl http://localhost:8000/health
curl http://localhost:8000/ready
curl http://localhost:8000/metrics
```

## Check Service Status

```bash
# Pod status
kubectl get pods -n verifywise-services -l app=evaluation-service

# Logs
kubectl logs -f deployment/evaluation-service -n verifywise-services

# Resource usage
kubectl top pod -n verifywise-services -l app=evaluation-service

# HPA status
kubectl get hpa evaluation-service-hpa -n verifywise-services
```

## Check RabbitMQ

```bash
# Port forward management UI
kubectl port-forward -n verifywise-services svc/rabbitmq-service 15672:15672

# Access UI: http://localhost:15672 (guest/guest)
```

## Test Event Publishing

```bash
cd verifywise-develop/EvalServer/scripts
python test-event-publishing.py consumer
```

## Test Event Subscriptions

```bash
cd verifywise-develop/EvalServer/scripts
python test-event-subscriptions.py
```

## Common Issues

### Service Not Running
```bash
kubectl get pods -n verifywise-services -l app=evaluation-service
kubectl logs -f deployment/evaluation-service -n verifywise-services
```

### RabbitMQ Connection Failed
```bash
kubectl get pods -n verifywise-services -l app=rabbitmq
kubectl get svc rabbitmq-service -n verifywise-services
```

### Events Not Published
```bash
# Check EVENT_BUS_ENABLED
kubectl get deployment evaluation-service -n verifywise-services -o yaml | grep EVENT_BUS_ENABLED

# Check logs
kubectl logs -f deployment/evaluation-service -n verifywise-services | grep "event"
```

### Auto Evaluation Not Triggered
```bash
# Check AUTO_EVALUATION_ENABLED
kubectl get deployment evaluation-service -n verifywise-services -o yaml | grep AUTO_EVALUATION_ENABLED

# Check subscriptions
kubectl logs -f deployment/evaluation-service -n verifywise-services | grep "subscription"
```

### API Gateway Routes Not Working
```bash
# Check configuration
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml

# Restart gateway
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

## Success Criteria

✅ All health endpoints return 200 OK  
✅ RabbitMQ connection established  
✅ Events published successfully  
✅ Automatic evaluation triggering works  
✅ API Gateway routes configured  
✅ Service metrics available  
✅ No errors in recent logs  

## Expected Output

```
======================================================================
VALIDATION SUMMARY
======================================================================
Tests Run: 20
Tests Passed: 20
Tests Failed: 0

✓ ALL VALIDATIONS PASSED!
```

## Files

- `scripts/validate-checkpoint.py` - Python validation script
- `scripts/validate-checkpoint.sh` - Linux/Mac shell script
- `scripts/validate-checkpoint.bat` - Windows batch script
- `TASK_31_VALIDATION_GUIDE.md` - Comprehensive guide
- `TASK_31_COMPLETE.md` - Completion document

## Related Documentation

- [Deployment Guide](DEPLOYMENT_GUIDE.md)
- [Kubernetes Quick Reference](KUBERNETES_QUICK_REFERENCE.md)
- [Event Publishing](EVENT_PUBLISHING_QUICK_REFERENCE.md)
- [Event Subscriptions](EVENT_SUBSCRIPTIONS_QUICK_REFERENCE.md)

## Next Steps

After successful validation:
1. Mark Task 31 complete in tasks.md
2. Proceed to Phase 5: Extract Model Service
3. Start Task 32: Create Model Service project structure

---

**Task**: Task 31 - Checkpoint: Validate Evaluation Service  
**Status**: ✅ COMPLETE
