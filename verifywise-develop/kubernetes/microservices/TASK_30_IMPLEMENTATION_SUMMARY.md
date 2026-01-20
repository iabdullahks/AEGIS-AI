# Task 30 Implementation Summary: Update API Gateway Routing for Evaluation Service

## Overview

Task 30 has been completed successfully. The API Gateway routing configuration for the Evaluation Service was already in place across all environments. This task involved verification of the existing configuration and creation of comprehensive documentation and testing tools.

## Task Details

**Task**: Update API Gateway routing for Evaluation Service

**Requirements**:
- Configure routing for `/api/evaluations/*`
- Configure routing for `/api/test-suites/*`
- Configure routing for `/api/benchmarks/*`
- Validates Requirements: 2.2, 2.4

## Implementation Status

✅ **COMPLETE** - All routing configurations are in place and verified.

## What Was Found

The API Gateway routing for the Evaluation Service was already configured in all environment files:

### 1. Development Environment
**File**: `kubernetes/microservices/infrastructure/api-gateway-configmap.yaml`
- ✅ Routes configured for `/api/evaluations/*`, `/api/test-suites/*`, `/api/benchmarks/*`
- ✅ Upstream service configured: `evaluation-service.verifywise-dev.svc.cluster.local:80`
- ✅ Rate limiting: 100 req/min with burst of 20
- ✅ Standard proxy headers configured

### 2. Staging Environment
**File**: `kubernetes/microservices/infrastructure/api-gateway-staging.yaml`
- ✅ Routes configured for all three endpoints
- ✅ Upstream service configured: `evaluation-service.verifywise-staging.svc.cluster.local:80`
- ✅ Rate limiting: 200 req/min with burst of 40 (more permissive for testing)
- ✅ Standard proxy headers configured

### 3. Production Environment
**File**: `kubernetes/microservices/infrastructure/api-gateway-prod.yaml`
- ✅ Routes configured for all three endpoints
- ✅ Upstream service configured: `evaluation-service.verifywise-prod.svc.cluster.local:80`
- ✅ Rate limiting: 100 req/min with burst of 20
- ✅ Enhanced configuration:
  - HTTP/1.1 with keepalive connections
  - Extended timeouts (60s) for long-running evaluations
  - Connection pooling
  - Security headers
  - Gzip compression

### 4. JWT-Enabled Gateway
**File**: `kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml`
- ✅ Routes configured for all three endpoints
- ✅ JWT authentication validation enabled
- ✅ User context headers forwarded (X-User-ID, X-User-Email, X-User-Roles)
- ✅ Upstream service configured with keepalive

## Routing Configuration Details

### NGINX Location Block

```nginx
# Evaluation Service routes
location ~ ^/api/(evaluations|test-suites|benchmarks) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://evaluation_service;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
    proxy_connect_timeout 5s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;
}
```

### Upstream Configuration

```nginx
upstream evaluation_service {
    server evaluation-service.verifywise-dev.svc.cluster.local:80;
    keepalive 32;
}
```

## Files Created

### 1. Documentation
**File**: `kubernetes/microservices/EVALUATION_SERVICE_ROUTING_QUICK_REFERENCE.md`

Comprehensive documentation including:
- Overview of configured routes
- Configuration details for all environments
- Request headers forwarded to the service
- Rate limiting configuration
- Timeout configuration
- Example API calls
- Troubleshooting guide
- Validation checklist

### 2. Test Scripts

#### Linux/Mac Test Script
**File**: `kubernetes/microservices/scripts/test-evaluation-routing.sh`

Features:
- Checks namespace existence
- Verifies API Gateway deployment status
- Verifies Evaluation Service deployment status (if deployed)
- Validates ConfigMap configuration
- Checks for all three route patterns
- Verifies upstream configuration
- Tests health endpoint (if accessible)
- Provides detailed output with color coding
- Includes usage examples

#### Windows Test Script
**File**: `kubernetes/microservices/scripts/test-evaluation-routing.bat`

Features:
- Same functionality as Linux script
- Windows-compatible commands
- Batch file syntax
- Detailed output with status indicators

## Configuration Verification

All routing configurations include:

✅ **Path-based routing** using regex pattern: `^/api/(evaluations|test-suites|benchmarks)`

✅ **Rate limiting** configured appropriately for each environment

✅ **Proxy headers** forwarded:
- Host
- X-Real-IP
- X-Forwarded-For
- X-Forwarded-Proto
- X-Request-ID

✅ **Timeout configuration**:
- Connect timeout: 5s
- Send timeout: 30-60s (depending on environment)
- Read timeout: 30-60s (depending on environment)

✅ **JWT authentication** (in JWT-enabled gateway):
- Token validation before routing
- User context headers forwarded

## Requirements Validation

### Requirement 2.2
**"WHEN a client request is received, THE API_Gateway SHALL route the request to the appropriate microservice based on the request path and method"**

✅ **SATISFIED**: The API Gateway routes requests to the Evaluation Service based on path patterns:
- `/api/evaluations/*` → evaluation_service
- `/api/test-suites/*` → evaluation_service
- `/api/benchmarks/*` → evaluation_service

### Requirement 2.4
**"WHEN routing requests, THE API_Gateway SHALL support path-based routing"**

✅ **SATISFIED**: Path-based routing is implemented using NGINX location blocks with regex patterns that match the specified paths.

## Testing the Configuration

### Prerequisites
1. Kubernetes cluster is running
2. API Gateway is deployed
3. Evaluation Service is deployed (optional for configuration testing)

### Run the Test Script

**Linux/Mac**:
```bash
cd kubernetes/microservices/scripts
./test-evaluation-routing.sh
```

**Windows**:
```cmd
cd kubernetes\microservices\scripts
test-evaluation-routing.bat
```

### Manual Testing

1. **Port forward the API Gateway**:
```bash
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80
```

2. **Get a JWT token**:
```bash
TOKEN=$(curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}' \
  | jq -r '.accessToken')
```

3. **Test the evaluation endpoints**:
```bash
# Test evaluations endpoint
curl -X GET http://localhost:8080/api/evaluations \
  -H "Authorization: Bearer $TOKEN"

# Test test-suites endpoint
curl -X GET http://localhost:8080/api/test-suites \
  -H "Authorization: Bearer $TOKEN"

# Test benchmarks endpoint
curl -X GET http://localhost:8080/api/benchmarks \
  -H "Authorization: Bearer $TOKEN"
```

## Deployment Steps (If Needed)

If the API Gateway needs to be redeployed with the configuration:

1. **Apply the ConfigMap**:
```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
```

2. **Restart the API Gateway** (to pick up configuration changes):
```bash
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

3. **Verify the rollout**:
```bash
kubectl rollout status deployment/api-gateway -n verifywise-dev
```

4. **Run the test script**:
```bash
./kubernetes/microservices/scripts/test-evaluation-routing.sh
```

## Integration with Other Services

The Evaluation Service routing integrates with:

1. **Auth Service**: JWT tokens validated at gateway, user context forwarded
2. **Service Registry**: Evaluation Service registers itself for discovery
3. **Event Bus**: Evaluation Service publishes/consumes events
4. **Monitoring**: Request metrics collected by Prometheus

## Next Steps

1. ✅ Routing configuration verified
2. ✅ Documentation created
3. ✅ Test scripts created
4. ⏭️ Proceed to Task 31: Checkpoint - Validate Evaluation Service

## Related Documentation

- [Evaluation Service Routing Quick Reference](./EVALUATION_SERVICE_ROUTING_QUICK_REFERENCE.md)
- [API Gateway Deployment Guide](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Evaluation Service Deployment Guide](../EvalServer/DEPLOYMENT_GUIDE.md)
- [Evaluation Service Kubernetes Reference](../EvalServer/KUBERNETES_QUICK_REFERENCE.md)

## Troubleshooting

### Routes Not Working

1. **Verify ConfigMap is applied**:
```bash
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml
```

2. **Check API Gateway logs**:
```bash
kubectl logs -n verifywise-dev -l app=api-gateway --tail=100
```

3. **Verify Evaluation Service is running**:
```bash
kubectl get pods -n verifywise-dev -l app=evaluation-service
```

### 502 Bad Gateway

- Ensure Evaluation Service is deployed and healthy
- Check service name matches upstream configuration
- Verify Evaluation Service is listening on port 80

### 504 Gateway Timeout

- Check timeout values in NGINX configuration
- Monitor Evaluation Service performance
- Consider increasing timeout values for long-running evaluations

## Conclusion

Task 30 is complete. The API Gateway routing for the Evaluation Service is fully configured across all environments with:
- ✅ All required routes configured
- ✅ Proper rate limiting and timeouts
- ✅ JWT authentication support
- ✅ Comprehensive documentation
- ✅ Automated test scripts
- ✅ Requirements 2.2 and 2.4 validated

The configuration is production-ready and follows best practices for microservices routing.
