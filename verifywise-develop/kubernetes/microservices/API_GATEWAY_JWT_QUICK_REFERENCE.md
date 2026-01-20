# API Gateway JWT Quick Reference

## Quick Commands

### Deploy

```bash
# Deploy API Gateway with JWT
./kubernetes/microservices/scripts/deploy-api-gateway-jwt.sh

# Test deployment
./kubernetes/microservices/scripts/test-api-gateway-jwt.sh
```

### Check Status

```bash
# Deployment status
kubectl get deployment api-gateway-jwt -n verifywise-dev

# Pod status
kubectl get pods -n verifywise-dev -l app=api-gateway,version=jwt-enabled

# Service info
kubectl get svc api-gateway-jwt -n verifywise-dev

# Logs
kubectl logs -n verifywise-dev -l app=api-gateway,version=jwt-enabled --tail=50
```

### Get Gateway URL

```bash
# Minikube
minikube service api-gateway-jwt -n verifywise-dev --url

# Kind (use port-forward)
kubectl port-forward -n verifywise-dev svc/api-gateway-jwt 8080:80
# Then use http://localhost:8080
```

## Testing Endpoints

```bash
GATEWAY_URL=$(minikube service api-gateway-jwt -n verifywise-dev --url)

# Health check
curl $GATEWAY_URL/health

# Login (public endpoint)
curl -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Protected endpoint (requires JWT)
curl $GATEWAY_URL/api/users \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Test without JWT (should fail)
curl $GATEWAY_URL/api/users
```

## Feature Flag Management

```bash
# View current flags
kubectl get configmap feature-flags -n verifywise-dev -o yaml

# Enable Auth Service
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'

# Disable Auth Service (route to monolith)
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'

# Edit manually
kubectl edit configmap feature-flags -n verifywise-dev
```

## Secret Management

```bash
# View secrets (base64 encoded)
kubectl get secret auth-service-secrets -n verifywise-dev -o yaml

# Update JWT secret
kubectl create secret generic auth-service-secrets \
  --from-literal=jwt-secret="your-new-secret" \
  --from-literal=jwt-refresh-secret="your-refresh-secret" \
  --namespace=verifywise-dev \
  --dry-run=client -o yaml | kubectl apply -f -

# Restart gateway after secret change
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
```

## Configuration Updates

```bash
# Edit NGINX config
kubectl edit configmap api-gateway-jwt-config -n verifywise-dev

# Edit Lua scripts
kubectl edit configmap api-gateway-lua-scripts -n verifywise-dev

# Apply changes (restart pods)
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev

# Check rollout status
kubectl rollout status deployment/api-gateway-jwt -n verifywise-dev
```

## Troubleshooting

```bash
# View logs
kubectl logs -n verifywise-dev -l app=api-gateway,version=jwt-enabled --tail=100

# Follow logs
kubectl logs -f -n verifywise-dev -l app=api-gateway,version=jwt-enabled

# Describe pod
kubectl describe pod -n verifywise-dev -l app=api-gateway,version=jwt-enabled

# Check events
kubectl get events -n verifywise-dev --sort-by='.lastTimestamp'

# Exec into pod
kubectl exec -it -n verifywise-dev <pod-name> -- /bin/sh

# Check environment variables
kubectl exec -n verifywise-dev <pod-name> -- env | grep -E "JWT|FEATURE"
```

## Common Issues

### JWT Validation Fails

```bash
# Check secret
kubectl get secret auth-service-secrets -n verifywise-dev -o jsonpath='{.data.jwt-secret}' | base64 -d

# Check Auth Service uses same secret
kubectl get secret -n verifywise-dev auth-service-secrets -o yaml

# View JWT errors in logs
kubectl logs -n verifywise-dev -l app=api-gateway --tail=50 | grep -i jwt
```

### Feature Flag Not Working

```bash
# Verify ConfigMap
kubectl get configmap feature-flags -n verifywise-dev -o jsonpath='{.data.auth-service-enabled}'

# Restart pods
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev

# Check env in pod
kubectl exec -n verifywise-dev <pod-name> -- env | grep FEATURE_FLAG
```

### CORS Issues

```bash
# Test CORS headers
curl -v -X OPTIONS $GATEWAY_URL/api/auth/login \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: POST"

# Check response headers
curl -I $GATEWAY_URL/api/auth/login
```

## Monitoring

```bash
# Resource usage
kubectl top pods -n verifywise-dev -l app=api-gateway

# Service endpoints
kubectl get endpoints api-gateway-jwt -n verifywise-dev

# Watch pods
kubectl get pods -n verifywise-dev -l app=api-gateway -w
```

## Cleanup

```bash
# Delete API Gateway
kubectl delete deployment api-gateway-jwt -n verifywise-dev
kubectl delete service api-gateway-jwt -n verifywise-dev

# Delete ConfigMaps
kubectl delete configmap api-gateway-jwt-config -n verifywise-dev
kubectl delete configmap api-gateway-lua-scripts -n verifywise-dev
kubectl delete configmap feature-flags -n verifywise-dev

# Delete Secrets
kubectl delete secret auth-service-secrets -n verifywise-dev
```

## Routing Rules

| Path Pattern | Service | Auth Required | Feature Flag |
|-------------|---------|---------------|--------------|
| `/api/auth/login` | Auth Service | No | Yes |
| `/api/auth/register` | Auth Service | No | Yes |
| `/api/auth/oauth/*` | Auth Service | No | Yes |
| `/api/auth/*` | Auth Service | Yes | Yes |
| `/api/users/*` | Auth Service | Yes | Yes |
| `/api/projects/*` | Project Service | Yes | No |
| `/api/risks/*` | Risk Service | Yes | No |
| `/api/models/*` | Model Service | Yes | No |
| `/health` | Gateway | No | N/A |

## Public Endpoints (No JWT Required)

- `/api/auth/login`
- `/api/auth/register`
- `/api/auth/forgot-password`
- `/api/auth/reset-password`
- `/api/auth/oauth/google`
- `/api/auth/oauth/microsoft`
- `/health`

## User Context Headers

Headers added by gateway after JWT validation:

- `X-User-ID`: User's unique identifier
- `X-User-Email`: User's email address
- `X-User-Roles`: JSON array of user roles
- `X-Request-ID`: Correlation ID for tracing

## Rate Limits

- Auth endpoints: 20 requests/minute (burst: 10)
- Other API endpoints: 100 requests/minute (burst: 20)

## Files Reference

| File | Purpose |
|------|---------|
| `api-gateway-with-jwt.yaml` | NGINX config with JWT validation |
| `api-gateway-deployment-jwt.yaml` | Kubernetes deployment manifest |
| `api-gateway-jwt-validation.lua` | JWT validation Lua script |
| `deploy-api-gateway-jwt.sh` | Deployment script |
| `test-api-gateway-jwt.sh` | Test script |
| `API_GATEWAY_JWT_GUIDE.md` | Comprehensive guide |

## Environment Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `JWT_SECRET` | JWT signing secret | (from secret) |
| `FEATURE_FLAG_AUTH_SERVICE_ENABLED` | Enable Auth Service routing | `true` |

## Next Steps After Deployment

1. ✅ Deploy API Gateway with JWT
2. ✅ Test health endpoint
3. ✅ Test public endpoints (login/register)
4. ✅ Test JWT validation
5. ✅ Test feature flag toggle
6. ✅ Monitor logs for errors
7. ✅ Update frontend to use gateway URL
8. ✅ Configure production secrets
9. ✅ Set up monitoring/alerting
10. ✅ Plan gradual rollout
