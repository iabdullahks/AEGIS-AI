# Task 30 Validation Guide: Evaluation Service API Gateway Routing

## Overview

This guide provides step-by-step instructions for validating that the API Gateway routing for the Evaluation Service is correctly configured and operational.

## Prerequisites

Before running validation tests, ensure:

1. ✅ Kubernetes cluster is running (Minikube, Kind, or cloud provider)
2. ✅ kubectl is installed and configured
3. ✅ API Gateway is deployed to the cluster
4. ✅ Evaluation Service is deployed (optional for configuration testing)
5. ✅ Auth Service is deployed (for JWT token generation)

## Validation Steps

### Step 1: Verify Configuration Files

Check that all configuration files contain the Evaluation Service routing:

```bash
# Check development configuration
grep -A 10 "evaluations" kubernetes/microservices/infrastructure/api-gateway-configmap.yaml

# Check staging configuration
grep -A 10 "evaluations" kubernetes/microservices/infrastructure/api-gateway-staging.yaml

# Check production configuration
grep -A 10 "evaluations" kubernetes/microservices/infrastructure/api-gateway-prod.yaml

# Check JWT-enabled configuration
grep -A 10 "evaluations" kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml
```

**Expected Output**: Each file should contain routing configuration for evaluations, test-suites, and benchmarks.

### Step 2: Run Automated Test Script

#### Linux/Mac

```bash
cd kubernetes/microservices/scripts
chmod +x test-evaluation-routing.sh
./test-evaluation-routing.sh
```

#### Windows

```cmd
cd kubernetes\microservices\scripts
test-evaluation-routing.bat
```

**Expected Output**:
```
==========================================
Evaluation Service Routing Test
==========================================
Namespace: verifywise-dev

[PASS] Namespace verifywise-dev exists
[PASS] API Gateway is running (2/2 pods)
[PASS] Evaluation Service is running (1/1 pods)
[PASS] Evaluation Service exists
[PASS] API Gateway ConfigMap exists
[PASS] Evaluations route configured
[PASS] Test-suites route configured
[PASS] Benchmarks route configured
[PASS] Evaluation Service upstream configured
[PASS] Proxy pass to Evaluation Service configured
[PASS] API Gateway health check passed

==========================================
All routing configuration tests passed!
==========================================
```

### Step 3: Manual Configuration Verification

#### 3.1 Check Namespace

```bash
kubectl get namespace verifywise-dev
```

**Expected**: Namespace should exist.

#### 3.2 Check API Gateway Deployment

```bash
kubectl get deployment api-gateway -n verifywise-dev
kubectl get pods -n verifywise-dev -l app=api-gateway
```

**Expected**: Deployment should exist with all pods running.

#### 3.3 Check ConfigMap

```bash
kubectl get configmap api-gateway-config -n verifywise-dev
```

**Expected**: ConfigMap should exist.

#### 3.4 Verify Routing Configuration

```bash
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep -A 20 "evaluations"
```

**Expected Output** should include:
```yaml
location ~ ^/api/(evaluations|test-suites|benchmarks) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://evaluation_service;
    ...
}
```

#### 3.5 Check Evaluation Service

```bash
kubectl get deployment evaluation-service -n verifywise-dev
kubectl get service evaluation-service -n verifywise-dev
```

**Expected**: Service should exist and be accessible within the cluster.

### Step 4: Test API Gateway Health

```bash
# Get API Gateway endpoint
kubectl get service api-gateway -n verifywise-dev

# Port forward for local testing
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80

# Test health endpoint (in another terminal)
curl http://localhost:8080/health
```

**Expected Output**: `healthy`

### Step 5: Test Evaluation Service Routing

#### 5.1 Get JWT Token

```bash
# Login to get token
TOKEN=$(curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}' \
  | jq -r '.accessToken')

echo "Token: $TOKEN"
```

**Expected**: Should receive a valid JWT token.

#### 5.2 Test Evaluations Endpoint

```bash
curl -X GET http://localhost:8080/api/evaluations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Expected**: 
- If Evaluation Service is running: JSON response with evaluations data
- If Evaluation Service is not running: 502 Bad Gateway (expected)
- If route is not configured: 404 Not Found (indicates routing issue)

#### 5.3 Test Test-Suites Endpoint

```bash
curl -X GET http://localhost:8080/api/test-suites \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Expected**: Similar to evaluations endpoint.

#### 5.4 Test Benchmarks Endpoint

```bash
curl -X GET http://localhost:8080/api/benchmarks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

**Expected**: Similar to evaluations endpoint.

### Step 6: Verify Request Headers

Check that the API Gateway forwards the correct headers:

```bash
# Check API Gateway logs
kubectl logs -n verifywise-dev -l app=api-gateway --tail=50

# Look for log entries showing:
# - X-Request-ID
# - X-Forwarded-For
# - X-User-ID (if JWT gateway)
```

### Step 7: Test Rate Limiting

```bash
# Send multiple requests quickly
for i in {1..25}; do
  curl -X GET http://localhost:8080/api/evaluations \
    -H "Authorization: Bearer $TOKEN" \
    -w "\nStatus: %{http_code}\n"
done
```

**Expected**: 
- First 20 requests should succeed (200 OK)
- Requests beyond burst limit should be rate limited (429 Too Many Requests)

### Step 8: Test Timeout Configuration

```bash
# Check timeout values in ConfigMap
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep -A 3 "timeout"
```

**Expected Output**:
```yaml
proxy_connect_timeout 5s;
proxy_send_timeout 60s;
proxy_read_timeout 60s;
```

## Validation Checklist

Use this checklist to ensure all aspects are validated:

### Configuration
- [ ] Development environment configuration verified
- [ ] Staging environment configuration verified
- [ ] Production environment configuration verified
- [ ] JWT-enabled gateway configuration verified

### Routes
- [ ] `/api/evaluations/*` route configured
- [ ] `/api/test-suites/*` route configured
- [ ] `/api/benchmarks/*` route configured

### Infrastructure
- [ ] Namespace exists
- [ ] API Gateway deployment is running
- [ ] API Gateway service is accessible
- [ ] ConfigMap is applied
- [ ] Evaluation Service is deployed (if testing end-to-end)

### Functionality
- [ ] Health endpoint responds
- [ ] Routes return appropriate responses
- [ ] JWT authentication works (if JWT gateway)
- [ ] Request headers are forwarded correctly
- [ ] Rate limiting is enforced
- [ ] Timeouts are configured correctly

### Documentation
- [ ] Quick reference guide created
- [ ] Test scripts created and executable
- [ ] Implementation summary documented
- [ ] Completion document created

## Troubleshooting

### Issue: Namespace not found

**Solution**:
```bash
# Create namespace
kubectl create namespace verifywise-dev
```

### Issue: API Gateway not deployed

**Solution**:
```bash
# Deploy API Gateway
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
```

### Issue: ConfigMap not applied

**Solution**:
```bash
# Apply ConfigMap
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml

# Restart API Gateway to pick up changes
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

### Issue: 404 Not Found

**Possible Causes**:
1. Route not configured in ConfigMap
2. ConfigMap not applied
3. API Gateway not restarted after ConfigMap update

**Solution**:
```bash
# Verify route in ConfigMap
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep evaluations

# If missing, apply ConfigMap and restart
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

### Issue: 502 Bad Gateway

**Possible Causes**:
1. Evaluation Service not running
2. Service name mismatch
3. Service not accessible

**Solution**:
```bash
# Check Evaluation Service
kubectl get pods -n verifywise-dev -l app=evaluation-service
kubectl get service evaluation-service -n verifywise-dev

# Check service logs
kubectl logs -n verifywise-dev -l app=evaluation-service
```

### Issue: 504 Gateway Timeout

**Possible Causes**:
1. Evaluation taking too long
2. Timeout values too low
3. Service performance issues

**Solution**:
```bash
# Check timeout configuration
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep timeout

# Increase timeouts if needed (edit ConfigMap)
# Then restart API Gateway
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

### Issue: 401 Unauthorized

**Possible Causes**:
1. Invalid JWT token
2. Token expired
3. JWT validation not configured

**Solution**:
```bash
# Get a fresh token
TOKEN=$(curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}' \
  | jq -r '.accessToken')

# Use the new token in requests
```

### Issue: 429 Too Many Requests

**Expected Behavior**: This indicates rate limiting is working correctly.

**Solution**: Wait for the rate limit window to reset (1 minute) or adjust rate limits in ConfigMap if needed.

## Success Criteria

Task 30 is considered successfully validated when:

✅ All configuration files contain Evaluation Service routing  
✅ Automated test script passes all checks  
✅ API Gateway is running and healthy  
✅ ConfigMap is applied with correct routing  
✅ Routes respond appropriately (200 OK or 502 if service not deployed)  
✅ JWT authentication works (if JWT gateway)  
✅ Rate limiting is enforced  
✅ Timeouts are configured correctly  
✅ Documentation is complete  

## Next Steps

After successful validation:

1. ✅ Mark Task 30 as complete
2. ⏭️ Proceed to Task 31: Checkpoint - Validate Evaluation Service
3. 📝 Document any issues or improvements needed
4. 🚀 Continue with Phase 4 implementation

## Related Documentation

- [Evaluation Service Routing Quick Reference](./EVALUATION_SERVICE_ROUTING_QUICK_REFERENCE.md)
- [Task 30 Implementation Summary](./TASK_30_IMPLEMENTATION_SUMMARY.md)
- [Task 30 Complete](./TASK_30_COMPLETE.md)
- [API Gateway Deployment Guide](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Evaluation Service Deployment Guide](../EvalServer/DEPLOYMENT_GUIDE.md)

## Conclusion

This validation guide provides comprehensive steps to verify that the API Gateway routing for the Evaluation Service is correctly configured and operational. Follow the steps in order and use the troubleshooting section if you encounter any issues.

For automated validation, use the provided test scripts:
- Linux/Mac: `scripts/test-evaluation-routing.sh`
- Windows: `scripts/test-evaluation-routing.bat`
