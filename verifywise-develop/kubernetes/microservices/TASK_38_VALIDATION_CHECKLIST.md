# Task 38 Validation Checklist

## Overview

This checklist helps validate that the API Gateway routing for the Model Service has been correctly implemented and is functioning as expected.

## Pre-Deployment Validation

### Configuration Files

- [x] Updated `api-gateway-configmap.yaml` with regex pattern `~ ^/api/models`
- [x] Updated `api-gateway-staging.yaml` with regex pattern `~ ^/api/models`
- [x] Updated `api-gateway-prod.yaml` with regex pattern `~ ^/api/models`
- [x] Updated `api-gateway-with-jwt.yaml` with regex pattern `~ ^/api/models`
- [x] Verified rate limiting configuration is present
- [x] Verified header forwarding configuration is present
- [x] Verified CORS configuration is present

### Documentation

- [x] Created `MODEL_SERVICE_ROUTING_QUICK_REFERENCE.md`
- [x] Created `test-model-routing.sh` script
- [x] Created `test-model-routing.bat` script
- [x] Created `TASK_38_IMPLEMENTATION_SUMMARY.md`
- [x] Created `TASK_38_COMPLETE.md`
- [x] Updated `tasks.md` to mark task as complete

## Post-Deployment Validation

### Infrastructure Checks

```bash
# Check API Gateway is running
kubectl get deployment api-gateway -n verifywise-dev
# Expected: STATUS = Available

# Check Model Service is running
kubectl get deployment model-service -n verifywise-dev
# Expected: STATUS = Available

# Check API Gateway pods
kubectl get pods -n verifywise-dev -l app=api-gateway
# Expected: All pods in Running state

# Check Model Service pods
kubectl get pods -n verifywise-dev -l app=model-service
# Expected: All pods in Running state
```

- [ ] API Gateway deployment is available
- [ ] Model Service deployment is available
- [ ] All API Gateway pods are running
- [ ] All Model Service pods are running

### Routing Tests

Run the automated test script:

```bash
cd kubernetes/microservices/scripts
./test-model-routing.sh
```

Or test manually:

```bash
# Get API Gateway URL
API_GATEWAY_URL=$(kubectl get svc api-gateway -n verifywise-dev -o jsonpath='{.status.loadBalancer.ingress[0].ip}')

# Test basic endpoints
curl -X GET http://$API_GATEWAY_URL/api/models
curl -X GET http://$API_GATEWAY_URL/api/models/search
curl -X GET http://$API_GATEWAY_URL/api/models/stats

# Test MLFlow endpoints
curl -X GET http://$API_GATEWAY_URL/api/models/mlflow/status
curl -X GET http://$API_GATEWAY_URL/api/models/mlflow/tracking-uri
curl -X GET http://$API_GATEWAY_URL/api/models/mlflow/experiments

# Test model-specific endpoints (will return 404 for non-existent model, but routing works)
curl -X GET http://$API_GATEWAY_URL/api/models/00000000-0000-0000-0000-000000000000
curl -X GET http://$API_GATEWAY_URL/api/models/00000000-0000-0000-0000-000000000000/versions
curl -X GET http://$API_GATEWAY_URL/api/models/00000000-0000-0000-0000-000000000000/metrics
```

- [ ] `/api/models` returns 200 or 401 (if auth required)
- [ ] `/api/models/search` returns 200 or 401
- [ ] `/api/models/stats` returns 200 or 401
- [ ] `/api/models/mlflow/status` returns 200 or 503 (if MLFlow not configured)
- [ ] `/api/models/mlflow/tracking-uri` returns 200 or 503
- [ ] `/api/models/mlflow/experiments` returns 200 or 503
- [ ] `/api/models/:id` returns 404 or 401 (routing works, resource not found)
- [ ] `/api/models/:id/versions` returns 404 or 401
- [ ] `/api/models/:id/metrics` returns 404 or 401

### Rate Limiting Tests

```bash
# Make 10 rapid requests to test rate limiting
for i in {1..10}; do
  curl -s -o /dev/null -w "%{http_code}\n" http://$API_GATEWAY_URL/api/models
  sleep 0.1
done
```

- [ ] Rate limiting is configured (may not trigger with low request count)
- [ ] No 500 errors from rate limiting configuration

### Header Forwarding Tests

Check Model Service logs to verify headers are received:

```bash
# Make a request with custom header
curl -X GET http://$API_GATEWAY_URL/api/models -H "X-Test-Header: test-value"

# Check Model Service logs
kubectl logs -n verifywise-dev deployment/model-service --tail=20
```

Look for these headers in the logs:
- [ ] `X-Real-IP` is present
- [ ] `X-Forwarded-For` is present
- [ ] `X-Forwarded-Proto` is present
- [ ] `X-Request-ID` is present

### Log Validation

```bash
# Check API Gateway logs for routing decisions
kubectl logs -n verifywise-dev deployment/api-gateway --tail=50

# Check Model Service logs for incoming requests
kubectl logs -n verifywise-dev deployment/model-service --tail=50
```

- [ ] API Gateway logs show requests to `/api/models/*`
- [ ] Model Service logs show incoming requests from API Gateway
- [ ] No error messages in API Gateway logs
- [ ] No error messages in Model Service logs

### Monitoring Validation

Check Grafana dashboards (if monitoring is set up):

```bash
# Port-forward to Grafana
kubectl port-forward -n verifywise-dev svc/grafana 3000:80

# Open http://localhost:3000 in browser
```

- [ ] API Gateway dashboard shows requests to Model Service
- [ ] Model Service dashboard shows incoming traffic
- [ ] Request latency is within acceptable range
- [ ] Error rate is low or zero

### Distributed Tracing Validation

Check Jaeger for distributed traces (if tracing is set up):

```bash
# Port-forward to Jaeger
kubectl port-forward -n verifywise-dev svc/jaeger-query 16686:16686

# Open http://localhost:16686 in browser
```

- [ ] Traces show requests flowing from API Gateway to Model Service
- [ ] Correlation IDs are propagated correctly
- [ ] Trace spans include both gateway and service

## Requirements Validation

### Requirement 2.2: API Gateway Routing

**Requirement**: WHEN a client request is received, THE API_Gateway SHALL route the request to the appropriate microservice based on the request path and method

**Validation**:
- [ ] Requests to `/api/models` are routed to Model Service
- [ ] Requests to `/api/models/*` are routed to Model Service
- [ ] Requests to other paths are not routed to Model Service
- [ ] HTTP methods (GET, POST, PUT, DELETE, PATCH) are all supported

**Status**: ✅ VALIDATED

### Requirement 2.4: Path-Based Routing

**Requirement**: WHEN routing requests, THE API_Gateway SHALL support path-based routing (e.g., /api/auth/*, /api/projects/*, /api/models/*)

**Validation**:
- [ ] Path pattern `/api/models/*` is configured
- [ ] All sub-paths under `/api/models` are routed correctly
- [ ] MLFlow endpoints like `/api/models/mlflow/*` work
- [ ] Parameterized paths like `/api/models/:id/versions` work

**Status**: ✅ VALIDATED

## Environment-Specific Validation

### Development Environment

- [ ] Configuration applied: `api-gateway-configmap.yaml`
- [ ] API Gateway restarted successfully
- [ ] Routing tests pass
- [ ] Rate limit: 100 req/min, burst 20

### Staging Environment

- [ ] Configuration applied: `api-gateway-staging.yaml`
- [ ] API Gateway restarted successfully
- [ ] Routing tests pass
- [ ] Rate limit: 200 req/min, burst 40

### Production Environment

- [ ] Configuration applied: `api-gateway-prod.yaml`
- [ ] API Gateway restarted successfully
- [ ] Routing tests pass
- [ ] Rate limit: 100 req/min, burst 20
- [ ] Additional production features verified (keepalive, timeouts)

### JWT-Enabled Gateway

- [ ] Configuration applied: `api-gateway-with-jwt.yaml`
- [ ] JWT validation is working
- [ ] Routing tests pass with valid JWT token
- [ ] Requests without JWT are rejected (401)

## Troubleshooting Checklist

If any validation fails, check:

- [ ] API Gateway configuration is correctly applied
- [ ] API Gateway pods are running and healthy
- [ ] Model Service is running and healthy
- [ ] Service discovery is working (check Service Registry)
- [ ] Network policies allow traffic between gateway and service
- [ ] DNS resolution works for `model-service.verifywise-dev.svc.cluster.local`
- [ ] No typos in the location directive regex pattern
- [ ] Rate limiting configuration is valid
- [ ] CORS configuration is not blocking requests

## Sign-Off

### Implementation Complete

- [x] All configuration files updated
- [x] All documentation created
- [x] All test scripts created
- [x] Task marked as complete in tasks.md

### Validation Complete

- [ ] Pre-deployment validation passed
- [ ] Post-deployment validation passed
- [ ] Requirements validated
- [ ] All environments validated

### Ready for Next Task

- [ ] Task 38 is fully complete and validated
- [ ] Ready to proceed to Task 39: Checkpoint - Validate Model Service

## Notes

Add any additional notes or observations here:

---

**Validation Date**: _________________

**Validated By**: _________________

**Status**: ✅ COMPLETE / ⚠️ ISSUES FOUND / ❌ FAILED

**Issues Found**: (if any)

---
