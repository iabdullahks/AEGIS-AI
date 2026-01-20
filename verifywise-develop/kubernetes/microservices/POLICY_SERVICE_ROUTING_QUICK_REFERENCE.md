# Policy Service Routing - Quick Reference

## Overview

The API Gateway routes Policy Service requests to the Policy Service microservice. This document provides a quick reference for testing and validating the routing configuration.

## Routing Configuration

### Endpoints Routed to Policy Service

| Path Pattern | Service | Description |
|-------------|---------|-------------|
| `/api/policies/*` | policy-service | Policy management endpoints |
| `/api/policy-templates/*` | policy-service | Policy template library endpoints |
| `/api/compliance-frameworks/*` | policy-service | Compliance framework mapping endpoints |

### NGINX Configuration

```nginx
# Policy Service routes
location ~ ^/api/(policies|policy-templates|compliance-frameworks) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://policy_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

## Testing

### Quick Test Commands

```bash
# Test /api/policies endpoint
curl http://localhost:8080/api/policies

# Test /api/policy-templates endpoint
curl http://localhost:8080/api/policy-templates

# Test /api/compliance-frameworks endpoint
curl http://localhost:8080/api/compliance-frameworks

# Test specific policy
curl http://localhost:8080/api/policies/123

# Test specific policy template
curl http://localhost:8080/api/policy-templates/456

# Test specific compliance framework
curl http://localhost:8080/api/compliance-frameworks/789
```

### Run Automated Tests

**Linux/Mac:**
```bash
cd verifywise-develop/kubernetes/microservices/scripts
chmod +x test-policy-routing.sh
./test-policy-routing.sh
```

**Windows:**
```cmd
cd verifywise-develop\kubernetes\microservices\scripts
test-policy-routing.bat
```

## Validation Checklist

- [ ] API Gateway pod is running
- [ ] Policy Service pod is running
- [ ] Both services are ready
- [ ] `/api/policies` routes correctly
- [ ] `/api/policy-templates` routes correctly
- [ ] `/api/compliance-frameworks` routes correctly
- [ ] Specific resource endpoints route correctly
- [ ] NGINX configuration is correct
- [ ] Correlation IDs are propagated
- [ ] Rate limiting is applied

## Expected HTTP Status Codes

| Status Code | Meaning | Expected When |
|------------|---------|---------------|
| 200 | Success | Valid request with proper authentication |
| 401 | Unauthorized | Missing or invalid authentication token |
| 403 | Forbidden | Valid token but insufficient permissions |
| 404 | Not Found | Resource does not exist |
| 429 | Too Many Requests | Rate limit exceeded |

## Troubleshooting

### Issue: 404 Not Found

**Possible Causes:**
- API Gateway not configured correctly
- Policy Service not registered
- NGINX configuration not reloaded

**Solution:**
```bash
# Check API Gateway configuration
kubectl get configmap api-gateway-config -n verifywise-dev -o yaml

# Reload NGINX configuration
kubectl rollout restart deployment/api-gateway -n verifywise-dev

# Verify Policy Service is registered
kubectl get svc policy-service -n verifywise-dev
```

### Issue: 502 Bad Gateway

**Possible Causes:**
- Policy Service is not running
- Policy Service is not ready
- Network connectivity issues

**Solution:**
```bash
# Check Policy Service status
kubectl get pods -n verifywise-dev -l app=policy-service

# Check Policy Service logs
kubectl logs -n verifywise-dev -l app=policy-service --tail=50

# Restart Policy Service
kubectl rollout restart deployment/policy-service -n verifywise-dev
```

### Issue: 503 Service Unavailable

**Possible Causes:**
- No healthy Policy Service pods
- All pods are terminating

**Solution:**
```bash
# Check pod health
kubectl describe pods -n verifywise-dev -l app=policy-service

# Check readiness probes
kubectl get pods -n verifywise-dev -l app=policy-service -o jsonpath='{.items[*].status.conditions[?(@.type=="Ready")].status}'
```

## Monitoring

### Check API Gateway Logs

```bash
# View API Gateway logs
kubectl logs -n verifywise-dev -l app=api-gateway --tail=100

# Follow API Gateway logs
kubectl logs -n verifywise-dev -l app=api-gateway -f

# Filter for Policy Service requests
kubectl logs -n verifywise-dev -l app=api-gateway | grep "/api/policies"
```

### Check Policy Service Logs

```bash
# View Policy Service logs
kubectl logs -n verifywise-dev -l app=policy-service --tail=100

# Follow Policy Service logs
kubectl logs -n verifywise-dev -l app=policy-service -f
```

### Check Metrics

```bash
# Check request count
kubectl exec -n verifywise-dev -it $(kubectl get pod -n verifywise-dev -l app=api-gateway -o jsonpath='{.items[0].metadata.name}') -- curl -s http://localhost:9090/metrics | grep policy_service

# Check response times
kubectl exec -n verifywise-dev -it $(kubectl get pod -n verifywise-dev -l app=api-gateway -o jsonpath='{.items[0].metadata.name}') -- curl -s http://localhost:9090/metrics | grep request_duration
```

## Rate Limiting

The Policy Service endpoints use the `api_limit` zone with:
- Rate: 100 requests per minute
- Burst: 20 requests
- Behavior: nodelay (reject immediately when limit exceeded)

### Test Rate Limiting

```bash
# Send multiple requests quickly
for i in {1..25}; do
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/policies
done
```

Expected: First 20 requests succeed (200/401/403), remaining requests return 429.

## CORS Configuration

All Policy Service endpoints support CORS with:
- Allowed Origins: `*`
- Allowed Methods: `GET, POST, PUT, DELETE, OPTIONS`
- Allowed Headers: `Authorization, Content-Type, X-Requested-With`
- Max Age: 1728000 seconds (20 days)

### Test CORS

```bash
# Test preflight request
curl -X OPTIONS http://localhost:8080/api/policies \
  -H "Origin: http://example.com" \
  -H "Access-Control-Request-Method: POST" \
  -v
```

## Requirements Validation

This routing configuration validates:
- **Requirement 2.2**: API Gateway routes requests to appropriate microservices based on path
- **Requirement 2.4**: API Gateway supports path-based routing

## Next Steps

1. Test with authentication tokens
2. Test POST/PUT/DELETE operations
3. Monitor logs for routing issues
4. Verify rate limiting behavior
5. Test with high load
6. Validate correlation ID propagation
7. Test error handling scenarios

## Related Documentation

- [API Gateway Deployment Guide](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Policy Service Deployment Guide](../services/policy-service/DEPLOYMENT_GUIDE.md)
- [Infrastructure Integration](../services/policy-service/INFRASTRUCTURE_INTEGRATION.md)
- [Monitoring Quick Reference](./MONITORING_QUICK_REFERENCE.md)
