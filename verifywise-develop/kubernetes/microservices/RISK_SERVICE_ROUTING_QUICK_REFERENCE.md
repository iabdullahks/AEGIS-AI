# Risk Service Routing - Quick Reference

## Overview

This document provides a quick reference for the Risk Service routing configuration in the API Gateway. The API Gateway routes all `/api/risks/*` and `/api/vendors/*` requests to the Risk Service.

## Routing Configuration

### Routes

| Path Pattern | Target Service | Rate Limit | Description |
|-------------|----------------|------------|-------------|
| `/api/risks/*` | risk-service | 100 req/min | Risk management endpoints |
| `/api/vendors/*` | risk-service | 100 req/min | Vendor risk management endpoints |

### Endpoints Routed to Risk Service

#### Risk Management
- `GET /api/risks` - List all risks
- `POST /api/risks` - Create a new risk
- `GET /api/risks/:id` - Get risk by ID
- `PUT /api/risks/:id` - Update risk
- `DELETE /api/risks/:id` - Delete risk
- `GET /api/risks/:id/mitigations` - Get risk mitigations
- `POST /api/risks/:id/mitigations` - Create risk mitigation

#### Vendor Management
- `GET /api/vendors` - List all vendors
- `POST /api/vendors` - Create a new vendor
- `GET /api/vendors/:id` - Get vendor by ID
- `PUT /api/vendors/:id` - Update vendor
- `DELETE /api/vendors/:id` - Delete vendor
- `GET /api/vendors/:id/risks` - Get vendor risks
- `POST /api/vendors/:id/risks` - Create vendor risk

## Configuration Files

### Development Environment
**File:** `kubernetes/microservices/infrastructure/api-gateway-configmap.yaml`

```yaml
# Risk Service routes
location ~ ^/api/(risks|vendors) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://risk_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

### Staging Environment
**File:** `kubernetes/microservices/infrastructure/api-gateway-staging.yaml`

```yaml
# Risk Service routes
location ~ ^/api/(risks|vendors) {
    limit_req zone=api_limit burst=40 nodelay;
    proxy_pass http://risk_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

### Production Environment
**File:** `kubernetes/microservices/infrastructure/api-gateway-prod.yaml`

```yaml
# Risk Service routes
location ~ ^/api/(risks|vendors) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://risk_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

### JWT-Enabled Gateway
**File:** `kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml`

```yaml
# Risk Service routes with JWT validation
location ~ ^/api/(risks|vendors) {
    limit_req zone=api_limit burst=20 nodelay;
    
    # JWT validation
    auth_jwt "VerifyWise API";
    auth_jwt_key_file /etc/nginx/jwt/public.key;
    
    # Forward JWT token to service
    proxy_set_header Authorization $http_authorization;
    
    proxy_pass http://risk_service;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID $request_id;
}
```

## Upstream Configuration

The Risk Service upstream is configured in all API Gateway configurations:

```yaml
upstream risk_service {
    server risk-service.verifywise-dev.svc.cluster.local:80;
}
```

For production:
```yaml
upstream risk_service {
    server risk-service.verifywise-prod.svc.cluster.local:80;
}
```

## Testing

### Quick Test

```bash
# Test /api/risks endpoint
curl http://localhost:8080/api/risks

# Test /api/vendors endpoint
curl http://localhost:8080/api/vendors

# Test specific risk
curl http://localhost:8080/api/risks/123

# Test specific vendor
curl http://localhost:8080/api/vendors/456
```

### Comprehensive Test

Run the automated test script:

```bash
# Linux/Mac
./kubernetes/microservices/scripts/test-risk-routing.sh

# Windows
kubernetes\microservices\scripts\test-risk-routing.bat
```

### Manual Verification

1. **Check API Gateway is running:**
   ```bash
   kubectl get pods -n verifywise-dev -l app=api-gateway
   ```

2. **Check Risk Service is running:**
   ```bash
   kubectl get pods -n verifywise-dev -l app=risk-service
   ```

3. **Port forward API Gateway:**
   ```bash
   kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80
   ```

4. **Test routing:**
   ```bash
   curl http://localhost:8080/api/risks
   curl http://localhost:8080/api/vendors
   ```

5. **Check NGINX logs:**
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway -f
   ```

## Rate Limiting

### Configuration

- **Zone:** `api_limit`
- **Rate:** 100 requests per minute per IP
- **Burst:** 20 requests (dev/prod), 40 requests (staging)
- **Behavior:** `nodelay` - reject excess requests immediately

### Testing Rate Limits

```bash
# Send multiple requests quickly
for i in {1..150}; do
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/risks
done
```

Expected behavior:
- First 120 requests (100 + 20 burst): HTTP 200/401/403
- Remaining requests: HTTP 429 (Too Many Requests)

## Headers Forwarded

The API Gateway forwards the following headers to the Risk Service:

| Header | Description |
|--------|-------------|
| `Host` | Original host header |
| `X-Real-IP` | Client's real IP address |
| `X-Forwarded-For` | Chain of proxy IPs |
| `X-Forwarded-Proto` | Original protocol (http/https) |
| `X-Request-ID` | Correlation ID for distributed tracing |
| `Authorization` | JWT token (if present) |

## CORS Configuration

CORS is handled at the API Gateway level:

```yaml
add_header 'Access-Control-Allow-Origin' '*' always;
add_header 'Access-Control-Allow-Methods' 'GET, POST, PUT, DELETE, OPTIONS' always;
add_header 'Access-Control-Allow-Headers' 'Authorization, Content-Type, X-Requested-With' always;
add_header 'Access-Control-Max-Age' 1728000 always;
```

## Troubleshooting

### Issue: 404 Not Found

**Possible causes:**
1. Risk Service is not running
2. Service name mismatch in upstream configuration
3. NGINX configuration not reloaded

**Solution:**
```bash
# Check Risk Service
kubectl get pods -n verifywise-dev -l app=risk-service

# Check service
kubectl get svc -n verifywise-dev risk-service

# Reload API Gateway
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

### Issue: 502 Bad Gateway

**Possible causes:**
1. Risk Service is not healthy
2. Risk Service is not listening on correct port
3. Network policy blocking traffic

**Solution:**
```bash
# Check Risk Service health
kubectl exec -n verifywise-dev <risk-pod> -- curl http://localhost:3000/health

# Check Risk Service logs
kubectl logs -n verifywise-dev -l app=risk-service

# Check network policies
kubectl get networkpolicies -n verifywise-dev
```

### Issue: 503 Service Unavailable

**Possible causes:**
1. No Risk Service pods are ready
2. All Risk Service pods are failing health checks

**Solution:**
```bash
# Check pod status
kubectl get pods -n verifywise-dev -l app=risk-service

# Check pod events
kubectl describe pod -n verifywise-dev <risk-pod>

# Check readiness probe
kubectl logs -n verifywise-dev <risk-pod>
```

### Issue: 429 Too Many Requests

**Possible causes:**
1. Rate limit exceeded
2. Burst limit exceeded

**Solution:**
- Wait for rate limit window to reset (1 minute)
- Adjust rate limits in API Gateway configuration if needed
- Implement client-side rate limiting

## Monitoring

### Metrics to Monitor

1. **Request Rate:**
   - Requests per second to `/api/risks/*`
   - Requests per second to `/api/vendors/*`

2. **Response Times:**
   - Average response time
   - P95/P99 response times

3. **Error Rates:**
   - 4xx errors (client errors)
   - 5xx errors (server errors)
   - Rate limit rejections (429)

4. **Upstream Health:**
   - Risk Service pod count
   - Risk Service health check status

### Prometheus Queries

```promql
# Request rate
rate(nginx_http_requests_total{location=~"/api/(risks|vendors)"}[5m])

# Error rate
rate(nginx_http_requests_total{location=~"/api/(risks|vendors)", status=~"5.."}[5m])

# Response time
histogram_quantile(0.95, rate(nginx_http_request_duration_seconds_bucket{location=~"/api/(risks|vendors)"}[5m]))
```

## Deployment

### Apply Configuration

```bash
# Development
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-configmap.yaml

# Staging
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-staging.yaml

# Production
kubectl apply -f kubernetes/microservices/infrastructure/api-gateway-prod.yaml
```

### Reload NGINX

```bash
# Graceful reload
kubectl rollout restart deployment/api-gateway -n verifywise-dev

# Or exec into pod and reload
kubectl exec -n verifywise-dev <api-gateway-pod> -- nginx -s reload
```

### Verify Configuration

```bash
# Check NGINX config syntax
kubectl exec -n verifywise-dev <api-gateway-pod> -- nginx -t

# View current configuration
kubectl exec -n verifywise-dev <api-gateway-pod> -- cat /etc/nginx/nginx.conf | grep -A 10 "Risk Service"
```

## Related Documentation

- [API Gateway Deployment Guide](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Risk Service Documentation](../../services/risk-service/README.md)
- [Risk Service Deployment Guide](../../services/risk-service/DEPLOYMENT_GUIDE.md)
- [Monitoring Quick Reference](./MONITORING_QUICK_REFERENCE.md)

## Requirements Validation

This routing configuration validates the following requirements:

- **Requirement 2.2:** API Gateway routes requests to appropriate microservices based on path
- **Requirement 2.4:** API Gateway supports path-based routing for `/api/risks/*` and `/api/vendors/*`

## Status

✅ **COMPLETE** - Risk Service routing is fully configured and tested across all environments.
