# Feature Flags Quick Reference

Quick commands for managing Auth Service feature flags.

## Quick Commands

### Check Status
```bash
./scripts/toggle-feature-flag.sh status
```

### Enable Auth Service
```bash
./scripts/toggle-feature-flag.sh enable
```

### Disable Auth Service (Use Monolith)
```bash
./scripts/toggle-feature-flag.sh disable
```

### Toggle
```bash
./scripts/toggle-feature-flag.sh toggle
```

### Run Tests
```bash
./scripts/test-feature-flags.sh
```

## Manual Commands

### Update ConfigMap Directly
```bash
# Enable
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'

# Disable
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'
```

### Restart API Gateway
```bash
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
kubectl rollout status deployment/api-gateway-jwt -n verifywise-dev
```

### View Current Value
```bash
kubectl get configmap feature-flags -n verifywise-dev \
  -o jsonpath='{.data.auth-service-enabled}'
```

## Test Endpoints

### Register
```bash
curl -X POST http://localhost:80/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","firstName":"Test","lastName":"User"}'
```

### Login
```bash
curl -X POST http://localhost:80/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'
```

### Get Users (Protected)
```bash
curl -X GET http://localhost:80/api/users \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Monitoring

### View Logs
```bash
kubectl logs -n verifywise-dev -l app=api-gateway --tail=100 -f
```

### Check Service Health
```bash
# Auth Service
kubectl get pods -n verifywise-dev -l app=auth-service

# Monolith
kubectl get pods -n verifywise-dev -l app=backend-service
```

## Emergency Rollback

```bash
# Immediate rollback to monolith
./scripts/toggle-feature-flag.sh disable

# Verify
./scripts/toggle-feature-flag.sh status

# Test
curl -X POST http://localhost:80/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'
```

## Environment-Specific

```bash
# Development
NAMESPACE=verifywise-dev ./scripts/toggle-feature-flag.sh enable

# Staging
NAMESPACE=verifywise-staging ./scripts/toggle-feature-flag.sh enable

# Production
NAMESPACE=verifywise-prod ./scripts/toggle-feature-flag.sh enable
```

## Affected Routes

- `/api/auth/*` - All authentication endpoints
- `/api/users/*` - All user management endpoints

## Feature Flag Values

- `"true"` - Route to Auth Service microservice
- `"false"` - Route to Monolithic Backend

## Related Docs

- [Feature Flags Guide](./FEATURE_FLAGS_GUIDE.md) - Complete documentation
- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Troubleshooting](./TROUBLESHOOTING.md)
