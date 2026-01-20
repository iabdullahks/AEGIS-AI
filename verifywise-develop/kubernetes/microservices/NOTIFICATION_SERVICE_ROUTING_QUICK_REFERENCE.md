# Notification Service API Gateway Routing - Quick Reference

## Routes Configured

| Route Pattern | Service | Description |
|--------------|---------|-------------|
| `/api/notifications/*` | notification-service | Notification management |
| `/api/integrations/*` | notification-service | Integration management (Slack, email) |
| `/api/webhooks/*` | notification-service | Webhook management |
| `/api/automation-rules/*` | notification-service | Automation rule management |

## Service Details

- **Service Name**: `notification-service`
- **Namespace**: `verifywise-services`
- **Port**: 80
- **DNS**: `notification-service.verifywise-services.svc.cluster.local`

## Rate Limiting

- **Zone**: `api_limit`
- **Rate**: 100 requests/minute
- **Burst**: 20 requests
- **Behavior**: nodelay (immediate rejection)

## Testing

### Quick Test (Linux/Mac)
```bash
cd kubernetes/microservices/scripts
./test-notification-routing.sh dev
```

### Quick Test (Windows)
```bash
cd kubernetes\microservices\scripts
test-notification-routing.bat dev
```

### Manual Test
```bash
# Port forward API Gateway
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80

# Test routes
curl http://localhost:8080/api/notifications
curl http://localhost:8080/api/integrations
curl http://localhost:8080/api/webhooks
curl http://localhost:8080/api/automation-rules
```

## Common Commands

### View Configuration
```bash
# Get API Gateway pod name
POD=$(kubectl get pods -n verifywise-dev -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')

# View nginx configuration
kubectl exec -n verifywise-dev $POD -- cat /etc/nginx/nginx.conf | grep -A 15 "Notification Service"
```

### Check Status
```bash
# API Gateway status
kubectl get pods -n verifywise-dev -l app=api-gateway

# Notification Service status
kubectl get pods -n verifywise-services -l app=notification-service

# Service endpoints
kubectl get endpoints notification-service -n verifywise-services
```

### View Logs
```bash
# API Gateway logs
kubectl logs -n verifywise-dev -l app=api-gateway -f

# Notification Service logs
kubectl logs -n verifywise-services -l app=notification-service -f
```

## Troubleshooting

| Issue | Cause | Solution |
|-------|-------|----------|
| 503 Service Unavailable | Service not deployed | Deploy Notification Service |
| 502 Bad Gateway | Service not responding | Check service logs, restart pods |
| 404 Not Found | Wrong path or endpoint | Verify URL and service endpoints |
| 429 Too Many Requests | Rate limit exceeded | Reduce request rate |

## Headers Forwarded

- `Host` - Original host
- `X-Real-IP` - Client IP
- `X-Forwarded-For` - Proxy chain
- `X-Forwarded-Proto` - Protocol (http/https)
- `X-Request-ID` - Trace ID
- `X-User-ID` - User ID (JWT enabled)
- `X-User-Email` - User email (JWT enabled)
- `X-User-Roles` - User roles (JWT enabled)

## Configuration Files

| Environment | File |
|------------|------|
| Development | `infrastructure/api-gateway-configmap.yaml` |
| Staging | `infrastructure/api-gateway-staging.yaml` |
| Production | `infrastructure/api-gateway-prod.yaml` |
| JWT-Enabled | `infrastructure/api-gateway-with-jwt.yaml` |

## Deployment

```bash
# Deploy/Update API Gateway
cd kubernetes/microservices/scripts
./deploy-api-gateway.sh [dev|staging|prod]

# Verify deployment
kubectl rollout status deployment/api-gateway -n verifywise-dev
```

## Requirements

- ✅ Requirement 2.2: Path-based routing
- ✅ Requirement 2.4: Request routing to appropriate microservice

## Related Documentation

- [Task 24 Implementation Summary](TASK_24_IMPLEMENTATION_SUMMARY.md)
- [API Gateway Deployment Guide](API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Notification Service Deployment Guide](../services/notification-service/DEPLOYMENT_GUIDE.md)
