# API Gateway Auth Service Integration

## Overview

This directory contains the implementation for Task 16: Update API Gateway routing for Auth Service. The implementation provides JWT validation at the API Gateway level and feature flag support for gradual migration from monolith to microservices.

## Quick Start

### 1. Deploy API Gateway with JWT Validation

```bash
# Linux/Mac
./scripts/deploy-api-gateway-jwt.sh

# Windows
scripts\deploy-api-gateway-jwt.bat
```

### 2. Test the Deployment

```bash
./scripts/test-api-gateway-jwt.sh
```

### 3. Get Gateway URL

```bash
# Minikube
minikube service api-gateway-jwt -n verifywise-dev --url

# Kind (use port-forward)
kubectl port-forward -n verifywise-dev svc/api-gateway-jwt 8080:80
```

## What's Included

### Core Components

1. **JWT Validation Module** (`api-gateway-jwt-validation.lua`)
   - Validates JWT tokens at gateway level
   - Extracts user context from tokens
   - Handles public vs protected endpoints

2. **Enhanced NGINX Configuration** (`api-gateway-with-jwt.yaml`)
   - OpenResty-based configuration
   - Lua script integration
   - Feature flag support
   - Rate limiting and CORS

3. **Kubernetes Deployment** (`api-gateway-deployment-jwt.yaml`)
   - OpenResty container
   - ConfigMap and Secret mounts
   - Health checks and resource limits
   - LoadBalancer service

4. **Feature Flags** (`feature-flags` ConfigMap)
   - Toggle Auth Service routing
   - Support for gradual migration
   - Easy configuration updates

### Scripts

- `deploy-api-gateway-jwt.sh` - Deploy the gateway
- `deploy-api-gateway-jwt.bat` - Windows deployment
- `test-api-gateway-jwt.sh` - Automated testing

### Documentation

- `API_GATEWAY_JWT_GUIDE.md` - Comprehensive guide
- `API_GATEWAY_JWT_QUICK_REFERENCE.md` - Quick commands
- `TASK_16_IMPLEMENTATION_SUMMARY.md` - Implementation details

## Key Features

### JWT Validation

- ✅ Validates JWT tokens at gateway level
- ✅ Checks token signature and expiration
- ✅ Extracts user context (ID, email, roles)
- ✅ Forwards context to downstream services
- ✅ Allows public endpoints without authentication

### Feature Flags

- ✅ Toggle between Auth Service and Monolith
- ✅ Support for gradual rollout
- ✅ Runtime configuration changes
- ✅ No code deployment required

### Routing

- ✅ `/api/auth/*` → Auth Service (with feature flag)
- ✅ `/api/users/*` → Auth Service (with JWT validation)
- ✅ Path-based routing with regex
- ✅ Connection pooling for performance

### Security

- ✅ JWT signature verification
- ✅ Token expiration checking
- ✅ Rate limiting per endpoint
- ✅ CORS protection
- ✅ Secret management via Kubernetes

## Architecture

```
Client Request
    ↓
API Gateway (OpenResty)
    ↓
[Feature Flag Check]
    ├─ Enabled → Auth Service
    └─ Disabled → Monolith
    ↓
[JWT Validation]
    ├─ Public → Skip
    └─ Protected → Validate
    ↓
[Add User Context Headers]
    ↓
Forward to Service
    ↓
Response to Client
```

## Configuration

### Feature Flag

```bash
# Enable Auth Service
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'

# Disable (route to monolith)
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'
```

### JWT Secret

```bash
# Update secret
kubectl create secret generic auth-service-secrets \
  --from-literal=jwt-secret="your-secret" \
  --namespace=verifywise-dev \
  --dry-run=client -o yaml | kubectl apply -f -

# Restart gateway
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
```

## Testing

### Health Check

```bash
curl $(minikube service api-gateway-jwt -n verifywise-dev --url)/health
```

### Login (Public Endpoint)

```bash
curl -X POST $(minikube service api-gateway-jwt -n verifywise-dev --url)/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

### Protected Endpoint

```bash
# Without JWT (should fail)
curl $(minikube service api-gateway-jwt -n verifywise-dev --url)/api/users

# With JWT (should succeed)
curl $(minikube service api-gateway-jwt -n verifywise-dev --url)/api/users \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Monitoring

```bash
# View logs
kubectl logs -n verifywise-dev -l app=api-gateway,version=jwt-enabled --tail=50

# Check status
kubectl get deployment api-gateway-jwt -n verifywise-dev

# Resource usage
kubectl top pods -n verifywise-dev -l app=api-gateway
```

## Troubleshooting

### JWT Validation Fails

1. Check JWT secret matches Auth Service
2. Verify token format (Bearer <token>)
3. Check token expiration
4. View gateway logs for errors

### Feature Flag Not Working

1. Verify ConfigMap updated
2. Restart gateway pods
3. Check environment variables in pod

### CORS Issues

1. Test with curl -v to see headers
2. Update CORS config in ConfigMap
3. Restart gateway

## Requirements Satisfied

- ✅ **Requirement 2.2**: API Gateway routes to Auth Service
- ✅ **Requirement 2.4**: Path-based routing implemented
- ✅ **Requirement 7.3**: JWT validation at gateway level

## Migration Strategy

### Phase 1: Deploy with Flag Disabled
```bash
auth-service-enabled: "false"  # Route to monolith
```

### Phase 2: Test Auth Service
```bash
auth-service-enabled: "true"  # Route to Auth Service
# Run tests
./scripts/test-api-gateway-jwt.sh
```

### Phase 3: Gradual Rollout
- Monitor metrics
- Adjust based on performance
- Roll back if issues occur

### Phase 4: Full Migration
```bash
auth-service-enabled: "true"  # Permanent
```

## Files Reference

| File | Purpose |
|------|---------|
| `infrastructure/api-gateway-jwt-validation.lua` | JWT validation logic |
| `infrastructure/api-gateway-with-jwt.yaml` | NGINX configuration |
| `infrastructure/api-gateway-deployment-jwt.yaml` | Kubernetes deployment |
| `scripts/deploy-api-gateway-jwt.sh` | Deployment script |
| `scripts/test-api-gateway-jwt.sh` | Testing script |
| `API_GATEWAY_JWT_GUIDE.md` | Full documentation |
| `API_GATEWAY_JWT_QUICK_REFERENCE.md` | Quick reference |
| `TASK_16_IMPLEMENTATION_SUMMARY.md` | Implementation summary |

## Next Steps

1. ✅ Deploy API Gateway
2. ✅ Test JWT validation
3. ✅ Configure feature flags
4. ⏭️ Update frontend to use gateway URL
5. ⏭️ Monitor performance
6. ⏭️ Configure production secrets
7. ⏭️ Set up alerting
8. ⏭️ Plan gradual rollout

## Support

For detailed information, see:
- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Quick Reference](./API_GATEWAY_JWT_QUICK_REFERENCE.md)
- [Implementation Summary](./TASK_16_IMPLEMENTATION_SUMMARY.md)

For issues:
1. Check logs: `kubectl logs -n verifywise-dev -l app=api-gateway`
2. Review troubleshooting section in guide
3. Verify Auth Service is running
4. Check feature flag configuration
