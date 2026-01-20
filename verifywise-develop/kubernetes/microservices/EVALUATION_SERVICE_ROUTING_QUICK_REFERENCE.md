# Evaluation Service API Gateway Routing - Quick Reference

## Overview

This document provides a quick reference for the API Gateway routing configuration for the Evaluation Service. The routing has been configured across all environments (dev, staging, production) and includes JWT authentication support.

## Configured Routes

The following routes have been configured to route to the Evaluation Service:

| Route Pattern | Description | Service |
|--------------|-------------|---------|
| `/api/evaluations/*` | All evaluation-related endpoints | evaluation-service |
| `/api/test-suites/*` | Test suite management endpoints | evaluation-service |
| `/api/benchmarks/*` | Benchmark execution endpoints | evaluation-service |

## Configuration Files

The routing configuration has been implemented in the following files:

### Development Environment
- **File**: `kubernetes/microservices/infrastructure/api-gateway-configmap.yaml`
- **Namespace**: `verifywise-dev`
- **Rate Limit**: 100 requests/minute with burst of 20
- **Upstream**: `evaluation-service.verifywise-dev.svc.cluster.local:80`

### Staging Environment
- **File**: `kubernetes/microservices/infrastructure/api-gateway-staging.yaml`
- **Namespace**: `verifywise-staging`
- **Rate Limit**: 200 requests/minute with burst of 40
- **Upstream**: `evaluation-service.verifywise-staging.svc.cluster.local:80`

### Production Environment
- **File**: `kubernetes/microservices/infrastructure/api-gateway-prod.yaml`
- **Namespace**: `verifywise-prod`
- **Rate Limit**: 100 requests/minute with burst of 20
- **Upstream**: `evaluation-service.verifywise-prod.svc.cluster.local:80`
- **Additional Features**:
  - HTTP/1.1 with keepalive connections
  - Extended timeouts (60s read/send for long-running evaluations)
  - Connection pooling with keepalive

### JWT-Enabled Gateway
- **File**: `kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml`
- **Namespace**: `verifywise-dev`
- **Authentication**: JWT token validation required
- **User Context**: Forwards X-User-ID, X-User-Email, X-User-Roles headers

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

### JWT-Protected Routing

```nginx
# Evaluation Service routes with JWT validation
location ~ ^/api/(evaluations|test-suites|benchmarks) {
    limit_req zone=api_limit burst=20 nodelay;
    
    # JWT validation
    access_by_lua_block {
        local jwt_validator = require "api-gateway-jwt-validation"
        jwt_validator.validate()
    }
    
    proxy_pass http://evaluation_service;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
    proxy_set_header X-User-ID $http_x_user_id;
    proxy_set_header X-User-Email $http_x_user_email;
    proxy_set_header X-User-Roles $http_x_user_roles;
}
```

## Request Headers

The API Gateway forwards the following headers to the Evaluation Service:

### Standard Headers
- `Host`: Original host header
- `X-Real-IP`: Client's real IP address
- `X-Forwarded-For`: Proxy chain
- `X-Forwarded-Proto`: Original protocol (http/https)
- `X-Request-ID`: Unique request identifier for tracing

### Authentication Headers (JWT-enabled gateway)
- `X-User-ID`: Authenticated user's ID
- `X-User-Email`: Authenticated user's email
- `X-User-Roles`: User's roles (JSON array)

## Rate Limiting

### Development
- **Zone**: `api_limit`
- **Rate**: 100 requests/minute
- **Burst**: 20 requests
- **Behavior**: No delay (nodelay)

### Staging
- **Zone**: `api_limit`
- **Rate**: 200 requests/minute
- **Burst**: 40 requests
- **Behavior**: No delay (nodelay)

### Production
- **Zone**: `api_limit`
- **Rate**: 100 requests/minute
- **Burst**: 20 requests
- **Behavior**: No delay (nodelay)

## Timeout Configuration

### Development/Staging
- **Connect Timeout**: 5 seconds
- **Send Timeout**: 30 seconds
- **Read Timeout**: 30 seconds

### Production
- **Connect Timeout**: 5 seconds
- **Send Timeout**: 60 seconds (extended for long-running evaluations)
- **Read Timeout**: 60 seconds (extended for long-running evaluations)

## Example API Calls

### Create Evaluation
```bash
curl -X POST http://api-gateway/api/evaluations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "modelId": "model-123",
    "testSuiteId": "suite-456"
  }'
```

### Get Evaluation Results
```bash
curl -X GET http://api-gateway/api/evaluations/eval-789 \
  -H "Authorization: Bearer <token>"
```

### List Test Suites
```bash
curl -X GET http://api-gateway/api/test-suites \
  -H "Authorization: Bearer <token>"
```

### Run Benchmark
```bash
curl -X POST http://api-gateway/api/benchmarks/bench-123/run \
  -H "Authorization: Bearer <token>"
```

## Testing the Routing

### Test Script Location
- `kubernetes/microservices/scripts/test-evaluation-routing.sh`
- `kubernetes/microservices/scripts/test-evaluation-routing.bat`

### Manual Testing

1. **Check API Gateway is running**:
```bash
kubectl get pods -n verifywise-dev -l app=api-gateway
```

2. **Test health endpoint**:
```bash
curl http://<api-gateway-ip>/health
```

3. **Test evaluation routing** (requires authentication):
```bash
# Get a JWT token first
TOKEN=$(curl -X POST http://<api-gateway-ip>/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}' \
  | jq -r '.accessToken')

# Test evaluations endpoint
curl -X GET http://<api-gateway-ip>/api/evaluations \
  -H "Authorization: Bearer $TOKEN"
```

## Troubleshooting

### Route Not Working

1. **Check ConfigMap is applied**:
```bash
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml
```

2. **Verify routing configuration**:
```bash
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep -A 10 "evaluations"
```

3. **Check API Gateway logs**:
```bash
kubectl logs -n verifywise-dev -l app=api-gateway --tail=100
```

4. **Verify Evaluation Service is running**:
```bash
kubectl get pods -n verifywise-dev -l app=evaluation-service
kubectl get svc -n verifywise-dev evaluation-service
```

### 502 Bad Gateway

- Check if Evaluation Service is running and healthy
- Verify service name and port in upstream configuration
- Check Evaluation Service logs for errors

### 504 Gateway Timeout

- Increase timeout values in NGINX configuration
- Check if evaluation is taking longer than expected
- Monitor Evaluation Service performance

### Rate Limiting Issues

- Check rate limit configuration in NGINX
- Adjust burst values if needed
- Monitor rate limit logs in API Gateway

## Validation Checklist

- [x] Routes configured in dev environment
- [x] Routes configured in staging environment
- [x] Routes configured in production environment
- [x] JWT authentication configured
- [x] Rate limiting configured
- [x] Timeout values set appropriately
- [x] Request headers forwarded correctly
- [x] User context headers forwarded (JWT gateway)
- [x] Upstream service configured
- [x] Health checks configured

## Requirements Validation

This implementation satisfies the following requirements:

- **Requirement 2.2**: API Gateway routes requests to appropriate microservices based on path
- **Requirement 2.4**: API Gateway supports path-based routing for `/api/evaluations/*`, `/api/test-suites/*`, `/api/benchmarks/*`

## Related Documentation

- [API Gateway Deployment Guide](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Evaluation Service Deployment Guide](../EvalServer/DEPLOYMENT_GUIDE.md)
- [Evaluation Service Kubernetes Reference](../EvalServer/KUBERNETES_QUICK_REFERENCE.md)

## Next Steps

1. Deploy the updated API Gateway configuration:
```bash
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml
```

2. Restart API Gateway pods to pick up the new configuration:
```bash
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

3. Run the routing tests:
```bash
./kubernetes/microservices/scripts/test-evaluation-routing.sh
```

4. Monitor the API Gateway logs to verify routing is working:
```bash
kubectl logs -n verifywise-dev -l app=api-gateway -f
```
