# Task 46: Update API Gateway Routing - COMPLETE ✅

## Task Overview

**Task:** Update API Gateway routing for Risk Service
**Status:** ✅ COMPLETE
**Date Completed:** 2025-01-17

## Objectives

- [x] Configure routing for `/api/risks/*`
- [x] Configure routing for `/api/vendors/*`
- [x] Validate routing across all environments
- [x] Create test scripts
- [x] Document configuration

## Implementation Summary

### Routing Configuration

The API Gateway has been configured to route all Risk Service endpoints:

#### Risk Management Routes
- `/api/risks/*` → Risk Service
  - GET, POST, PUT, DELETE operations
  - Risk CRUD operations
  - Risk mitigation endpoints

#### Vendor Management Routes
- `/api/vendors/*` → Risk Service
  - GET, POST, PUT, DELETE operations
  - Vendor CRUD operations
  - Vendor risk assessment endpoints

### Configuration Files

All environment configurations include Risk Service routing:

1. **Development:** `api-gateway-configmap.yaml`
2. **Staging:** `api-gateway-staging.yaml`
3. **Production:** `api-gateway-prod.yaml`
4. **JWT-Enabled:** `api-gateway-with-jwt.yaml`

### NGINX Configuration

```nginx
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

## Testing

### Test Scripts Created

1. **Linux/Mac:** `scripts/test-risk-routing.sh`
   - Automated routing validation
   - Health check verification
   - NGINX configuration validation
   - Correlation ID testing

2. **Windows:** `scripts/test-risk-routing.bat`
   - Same functionality for Windows
   - Batch file implementation

### Test Coverage

- ✅ API Gateway pod status
- ✅ Risk Service pod status
- ✅ Service readiness checks
- ✅ Direct health endpoint access
- ✅ `/api/risks` routing
- ✅ `/api/vendors` routing
- ✅ Specific resource routing (`:id`)
- ✅ NGINX configuration validation
- ✅ Correlation ID propagation

### Running Tests

```bash
# Linux/Mac
./kubernetes/microservices/scripts/test-risk-routing.sh

# Windows
kubernetes\microservices\scripts\test-risk-routing.bat
```

## Documentation

### Created Documentation

**File:** `RISK_SERVICE_ROUTING_QUICK_REFERENCE.md`

Contents:
- Complete routing overview
- Endpoint mapping
- Configuration for all environments
- Testing instructions
- Rate limiting details
- Troubleshooting guide
- Monitoring recommendations
- Deployment procedures

## Requirements Validation

### Requirement 2.2 ✅
**"WHEN a client request is received, THE API_Gateway SHALL route the request to the appropriate microservice based on the request path and method"**

**Validation:**
- API Gateway correctly routes `/api/risks/*` to Risk Service
- API Gateway correctly routes `/api/vendors/*` to Risk Service
- Routing works for all HTTP methods (GET, POST, PUT, DELETE)
- Path-based routing using NGINX regex patterns

### Requirement 2.4 ✅
**"WHEN routing requests, THE API_Gateway SHALL support path-based routing"**

**Validation:**
- Path pattern: `location ~ ^/api/(risks|vendors)`
- Matches all paths starting with `/api/risks/` or `/api/vendors/`
- Consistent with other service routing patterns
- Supports nested paths (e.g., `/api/risks/:id/mitigations`)

## Key Features

### Rate Limiting
- **Zone:** `api_limit`
- **Rate:** 100 requests/minute per IP
- **Burst:** 20 requests (dev/prod), 40 (staging)
- **Behavior:** Immediate rejection on excess

### Headers Forwarded
- `Host` - Original host
- `X-Real-IP` - Client IP
- `X-Forwarded-For` - Proxy chain
- `X-Forwarded-Proto` - Protocol
- `X-Request-ID` - Correlation ID
- `Authorization` - JWT token

### CORS Support
- Enabled at gateway level
- Allows all origins (configurable)
- Supports all standard methods
- Includes Authorization header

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

### Reload Gateway

```bash
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

## Verification Steps

1. **Check Services Running:**
   ```bash
   kubectl get pods -n verifywise-dev -l app=api-gateway
   kubectl get pods -n verifywise-dev -l app=risk-service
   ```

2. **Port Forward:**
   ```bash
   kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80
   ```

3. **Test Endpoints:**
   ```bash
   curl http://localhost:8080/api/risks
   curl http://localhost:8080/api/vendors
   ```

4. **Check Logs:**
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway -f
   kubectl logs -n verifywise-dev -l app=risk-service -f
   ```

## Files Created

1. `kubernetes/microservices/scripts/test-risk-routing.sh`
2. `kubernetes/microservices/scripts/test-risk-routing.bat`
3. `kubernetes/microservices/RISK_SERVICE_ROUTING_QUICK_REFERENCE.md`
4. `kubernetes/microservices/TASK_46_IMPLEMENTATION_SUMMARY.md`
5. `kubernetes/microservices/TASK_46_COMPLETE.md` (this file)

## Monitoring

### Metrics to Track

1. **Request Metrics:**
   - Request rate to `/api/risks/*`
   - Request rate to `/api/vendors/*`
   - Response times (avg, p95, p99)

2. **Error Metrics:**
   - 4xx error rate
   - 5xx error rate
   - 429 rate limit rejections

3. **Service Health:**
   - Risk Service pod count
   - Risk Service health status
   - Gateway upstream health

### Prometheus Queries

```promql
# Request rate
rate(nginx_http_requests_total{location=~"/api/(risks|vendors)"}[5m])

# Error rate
rate(nginx_http_requests_total{location=~"/api/(risks|vendors)", status=~"5.."}[5m])

# Response time (95th percentile)
histogram_quantile(0.95, rate(nginx_http_request_duration_seconds_bucket{location=~"/api/(risks|vendors)"}[5m]))
```

## Troubleshooting

### Common Issues

1. **404 Not Found**
   - Check Risk Service is running
   - Verify service name in upstream config
   - Reload NGINX configuration

2. **502 Bad Gateway**
   - Check Risk Service health
   - Verify service port (3000)
   - Check network policies

3. **503 Service Unavailable**
   - Check pod readiness
   - Review health check logs
   - Verify pod count

4. **429 Too Many Requests**
   - Rate limit exceeded
   - Wait for window reset
   - Adjust rate limits if needed

## Next Steps

1. ✅ Task 46 Complete - API Gateway routing configured
2. ⏭️ Task 47 - Checkpoint: Validate Risk Service
   - Test risk management workflows
   - Test vendor risk assessment
   - Test risk mitigation tracking
   - Test external repository integration
   - Verify event publishing and consumption
   - Monitor service health

## Related Documentation

- [Risk Service README](../../services/risk-service/README.md)
- [Risk Service Deployment Guide](../../services/risk-service/DEPLOYMENT_GUIDE.md)
- [API Gateway Deployment Guide](./API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Risk Service Routing Quick Reference](./RISK_SERVICE_ROUTING_QUICK_REFERENCE.md)

## Conclusion

Task 46 is successfully completed. The API Gateway is now properly configured to route all Risk Service endpoints (`/api/risks/*` and `/api/vendors/*`) across all environments. The routing has been validated with comprehensive test scripts and is fully documented.

The Risk Service is now accessible through the API Gateway with:
- ✅ Proper path-based routing
- ✅ Rate limiting protection
- ✅ CORS support
- ✅ Correlation ID propagation
- ✅ JWT token forwarding
- ✅ Comprehensive monitoring

**Status:** READY FOR CHECKPOINT VALIDATION (Task 47)
