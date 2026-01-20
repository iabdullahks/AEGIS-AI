# Task 18: Auth Service Validation Guide

## Overview

This guide provides comprehensive validation procedures for Task 18 - Checkpoint: Validate Auth Service. This checkpoint ensures that the Auth Service is fully functional and ready for Phase 3 (Notification Service extraction).

## Validation Checklist

- [ ] User registration flow
- [ ] Login flow with JWT tokens
- [ ] OAuth2 flows (Google and Microsoft)
- [ ] Role assignment and permissions
- [ ] Event publishing verification
- [ ] Service health and metrics monitoring

## Prerequisites

Before running validation:

1. **Kubernetes Cluster**: Ensure you have access to a Kubernetes cluster
2. **kubectl**: Installed and configured
3. **Auth Service Deployed**: The Auth Service must be deployed to Kubernetes
4. **Tools Required**:
   - `curl` - For API testing
   - `jq` - For JSON parsing (optional but recommended)
   - `kubectl` - For Kubernetes operations

## Quick Start

### Linux/macOS

```bash
cd verifywise-develop/services/auth-service
./scripts/validate-auth-service.sh
```

### Windows

```cmd
cd verifywise-develop\services\auth-service
scripts\validate-auth-service.bat
```

## Validation Tests

### Test 1: Service Health and Deployment

**Purpose**: Verify that the Auth Service is properly deployed and running in Kubernetes.

**Checks**:
- Deployment exists
- Pods are running
- Kubernetes service exists
- Service is accessible

**Manual Verification**:
```bash
# Check deployment status
kubectl get deployment auth-service -n verifywise-services

# Check pod status
kubectl get pods -n verifywise-services -l app=auth-service

# Check service
kubectl get service auth-service -n verifywise-services

# View logs
kubectl logs -f deployment/auth-service -n verifywise-services
```

**Expected Results**:
- Deployment shows READY status
- At least 1 pod is running
- Service has endpoints
- Logs show no critical errors

---

### Test 2: Health Check Endpoints

**Purpose**: Verify that health check endpoints are responding correctly.

**Endpoints Tested**:
- `GET /health` - General health status
- `GET /ready` - Readiness probe

**Manual Testing**:
```bash
# Port forward to access service
kubectl port-forward -n verifywise-services service/auth-service 3001:3001

# Test health endpoint
curl http://localhost:3001/health

# Test readiness endpoint
curl http://localhost:3001/ready
```

**Expected Results**:
- Both endpoints return HTTP 200
- Health endpoint returns JSON with status "ok" or "healthy"
- Readiness endpoint confirms service is ready

---

### Test 3: User Registration Flow

**Purpose**: Verify that new users can register successfully.

**Test Flow**:
1. Generate unique test user email
2. Send registration request with email, password, firstName, lastName
3. Verify successful registration (HTTP 201 or 200)
4. Verify user ID is returned
5. Verify access token is returned (if applicable)

**Manual Testing**:
```bash
# Register a new user
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@example.com",
    "password": "TestPassword123!",
    "firstName": "Test",
    "lastName": "User"
  }'
```

**Expected Results**:
- HTTP 201 Created or 200 OK
- Response includes user object with ID
- Response may include access token
- User is created in database

**Validation Points**:
- ✓ Email validation works
- ✓ Password hashing is applied
- ✓ User data is stored correctly
- ✓ Response format is correct

---

### Test 4: Login Flow with JWT Tokens

**Purpose**: Verify that users can log in and receive valid JWT tokens.

**Test Flow**:
1. Login with registered user credentials
2. Verify successful login (HTTP 200)
3. Verify access token is returned
4. Verify refresh token is returned
5. Validate JWT token format (3 parts separated by dots)
6. Test authenticated request with token
7. Test token refresh mechanism

**Manual Testing**:
```bash
# Login
LOGIN_RESPONSE=$(curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@example.com",
    "password": "TestPassword123!"
  }')

# Extract access token
ACCESS_TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.accessToken')

# Test authenticated request
curl -X GET http://localhost:3001/api/users \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# Extract refresh token
REFRESH_TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.refreshToken')

# Test token refresh
curl -X POST http://localhost:3001/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\": \"$REFRESH_TOKEN\"}"
```

**Expected Results**:
- Login returns HTTP 200
- Access token is valid JWT (3 parts)
- Refresh token is provided
- Authenticated requests work with token
- Token refresh returns new access token

**Validation Points**:
- ✓ Password verification works
- ✓ JWT tokens are properly signed
- ✓ Token expiration is set correctly
- ✓ Token refresh mechanism works
- ✓ Invalid credentials are rejected

---

### Test 5: OAuth2 Flows

**Purpose**: Verify that OAuth2 integration endpoints are available and configured.

**Providers Tested**:
- Google OAuth2
- Microsoft Entra ID (formerly Azure AD)

**Test Flow**:
1. Test Google OAuth2 endpoint availability
2. Test Microsoft OAuth2 endpoint availability
3. Verify endpoints return appropriate errors for invalid codes

**Manual Testing**:
```bash
# Test Google OAuth2 endpoint
curl -X POST http://localhost:3001/api/auth/oauth/google \
  -H "Content-Type: application/json" \
  -d '{"code": "test-code"}'

# Test Microsoft OAuth2 endpoint
curl -X POST http://localhost:3001/api/auth/oauth/microsoft \
  -H "Content-Type: application/json" \
  -d '{"code": "test-code"}'
```

**Expected Results**:
- Endpoints exist (not 404)
- Invalid codes return 400 or 401 errors
- Endpoints are properly configured

**Note**: Full OAuth2 flow testing requires:
- Valid OAuth2 credentials configured
- Browser-based authentication flow
- Valid authorization codes

**Validation Points**:
- ✓ OAuth2 endpoints are implemented
- ✓ Google OAuth2 configuration exists
- ✓ Microsoft OAuth2 configuration exists
- ✓ Error handling works correctly

---

### Test 6: Role Assignment and Permissions

**Purpose**: Verify that role-based access control (RBAC) is working correctly.

**Test Flow**:
1. Get user roles for authenticated user
2. Test role assignment endpoint
3. Verify permission checking

**Manual Testing**:
```bash
# Get user roles
curl -X GET http://localhost:3001/api/users/$USER_ID/roles \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# Assign role to user
curl -X PUT http://localhost:3001/api/users/$USER_ID/roles \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"roles": ["user", "admin"]}'
```

**Expected Results**:
- Get roles endpoint returns user's current roles
- Role assignment endpoint is available
- Permission checks work correctly
- Unauthorized users cannot assign roles

**Validation Points**:
- ✓ RBAC middleware is implemented
- ✓ Role assignment works
- ✓ Permission checking works
- ✓ Unauthorized access is blocked

---

### Test 7: Event Publishing

**Purpose**: Verify that the Auth Service publishes events to the event bus.

**Events to Verify**:
- `user.registered` - Published on user registration
- `user.logged_in` - Published on successful login
- `user.updated` - Published on user updates
- `user.deleted` - Published on user deletion
- `role.assigned` - Published on role assignment
- `role.revoked` - Published on role revocation

**Test Flow**:
1. Check if event bus integration is enabled
2. Verify RabbitMQ connection configuration
3. Check logs for event publishing
4. Verify events are sent to correct exchanges/topics

**Manual Testing**:
```bash
# Check event bus configuration
kubectl exec -n verifywise-services deployment/auth-service -- printenv | grep EVENT_BUS

# Check RabbitMQ configuration
kubectl exec -n verifywise-services deployment/auth-service -- printenv | grep RABBITMQ

# Check logs for event publishing
kubectl logs -n verifywise-services deployment/auth-service | grep -i "event\|published"

# If RabbitMQ management UI is available
# Access it to verify messages are being published
kubectl port-forward -n verifywise-services service/rabbitmq 15672:15672
# Open http://localhost:15672 in browser
```

**Expected Results**:
- EVENT_BUS_ENABLED=true
- RabbitMQ host is configured
- Logs show event publishing
- Events appear in RabbitMQ management UI

**Validation Points**:
- ✓ Event bus integration is enabled
- ✓ RabbitMQ connection is established
- ✓ Events are published on user actions
- ✓ Event schema is correct

---

### Test 8: Service Health and Metrics

**Purpose**: Verify that monitoring and observability are properly configured.

**Checks**:
- Metrics endpoint availability
- Prometheus metrics format
- Resource usage monitoring
- Service registry integration
- Distributed tracing

**Manual Testing**:
```bash
# Test metrics endpoint
curl http://localhost:3001/metrics

# Check resource usage
kubectl top pod -n verifywise-services -l app=auth-service

# Check service registry registration
kubectl exec -n verifywise-services deployment/auth-service -- printenv | grep SERVICE_REGISTRY

# Check Consul registration (if enabled)
kubectl port-forward -n verifywise-services service/consul 8500:8500
# Open http://localhost:8500 in browser

# Check distributed tracing configuration
kubectl exec -n verifywise-services deployment/auth-service -- printenv | grep JAEGER
```

**Expected Results**:
- Metrics endpoint returns Prometheus format metrics
- Resource usage is within acceptable limits
- Service is registered with Consul (if enabled)
- Distributed tracing is configured

**Validation Points**:
- ✓ Metrics are exposed
- ✓ Resource limits are configured
- ✓ Service registry integration works
- ✓ Distributed tracing is enabled

---

## Troubleshooting

### Service Not Accessible

**Symptoms**: Cannot connect to service via port forward

**Solutions**:
1. Check if pods are running:
   ```bash
   kubectl get pods -n verifywise-services -l app=auth-service
   ```

2. Check pod logs for errors:
   ```bash
   kubectl logs -n verifywise-services deployment/auth-service
   ```

3. Verify service exists:
   ```bash
   kubectl get service auth-service -n verifywise-services
   ```

4. Check if port forward is working:
   ```bash
   netstat -an | grep 3001
   ```

### Registration/Login Fails

**Symptoms**: API returns 500 errors

**Solutions**:
1. Check database connection:
   ```bash
   kubectl logs -n verifywise-services deployment/auth-service | grep -i database
   ```

2. Verify database credentials:
   ```bash
   kubectl get secret auth-service-secrets -n verifywise-services -o yaml
   ```

3. Check if database is accessible:
   ```bash
   kubectl exec -n verifywise-services deployment/auth-service -- nc -zv postgres-service 5432
   ```

### OAuth2 Not Working

**Symptoms**: OAuth2 endpoints return errors

**Solutions**:
1. Verify OAuth2 credentials are configured:
   ```bash
   kubectl get secret auth-service-secrets -n verifywise-services -o yaml
   ```

2. Check environment variables:
   ```bash
   kubectl exec -n verifywise-services deployment/auth-service -- printenv | grep OAUTH
   ```

3. Review OAuth2 configuration in code

### Events Not Publishing

**Symptoms**: No events in RabbitMQ

**Solutions**:
1. Check if event bus is enabled:
   ```bash
   kubectl exec -n verifywise-services deployment/auth-service -- printenv EVENT_BUS_ENABLED
   ```

2. Verify RabbitMQ connection:
   ```bash
   kubectl logs -n verifywise-services deployment/auth-service | grep -i rabbitmq
   ```

3. Check RabbitMQ service:
   ```bash
   kubectl get service rabbitmq -n verifywise-services
   ```

4. Test RabbitMQ connectivity:
   ```bash
   kubectl exec -n verifywise-services deployment/auth-service -- nc -zv rabbitmq 5672
   ```

## Success Criteria

The Auth Service validation is successful when:

- ✅ All deployment checks pass
- ✅ Health endpoints respond correctly
- ✅ User registration works
- ✅ Login returns valid JWT tokens
- ✅ OAuth2 endpoints are available
- ✅ Role management works
- ✅ Events are published to event bus
- ✅ Metrics are exposed
- ✅ Service is registered (if registry is enabled)

## Next Steps

After successful validation:

1. **Mark Task 18 as Complete**: Update tasks.md
2. **Document Any Issues**: Note any issues found during validation
3. **Proceed to Phase 3**: Begin Notification Service extraction
4. **Monitor Production**: Continue monitoring Auth Service in production

## Additional Resources

- [Auth Service README](./README.md)
- [Deployment Guide](./DEPLOYMENT_GUIDE.md)
- [Kubernetes Quick Reference](./KUBERNETES_QUICK_REFERENCE.md)
- [Event Publishing Documentation](./EVENT_PUBLISHING.md)
- [Migration Guide](./USER_MIGRATION_GUIDE.md)

## Support

If you encounter issues during validation:

1. Check the troubleshooting section above
2. Review service logs
3. Consult the Auth Service documentation
4. Ask questions in the team chat

---

**Document Version**: 1.0  
**Last Updated**: 2025-01-15  
**Task**: 18 - Checkpoint: Validate Auth Service
