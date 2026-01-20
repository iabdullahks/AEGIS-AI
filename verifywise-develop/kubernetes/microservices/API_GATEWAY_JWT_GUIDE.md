# API Gateway JWT Validation and Feature Flags Guide

## Overview

This guide covers the implementation of JWT validation at the API Gateway level and feature flag support for the Auth Service migration. The enhanced API Gateway provides:

- **JWT Token Validation**: Validates JWT tokens at the gateway before routing to microservices
- **Feature Flags**: Toggle between Auth Service and Monolith backend
- **User Context Propagation**: Forwards user information to downstream services
- **Public Endpoint Handling**: Allows unauthenticated access to login/register endpoints
- **Rate Limiting**: Protects services from abuse
- **CORS Support**: Enables cross-origin requests from frontend

## Architecture

### Components

1. **OpenResty (NGINX + Lua)**: API Gateway with Lua scripting support
2. **lua-resty-jwt**: JWT validation library for Lua
3. **ConfigMaps**: Store NGINX configuration and Lua scripts
4. **Secrets**: Store JWT signing secrets
5. **Feature Flags**: Control routing behavior

### Request Flow

```
Client Request
    ↓
API Gateway (OpenResty)
    ↓
[Check Feature Flag]
    ↓
[JWT Validation] (if required)
    ↓
[Add User Context Headers]
    ↓
Route to Service (Auth Service or Monolith)
    ↓
Response to Client
```

## Configuration

### JWT Validation

The API Gateway validates JWT tokens using the `api-gateway-jwt-validation.lua` script:

**Public Endpoints (No JWT Required)**:
- `/api/auth/login`
- `/api/auth/register`
- `/api/auth/forgot-password`
- `/api/auth/reset-password`
- `/api/auth/oauth/*`
- `/health`

**Protected Endpoints (JWT Required)**:
- `/api/users/*`
- `/api/projects/*`
- `/api/risks/*`
- `/api/models/*`
- All other API endpoints

### Feature Flags

Feature flags control routing behavior:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: feature-flags
  namespace: verifywise-dev
data:
  auth-service-enabled: "true"  # Route to Auth Service
  # auth-service-enabled: "false"  # Route to Monolith
```

**Behavior**:
- `true`: Routes `/api/auth/*` and `/api/users/*` to Auth Service
- `false`: Routes to Monolith backend (strangler fig pattern)

### User Context Headers

When JWT is validated, the gateway adds these headers for downstream services:

- `X-User-ID`: User's unique identifier
- `X-User-Email`: User's email address
- `X-User-Roles`: JSON array of user roles
- `X-Request-ID`: Correlation ID for distributed tracing

## Deployment

### Prerequisites

1. Kubernetes cluster (Minikube or Kind)
2. Auth Service deployed
3. Namespace `verifywise-dev` created

### Deploy API Gateway with JWT

```bash
# Linux/Mac
./kubernetes/microservices/scripts/deploy-api-gateway-jwt.sh

# Windows
kubernetes\microservices\scripts\deploy-api-gateway-jwt.bat
```

### Verify Deployment

```bash
# Check deployment status
kubectl get deployment api-gateway-jwt -n verifywise-dev

# Check pods
kubectl get pods -n verifywise-dev -l app=api-gateway

# Check service
kubectl get svc api-gateway-jwt -n verifywise-dev

# View logs
kubectl logs -n verifywise-dev -l app=api-gateway,version=jwt-enabled --tail=50
```

## Testing

### Run Automated Tests

```bash
./kubernetes/microservices/scripts/test-api-gateway-jwt.sh
```

### Manual Testing

#### 1. Test Health Endpoint

```bash
GATEWAY_URL=$(minikube service api-gateway-jwt -n verifywise-dev --url)
curl $GATEWAY_URL/health
```

Expected: `200 OK` with "healthy" response

#### 2. Test Public Endpoint (Login)

```bash
curl -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

Expected: Routes to Auth Service (or Monolith based on feature flag)

#### 3. Test Protected Endpoint Without JWT

```bash
curl $GATEWAY_URL/api/users
```

Expected: `401 Unauthorized` with error message

#### 4. Test Protected Endpoint With Valid JWT

First, get a JWT token from login, then:

```bash
curl $GATEWAY_URL/api/users \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Expected: `200 OK` with user list (if authenticated)

#### 5. Test Feature Flag Toggle

```bash
# Check current state
kubectl get configmap feature-flags -n verifywise-dev -o yaml

# Toggle to monolith
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'

# Test routing (should go to monolith)
curl -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Toggle back to Auth Service
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'
```

## Configuration Management

### Update JWT Secret

```bash
# Edit secret
kubectl edit secret auth-service-secrets -n verifywise-dev

# Or create from file
kubectl create secret generic auth-service-secrets \
  --from-literal=jwt-secret="your-production-secret" \
  --from-literal=jwt-refresh-secret="your-refresh-secret" \
  --namespace=verifywise-dev \
  --dry-run=client -o yaml | kubectl apply -f -
```

**Important**: Restart API Gateway pods after updating secrets:

```bash
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
```

### Update Feature Flags

```bash
# Edit ConfigMap
kubectl edit configmap feature-flags -n verifywise-dev

# Or patch directly
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'
```

**Note**: NGINX reloads configuration automatically when ConfigMap changes.

### Update Routing Rules

```bash
# Edit NGINX configuration
kubectl edit configmap api-gateway-jwt-config -n verifywise-dev

# Restart pods to apply changes
kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
```

## Monitoring

### View Logs

```bash
# Real-time logs
kubectl logs -f -n verifywise-dev -l app=api-gateway,version=jwt-enabled

# Last 100 lines
kubectl logs -n verifywise-dev -l app=api-gateway,version=jwt-enabled --tail=100

# Logs from specific pod
kubectl logs -n verifywise-dev <pod-name>
```

### Check Metrics

```bash
# Pod resource usage
kubectl top pods -n verifywise-dev -l app=api-gateway

# Service endpoints
kubectl get endpoints api-gateway-jwt -n verifywise-dev
```

### Access NGINX Status

If enabled, access NGINX status page:

```bash
curl $GATEWAY_URL/nginx_status
```

## Troubleshooting

### Issue: JWT Validation Always Fails

**Symptoms**: All requests return 401 even with valid tokens

**Solutions**:
1. Check JWT secret matches Auth Service:
   ```bash
   kubectl get secret auth-service-secrets -n verifywise-dev -o yaml
   ```

2. Verify token is being sent correctly:
   ```bash
   curl -v $GATEWAY_URL/api/users -H "Authorization: Bearer TOKEN"
   ```

3. Check gateway logs for JWT errors:
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway --tail=50 | grep -i jwt
   ```

### Issue: Feature Flag Not Working

**Symptoms**: Requests still route to old service after changing flag

**Solutions**:
1. Verify ConfigMap was updated:
   ```bash
   kubectl get configmap feature-flags -n verifywise-dev -o yaml
   ```

2. Check if pods picked up the change:
   ```bash
   kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
   ```

3. Verify environment variable in pod:
   ```bash
   kubectl exec -n verifywise-dev <pod-name> -- env | grep FEATURE_FLAG
   ```

### Issue: CORS Errors

**Symptoms**: Browser shows CORS errors

**Solutions**:
1. Check CORS headers in response:
   ```bash
   curl -v -X OPTIONS $GATEWAY_URL/api/auth/login \
     -H "Origin: http://localhost:3000"
   ```

2. Update CORS configuration in ConfigMap:
   ```bash
   kubectl edit configmap api-gateway-jwt-config -n verifywise-dev
   ```

3. Verify frontend origin is allowed

### Issue: Rate Limiting Too Aggressive

**Symptoms**: Legitimate requests getting 429 errors

**Solutions**:
1. Adjust rate limit in ConfigMap:
   ```nginx
   limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=100r/m;
   ```

2. Increase burst size:
   ```nginx
   limit_req zone=auth_limit burst=20 nodelay;
   ```

3. Restart gateway after changes

### Issue: OpenResty Missing lua-resty-jwt

**Symptoms**: Lua errors about missing JWT module

**Solutions**:
1. Build custom OpenResty image with lua-resty-jwt:
   ```dockerfile
   FROM openresty/openresty:alpine
   RUN opm install SkyLothar/lua-resty-jwt
   ```

2. Or use alternative JWT validation approach (see Alternative Implementations)

## Alternative Implementations

### Option 1: NGINX Plus with JWT Module

If you have NGINX Plus license:

```nginx
location /api/users {
    auth_jwt "API Gateway";
    auth_jwt_key_file /etc/nginx/jwt_key.jwk;
    proxy_pass http://auth_service;
}
```

### Option 2: External Auth Service

Use a dedicated authentication service:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: auth-validator
spec:
  # External auth service that validates JWT
```

```nginx
location /api/users {
    auth_request /validate;
    proxy_pass http://auth_service;
}

location = /validate {
    internal;
    proxy_pass http://auth-validator/validate;
}
```

### Option 3: Service Mesh (Istio)

Use Istio for JWT validation:

```yaml
apiVersion: security.istio.io/v1beta1
kind: RequestAuthentication
metadata:
  name: jwt-auth
spec:
  jwtRules:
  - issuer: "auth-service"
    jwksUri: "http://auth-service/jwks"
```

## Security Best Practices

1. **Rotate JWT Secrets Regularly**
   - Update secrets every 90 days
   - Use strong, random secrets (32+ characters)

2. **Use HTTPS in Production**
   - Enable TLS termination at gateway
   - Use cert-manager for certificate management

3. **Implement Token Expiration**
   - Short-lived access tokens (1 hour)
   - Longer refresh tokens (7 days)

4. **Monitor Failed Authentication Attempts**
   - Set up alerts for high 401 rates
   - Implement IP-based blocking for abuse

5. **Validate Token Claims**
   - Check issuer, audience, expiration
   - Verify user still has access rights

## Performance Optimization

1. **Enable JWT Caching**
   ```lua
   lua_shared_dict jwt_cache 10m;
   ```

2. **Use Connection Pooling**
   ```nginx
   upstream auth_service {
       server auth-service:80;
       keepalive 32;
   }
   ```

3. **Optimize Rate Limiting**
   - Use appropriate zone sizes
   - Tune burst parameters

4. **Enable Compression**
   ```nginx
   gzip on;
   gzip_types application/json;
   ```

## Migration Strategy

### Phase 1: Deploy with Feature Flag Disabled

```bash
# Deploy with flag set to false (route to monolith)
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'
```

### Phase 2: Test Auth Service

```bash
# Enable for testing
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'

# Run tests
./kubernetes/microservices/scripts/test-api-gateway-jwt.sh
```

### Phase 3: Gradual Rollout

Use percentage-based routing (requires additional configuration):

```nginx
# Route 10% to Auth Service, 90% to Monolith
split_clients "${remote_addr}" $backend {
    10%     auth_service;
    *       monolith_backend;
}
```

### Phase 4: Full Migration

```bash
# Enable for all traffic
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'
```

## Requirements Validation

This implementation satisfies the following requirements:

- **Requirement 2.2**: API Gateway routes requests to Auth Service based on path
- **Requirement 2.4**: Path-based routing for `/api/auth/*` and `/api/users/*`
- **Requirement 7.3**: JWT validation at gateway level
- **Requirement 7.4**: Token forwarding to downstream services
- **Requirement 10.4**: Feature flags for toggling between implementations

## Next Steps

1. Deploy Auth Service (if not already deployed)
2. Deploy API Gateway with JWT validation
3. Test routing and JWT validation
4. Configure feature flags for gradual rollout
5. Monitor and adjust rate limits
6. Plan migration to other services

## Support

For issues or questions:
1. Check logs: `kubectl logs -n verifywise-dev -l app=api-gateway`
2. Review troubleshooting section above
3. Consult NGINX/OpenResty documentation
4. Check Auth Service logs for integration issues
