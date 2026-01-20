# API Gateway JWT Deployment Checklist

## Pre-Deployment Checklist

### Prerequisites
- [ ] Kubernetes cluster is running (Minikube/Kind/Cloud)
- [ ] `kubectl` is configured and working
- [ ] Namespace `verifywise-dev` exists
- [ ] Auth Service is deployed and running
- [ ] Auth Service database is set up with users

### Configuration Review
- [ ] JWT secret is generated (strong, random, 32+ characters)
- [ ] JWT secret matches Auth Service configuration
- [ ] Feature flag default value is decided (true/false)
- [ ] CORS origins are configured correctly
- [ ] Rate limits are appropriate for expected load

### Files Ready
- [ ] `api-gateway-with-jwt.yaml` - NGINX configuration
- [ ] `api-gateway-deployment-jwt.yaml` - Kubernetes deployment
- [ ] `api-gateway-jwt-validation.lua` - JWT validation script
- [ ] Deployment scripts are executable

## Deployment Steps

### Step 1: Review Configuration
```bash
# Review NGINX config
cat kubernetes/microservices/infrastructure/api-gateway-with-jwt.yaml

# Review deployment manifest
cat kubernetes/microservices/infrastructure/api-gateway-deployment-jwt.yaml

# Review Lua script
cat kubernetes/microservices/infrastructure/api-gateway-jwt-validation.lua
```

- [ ] Configuration reviewed
- [ ] No syntax errors found
- [ ] Upstream services are correct

### Step 2: Update Secrets (Production Only)
```bash
# Generate strong JWT secret
JWT_SECRET=$(openssl rand -base64 32)
JWT_REFRESH_SECRET=$(openssl rand -base64 32)

# Create secret
kubectl create secret generic auth-service-secrets \
  --from-literal=jwt-secret="$JWT_SECRET" \
  --from-literal=jwt-refresh-secret="$JWT_REFRESH_SECRET" \
  --namespace=verifywise-dev \
  --dry-run=client -o yaml | kubectl apply -f -
```

- [ ] JWT secrets generated
- [ ] Secrets created in Kubernetes
- [ ] Secrets match Auth Service configuration

### Step 3: Configure Feature Flags
```bash
# Check current feature flag
kubectl get configmap feature-flags -n verifywise-dev -o yaml

# Update if needed
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'
```

- [ ] Feature flag configured
- [ ] Default routing behavior confirmed

### Step 4: Deploy API Gateway
```bash
# Linux/Mac
./kubernetes/microservices/scripts/deploy-api-gateway-jwt.sh

# Windows
kubernetes\microservices\scripts\deploy-api-gateway-jwt.bat
```

- [ ] Deployment script executed successfully
- [ ] No errors in deployment output

### Step 5: Verify Deployment
```bash
# Check deployment status
kubectl get deployment api-gateway-jwt -n verifywise-dev

# Check pods
kubectl get pods -n verifywise-dev -l app=api-gateway,version=jwt-enabled

# Check service
kubectl get svc api-gateway-jwt -n verifywise-dev
```

- [ ] Deployment shows READY 2/2
- [ ] All pods are Running
- [ ] Service has external IP/port

### Step 6: Check Logs
```bash
# View logs
kubectl logs -n verifywise-dev -l app=api-gateway,version=jwt-enabled --tail=50

# Follow logs
kubectl logs -f -n verifywise-dev -l app=api-gateway,version=jwt-enabled
```

- [ ] No error messages in logs
- [ ] NGINX started successfully
- [ ] Lua modules loaded correctly

## Testing Checklist

### Step 7: Run Automated Tests
```bash
./kubernetes/microservices/scripts/test-api-gateway-jwt.sh
```

- [ ] Health check passes
- [ ] Public endpoint test passes
- [ ] JWT validation test passes
- [ ] Feature flag test passes
- [ ] CORS test passes

### Step 8: Manual Testing

#### Test 1: Health Endpoint
```bash
GATEWAY_URL=$(minikube service api-gateway-jwt -n verifywise-dev --url)
curl $GATEWAY_URL/health
```

Expected: `200 OK` with "healthy"

- [ ] Health endpoint returns 200
- [ ] Response is "healthy"

#### Test 2: Public Endpoint (Login)
```bash
curl -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

Expected: Routes to Auth Service, returns response (200 or 401)

- [ ] Request reaches Auth Service
- [ ] Response is received
- [ ] No 404 or 502 errors

#### Test 3: Protected Endpoint Without JWT
```bash
curl $GATEWAY_URL/api/users
```

Expected: `401 Unauthorized`

- [ ] Returns 401 status
- [ ] Error message indicates missing token
- [ ] JWT validation is working

#### Test 4: Protected Endpoint With Invalid JWT
```bash
curl $GATEWAY_URL/api/users \
  -H "Authorization: Bearer invalid_token_here"
```

Expected: `401 Unauthorized`

- [ ] Returns 401 status
- [ ] Error message indicates invalid token
- [ ] JWT signature validation is working

#### Test 5: Protected Endpoint With Valid JWT
```bash
# First, get a valid token from login
TOKEN=$(curl -s -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}' \
  | jq -r '.accessToken')

# Then use it
curl $GATEWAY_URL/api/users \
  -H "Authorization: Bearer $TOKEN"
```

Expected: `200 OK` with user list

- [ ] Returns 200 status
- [ ] User list is returned
- [ ] JWT validation passes
- [ ] User context headers are added

#### Test 6: Feature Flag Toggle
```bash
# Disable Auth Service
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'

# Test routing (should go to monolith)
curl -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# Enable Auth Service
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"true"}}'

# Test routing (should go to Auth Service)
curl -X POST $GATEWAY_URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

- [ ] Feature flag toggle works
- [ ] Routing changes based on flag
- [ ] No errors during toggle

#### Test 7: CORS Headers
```bash
curl -v -X OPTIONS $GATEWAY_URL/api/auth/login \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type,Authorization"
```

Expected: CORS headers in response

- [ ] Access-Control-Allow-Origin header present
- [ ] Access-Control-Allow-Methods header present
- [ ] Access-Control-Allow-Headers header present
- [ ] Preflight request returns 204

#### Test 8: Rate Limiting
```bash
# Send multiple rapid requests
for i in {1..25}; do
  curl -s -o /dev/null -w "%{http_code}\n" $GATEWAY_URL/api/auth/login \
    -X POST -H "Content-Type: application/json" -d '{}'
done
```

Expected: Some requests return 429 or 503

- [ ] Rate limiting triggers
- [ ] 429 or 503 status returned
- [ ] Rate limiting is working

## Post-Deployment Checklist

### Step 9: Monitoring Setup
```bash
# Check resource usage
kubectl top pods -n verifywise-dev -l app=api-gateway

# Set up log monitoring
kubectl logs -f -n verifywise-dev -l app=api-gateway,version=jwt-enabled
```

- [ ] Resource usage is acceptable
- [ ] Logs are being collected
- [ ] No memory/CPU issues

### Step 10: Documentation
- [ ] Deployment documented
- [ ] Configuration documented
- [ ] Testing results documented
- [ ] Known issues documented

### Step 11: Team Communication
- [ ] Team notified of deployment
- [ ] Gateway URL shared
- [ ] Feature flag status communicated
- [ ] Testing instructions provided

## Production Readiness Checklist

### Security
- [ ] Strong JWT secrets generated (32+ characters)
- [ ] Secrets stored securely (not in code)
- [ ] HTTPS/TLS configured (if applicable)
- [ ] Rate limits configured appropriately
- [ ] CORS origins restricted to known domains
- [ ] Security headers configured

### Performance
- [ ] Multiple gateway replicas (2+)
- [ ] Resource limits configured
- [ ] Connection pooling enabled
- [ ] Keepalive connections configured
- [ ] Load testing completed

### Reliability
- [ ] Health checks configured
- [ ] Readiness probes working
- [ ] Liveness probes working
- [ ] Auto-restart on failure
- [ ] Graceful shutdown configured

### Monitoring
- [ ] Logging configured
- [ ] Metrics collection enabled
- [ ] Alerting rules defined
- [ ] Dashboard created
- [ ] On-call procedures documented

### Disaster Recovery
- [ ] Backup of configuration
- [ ] Rollback procedure documented
- [ ] Incident response plan
- [ ] Contact list updated

## Rollback Procedure

If issues occur, follow this rollback procedure:

### Option 1: Disable Feature Flag
```bash
# Route back to monolith
kubectl patch configmap feature-flags -n verifywise-dev \
  --type merge -p '{"data":{"auth-service-enabled":"false"}}'
```

- [ ] Feature flag disabled
- [ ] Traffic routing to monolith
- [ ] System stable

### Option 2: Scale Down Gateway
```bash
# Scale to 0 replicas
kubectl scale deployment api-gateway-jwt -n verifywise-dev --replicas=0

# Use old gateway
kubectl scale deployment api-gateway -n verifywise-dev --replicas=2
```

- [ ] New gateway scaled down
- [ ] Old gateway scaled up
- [ ] Traffic flowing normally

### Option 3: Delete Deployment
```bash
# Delete new gateway
kubectl delete deployment api-gateway-jwt -n verifywise-dev
kubectl delete service api-gateway-jwt -n verifywise-dev

# Restore old gateway
kubectl apply -f infrastructure/api-gateway-configmap.yaml
kubectl apply -f infrastructure/api-gateway-staging.yaml
```

- [ ] New gateway deleted
- [ ] Old gateway restored
- [ ] System operational

## Sign-Off

### Deployment Team
- [ ] Deployment completed by: ________________
- [ ] Date: ________________
- [ ] All tests passed: Yes / No
- [ ] Issues encountered: ________________

### Review
- [ ] Reviewed by: ________________
- [ ] Date: ________________
- [ ] Approved for production: Yes / No

### Notes
```
Additional notes, issues, or observations:




```

## Next Steps

After successful deployment:

1. [ ] Monitor for 24 hours
2. [ ] Collect performance metrics
3. [ ] Gather user feedback
4. [ ] Plan gradual rollout (if using feature flags)
5. [ ] Update frontend to use gateway URL
6. [ ] Document lessons learned
7. [ ] Plan next service migration

## Support Contacts

- **Deployment Lead**: ________________
- **Auth Service Owner**: ________________
- **Infrastructure Team**: ________________
- **On-Call Engineer**: ________________

## References

- [API Gateway JWT Guide](./API_GATEWAY_JWT_GUIDE.md)
- [Quick Reference](./API_GATEWAY_JWT_QUICK_REFERENCE.md)
- [Implementation Summary](./TASK_16_IMPLEMENTATION_SUMMARY.md)
- [Architecture Diagrams](./API_GATEWAY_JWT_ARCHITECTURE.md)
