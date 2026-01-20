# Reporting Service Routing Quick Reference

## Overview

This document provides a quick reference for the API Gateway routing configuration for the Reporting Service in the VerifyWise microservices architecture.

## Routing Configuration

### Endpoints Routed to Reporting Service

The following API endpoints are configured to route to the Reporting Service:

- `/api/reports/*` - Report management and generation
- `/api/dashboard/*` - Dashboard data and configuration
- `/api/activity-logs/*` - Activity logging and audit trails
- `/api/metrics/*` - Metrics and analytics

### Routing Pattern

```nginx
location ~ ^/api/(reports|dashboard|activity-logs|metrics) {
    limit_req zone=api_limit burst=20 nodelay;
    proxy_pass http://reporting_service;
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

## Environment-Specific Configuration

### Development Environment
- **Namespace**: `verifywise-dev`
- **Service**: `reporting-service.verifywise-dev.svc.cluster.local:80`
- **Rate Limit**: 100 requests/minute with burst of 20
- **Configuration File**: `api-gateway-configmap.yaml` and `api-gateway-with-jwt.yaml`

### Staging Environment
- **Namespace**: `verifywise-staging`
- **Service**: `reporting-service.verifywise-staging.svc.cluster.local:80`
- **Rate Limit**: 200 requests/minute with burst of 40
- **Configuration File**: `api-gateway-staging.yaml`

### Production Environment
- **Namespace**: `verifywise-prod`
- **Service**: `reporting-service.verifywise-prod.svc.cluster.local:80`
- **Rate Limit**: 100 requests/minute with burst of 20
- **Configuration File**: `api-gateway-prod.yaml`

## Specific API Endpoints

### Dashboard Endpoints
- `GET /api/dashboard/executive` - Executive dashboard data
- `GET /api/dashboard/operational` - Operational dashboard data
- `GET /api/dashboard/custom/:id` - Custom dashboard configuration

### Report Endpoints
- `GET /api/reports` - List all reports
- `POST /api/reports` - Create new report
- `GET /api/reports/:id` - Get specific report
- `GET /api/reports/:id/download` - Download report file
- `GET /api/report-templates` - List report templates
- `GET /api/report-templates/:id` - Get specific report template

### Activity Log Endpoints
- `GET /api/activity-logs` - List activity logs
- `GET /api/activity-logs/:entityType/:entityId` - Get logs for specific entity

### Metrics Endpoints
- `GET /api/metrics/summary` - Get metrics summary
- `GET /api/metrics/:type` - Get specific metric type

## Authentication and Authorization

All Reporting Service endpoints require JWT authentication:

- **Authentication**: JWT token in `Authorization: Bearer <token>` header
- **User Context**: User information is forwarded via headers:
  - `X-User-ID`: User identifier
  - `X-User-Email`: User email address
  - `X-User-Roles`: User roles (JSON array)

## Rate Limiting

Rate limiting is applied at the API Gateway level:

- **Zone**: `api_limit`
- **Rate**: Varies by environment (100-200 requests/minute)
- **Burst**: Varies by environment (20-40 requests)
- **Behavior**: `nodelay` - reject excess requests immediately

## Timeout Configuration

### Development
- **Connect Timeout**: Default (60s)
- **Send Timeout**: Default (60s)
- **Read Timeout**: Default (60s)

### Staging
- **Connect Timeout**: Default (60s)
- **Send Timeout**: Default (60s)
- **Read Timeout**: Default (60s)

### Production
- **Connect Timeout**: 5s
- **Send Timeout**: 60s (extended for report generation)
- **Read Timeout**: 60s (extended for report generation)

## Testing

### Test Scripts
- **Linux/macOS**: `scripts/test-reporting-routing.sh`
- **Windows**: `scripts/test-reporting-routing.bat`

### Manual Testing

```bash
# Test health endpoint
curl -X GET http://api-gateway/health

# Test dashboard endpoint (requires auth)
curl -X GET \
  -H "Authorization: Bearer <jwt-token>" \
  http://api-gateway/api/dashboard/executive

# Test reports endpoint (requires auth)
curl -X GET \
  -H "Authorization: Bearer <jwt-token>" \
  http://api-gateway/api/reports

# Test activity logs endpoint (requires auth)
curl -X GET \
  -H "Authorization: Bearer <jwt-token>" \
  http://api-gateway/api/activity-logs

# Test metrics endpoint (requires auth)
curl -X GET \
  -H "Authorization: Bearer <jwt-token>" \
  http://api-gateway/api/metrics/summary
```

## Troubleshooting

### Common Issues

1. **404 Not Found**
   - Check if the endpoint path matches the routing pattern
   - Verify the Reporting Service is deployed and running
   - Check API Gateway configuration

2. **502 Bad Gateway**
   - Verify Reporting Service pods are running and healthy
   - Check service discovery and DNS resolution
   - Verify service port configuration

3. **401 Unauthorized**
   - Check JWT token validity
   - Verify authentication configuration
   - Check user permissions

4. **429 Too Many Requests**
   - Check rate limiting configuration
   - Verify request patterns
   - Consider increasing rate limits if needed

### Debugging Commands

```bash
# Check API Gateway pods
kubectl get pods -l app=api-gateway -n <namespace>

# Check Reporting Service pods
kubectl get pods -l app=reporting-service -n <namespace>

# Check API Gateway logs
kubectl logs -l app=api-gateway -n <namespace>

# Check Reporting Service logs
kubectl logs -l app=reporting-service -n <namespace>

# Check service endpoints
kubectl get endpoints -n <namespace>

# Test internal service connectivity
kubectl exec -it <api-gateway-pod> -n <namespace> -- \
  curl http://reporting-service.verifywise-dev.svc.cluster.local/health
```

## Configuration Files

- **Development**: `kubernetes/microservices/infrastructure/api-gateway-configmap.yaml`
- **Development (JWT)**: `kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml`
- **Staging**: `kubernetes/microservices/infrastructure/api-gateway-staging.yaml`
- **Production**: `kubernetes/microservices/infrastructure/api-gateway-prod.yaml`

## Related Documentation

- [API Gateway Deployment Guide](API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [API Gateway JWT Guide](API_GATEWAY_JWT_GUIDE.md)
- [Reporting Service Documentation](../services/reporting-service/README.md)
- [Microservices Architecture Overview](README.md)