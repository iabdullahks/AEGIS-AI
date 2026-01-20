# Feature Flags Guide - Auth Service

This guide explains how to use feature flags to toggle between the Auth Service microservice and the monolithic backend.

## Overview

The feature flag system allows you to seamlessly switch between routing authentication requests to:
- **Auth Service** (microservice) - New implementation
- **Monolithic Backend** - Legacy implementation

This enables:
- **Safe migration**: Test the Auth Service in production without full commitment
- **Quick rollback**: Instantly revert to monolith if issues arise
- **A/B testing**: Route different users to different implementations
- **Gradual rollout**: Incrementally shift traffic to the new service

## Requirements

**Validates: Requirements 10.4** - Support strangler fig pattern with feature flags for toggling between monolith and microservices

## Architecture

### Feature Flag Configuration

The feature flag is stored in a Kubernetes ConfigMap:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: feature-flags
  namespace: verifywise-dev
data:
  auth-service-enabled: "true"  # or "false"
```

### API Gateway Routing Logic

The API Gateway uses Lua scripts to check the feature flag and route accordingly:

```lua
-- Check feature flag
local feature_flag = os.getenv("FEATURE_FLAG_AUTH_SERVICE_ENABLED")
if feature_flag == "false" then
    return "monolith_backend"
end
return "auth_service"
```

### Affected Routes

The following routes are controlled by the feature flag:

- `/api/auth/*` - Authentication endpoints (login, register, logout, etc.)
- `/api/users/*` - User management endpoints

When the flag is:
- **Enabled (`true`)**: Routes to Auth Service microservice
- **Disabled (`false`)**: Routes to Monolithic Backend

## Usage

### 1. Check Current Status

**Linux/Mac:**
```bash
./scripts/toggle-feature-flag.sh status
```

**Windows:**
```cmd
scripts\toggle-feature-flag.bat status
```

**Output:**
```
[INFO] Current Feature Flag Status:
  Namespace: verifywise-dev
  ConfigMap: feature-flags
  Flag Key: auth-service-enabled
  Current Value: true (Auth Service ENABLED)
```

### 2. Enable Auth Service

**Linux/Mac:**
```bash
./scripts/toggle-feature-flag.sh enable
```

**Windows:**
```cmd
scripts\toggle-feature-flag.bat enable
```

This will:
1. Set `auth-service-enabled` to `"true"`
2. Restart API Gateway pods
3. Wait for rollout to complete
4. Verify the change

### 3. Disable Auth Service (Use Monolith)

**Linux/Mac:**
```bash
./scripts/toggle-feature-flag.sh disable
```

**Windows:**
```cmd
scripts\toggle-feature-flag.bat disable
```

This will:
1. Set `auth-service-enabled` to `"false"`
2. Restart API Gateway pods
3. Wait for rollout to complete
4. Verify the change

### 4. Toggle Between States

**Linux/Mac:**
```bash
./scripts/toggle-feature-flag.sh toggle
```

**Windows:**
```cmd
scripts\toggle-feature-flag.bat toggle
```

This automatically switches between enabled and disabled states.

## Testing Both Code Paths

### Automated Testing

Run the comprehensive test suite that tests both code paths:

**Linux/Mac:**
```bash
./scripts/test-feature-flags.sh
```

This script will:
1. Test with Auth Service enabled
2. Test with Auth Service disabled (monolith)
3. Verify both implementations work correctly
4. Restore to enabled state
5. Report test results

### Manual Testing

#### Test Auth Service (Enabled)

1. Enable the feature flag:
   ```bash
   ./scripts/toggle-feature-flag.sh enable
   ```

2. Test registration:
   ```bash
   curl -X POST http://localhost:80/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "email": "test@example.com",
       "password": "TestPassword123!",
       "firstName": "Test",
       "lastName": "User"
     }'
   ```

3. Test login:
   ```bash
   curl -X POST http://localhost:80/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{
       "email": "test@example.com",
       "password": "TestPassword123!"
     }'
   ```

4. Test protected endpoint:
   ```bash
   curl -X GET http://localhost:80/api/users \
     -H "Authorization: Bearer YOUR_TOKEN_HERE"
   ```

#### Test Monolith (Disabled)

1. Disable the feature flag:
   ```bash
   ./scripts/toggle-feature-flag.sh disable
   ```

2. Run the same tests as above
3. Verify responses are consistent

### Integration Tests

Run the Jest integration tests:

```bash
cd kubernetes/microservices/tests
npm test feature-flags.integration.test.ts
```

The test suite covers:
- ✓ Routing to Auth Service when enabled
- ✓ Routing to Monolith when disabled
- ✓ JWT validation at gateway
- ✓ User context header forwarding
- ✓ Backward compatibility
- ✓ Error handling
- ✓ Performance and reliability
- ✓ OAuth integration
- ✓ RBAC integration

## Monitoring

### Check API Gateway Logs

**View logs:**
```bash
kubectl logs -n verifywise-dev -l app=api-gateway --tail=100 -f
```

**Look for routing decisions:**
```
[INFO] Routing /api/auth/login to auth_service (feature flag: true)
[INFO] Routing /api/auth/login to monolith_backend (feature flag: false)
```

### Check Metrics

Monitor request routing in Prometheus:

```promql
# Requests to Auth Service
sum(rate(nginx_http_requests_total{service="auth-service"}[5m]))

# Requests to Monolith
sum(rate(nginx_http_requests_total{service="monolith-backend"}[5m]))
```

### Check Service Health

**Auth Service:**
```bash
kubectl get pods -n verifywise-dev -l app=auth-service
```

**Monolith:**
```bash
kubectl get pods -n verifywise-dev -l app=backend-service
```

## Rollback Procedure

If issues are detected with the Auth Service:

1. **Immediate rollback** (< 30 seconds):
   ```bash
   ./scripts/toggle-feature-flag.sh disable
   ```

2. **Verify rollback**:
   ```bash
   ./scripts/toggle-feature-flag.sh status
   ```

3. **Test monolith is working**:
   ```bash
   curl -X POST http://localhost:80/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"test@example.com","password":"TestPassword123!"}'
   ```

4. **Monitor for errors**:
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway --tail=100 -f
   ```

## Best Practices

### 1. Test Before Enabling in Production

Always test in development/staging first:

```bash
# Development
NAMESPACE=verifywise-dev ./scripts/toggle-feature-flag.sh enable

# Staging
NAMESPACE=verifywise-staging ./scripts/toggle-feature-flag.sh enable

# Production (only after thorough testing)
NAMESPACE=verifywise-prod ./scripts/toggle-feature-flag.sh enable
```

### 2. Monitor After Changes

After toggling the feature flag:
- Monitor error rates for 15-30 minutes
- Check response times
- Verify authentication success rates
- Review user feedback

### 3. Gradual Rollout

For production, consider:
1. Enable for internal users first
2. Enable for 10% of users
3. Enable for 50% of users
4. Enable for 100% of users

### 4. Keep Both Services Running

During migration:
- Keep both Auth Service and Monolith running
- Ensure both can handle full load
- Monitor resource usage of both

### 5. Document Changes

When toggling feature flags:
- Document the reason
- Note the timestamp
- Record any issues observed
- Update runbooks

## Troubleshooting

### Feature Flag Not Taking Effect

**Problem:** Changed the flag but routing hasn't changed

**Solution:**
1. Verify ConfigMap was updated:
   ```bash
   kubectl get configmap feature-flags -n verifywise-dev -o yaml
   ```

2. Restart API Gateway:
   ```bash
   kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
   ```

3. Wait for rollout:
   ```bash
   kubectl rollout status deployment/api-gateway-jwt -n verifywise-dev
   ```

### Auth Service Not Responding

**Problem:** Requests timing out when Auth Service is enabled

**Solution:**
1. Check Auth Service health:
   ```bash
   kubectl get pods -n verifywise-dev -l app=auth-service
   ```

2. Check Auth Service logs:
   ```bash
   kubectl logs -n verifywise-dev -l app=auth-service --tail=100
   ```

3. Rollback to monolith:
   ```bash
   ./scripts/toggle-feature-flag.sh disable
   ```

### Inconsistent Behavior

**Problem:** Some requests go to Auth Service, others to Monolith

**Solution:**
1. Check if multiple API Gateway pods have different configs:
   ```bash
   kubectl get pods -n verifywise-dev -l app=api-gateway
   ```

2. Force restart all pods:
   ```bash
   kubectl rollout restart deployment/api-gateway-jwt -n verifywise-dev
   kubectl rollout status deployment/api-gateway-jwt -n verifywise-dev
   ```

### JWT Token Issues

**Problem:** Tokens from one service not working with the other

**Solution:**
1. Verify both services use the same JWT secret:
   ```bash
   kubectl get secret auth-service-secrets -n verifywise-dev -o yaml
   ```

2. Ensure JWT secret is consistent across services

## Advanced Usage

### Per-User Feature Flags

For more granular control, implement user-based routing:

```lua
-- Check user-specific feature flag
local user_id = ngx.var.http_x_user_id
if is_user_in_beta_group(user_id) then
    return "auth_service"
end
return "monolith_backend"
```

### Percentage-Based Rollout

Route a percentage of traffic to Auth Service:

```lua
-- Route 20% of traffic to Auth Service
local random_value = math.random(100)
if random_value <= 20 then
    return "auth_service"
end
return "monolith_backend"
```

### Environment-Specific Flags

Use different flags per environment:

```yaml
# Development - always use Auth Service
auth-service-enabled: "true"

# Staging - use Auth Service
auth-service-enabled: "true"

# Production - use Monolith (until ready)
auth-service-enabled: "false"
```

## Related Documentation

- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Auth Service Deployment Guide](../services/auth-service/DEPLOYMENT_GUIDE.md)
- [Migration Flow](../services/auth-service/MIGRATION_FLOW.md)
- [Troubleshooting Guide](./TROUBLESHOOTING.md)

## Support

For issues or questions:
1. Check the [Troubleshooting Guide](./TROUBLESHOOTING.md)
2. Review API Gateway logs
3. Check service health status
4. Contact the DevOps team
