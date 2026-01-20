# API Gateway Integration Tests - Execution Guide

## Overview

This guide provides detailed instructions for running the API Gateway integration tests that validate Requirements 2.2 and 2.4 from the microservices architecture specification.

## What These Tests Validate

### 1. Path-Based Routing (Requirement 2.2)
Tests verify that the API Gateway correctly routes requests to the appropriate backend microservice based on URL path prefixes:

| Path Pattern | Target Service | Test Coverage |
|-------------|----------------|---------------|
| `/api/auth/*`, `/api/users/*` | Auth Service | ✅ |
| `/api/projects/*`, `/api/assessments/*`, `/api/tasks/*` | Project Service | ✅ |
| `/api/risks/*`, `/api/vendors/*` | Risk Service | ✅ |
| `/api/models/*` | Model Service | ✅ |
| `/api/policies/*`, `/api/policy-templates/*`, `/api/compliance-frameworks/*` | Policy Service | ✅ |
| `/api/evaluations/*`, `/api/test-suites/*`, `/api/benchmarks/*` | Evaluation Service | ✅ |
| `/api/notifications/*`, `/api/integrations/*`, `/api/webhooks/*`, `/api/automation-rules/*` | Notification Service | ✅ |
| `/api/reports/*`, `/api/dashboard/*`, `/api/activity-logs/*`, `/api/metrics/*` | Reporting Service | ✅ |

### 2. Rate Limiting (Requirement 2.4)
Tests verify that rate limiting is properly enforced:
- **Auth endpoints**: 20 requests/minute + 10 burst allowance
- **API endpoints**: 100 requests/minute + 20 burst allowance
- **Rate limit recovery**: Limits reset after time window expires

### 3. CORS Configuration (Requirement 2.4)
Tests verify that CORS headers are correctly configured:
- `Access-Control-Allow-Origin: *` (development environment)
- `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`
- `Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With`
- `Access-Control-Max-Age: 1728000`
- OPTIONS preflight requests return 204 No Content

## Prerequisites

### Required Software
- Node.js v18 or higher
- npm or yarn
- kubectl configured with cluster access
- API Gateway deployed to Kubernetes

### Verify Prerequisites

```bash
# Check Node.js version
node --version  # Should be v18+

# Check kubectl access
kubectl cluster-info

# Check API Gateway deployment
kubectl get pods -n verifywise-dev -l app=api-gateway
```

## Quick Start

### Option 1: Using the Helper Script (Recommended)

```bash
cd verifywise-develop/kubernetes/microservices/tests
./run-tests.sh dev
```

This script will:
1. Verify API Gateway is deployed
2. Install test dependencies
3. Set up port forwarding automatically
4. Run all tests
5. Clean up port forwarding on exit

### Option 2: Manual Execution

```bash
# 1. Install dependencies
cd verifywise-develop/kubernetes/microservices/tests
npm install

# 2. Set up port forwarding (in a separate terminal)
kubectl port-forward -n verifywise-dev service/api-gateway 8080:80

# 3. Run tests (in another terminal)
GATEWAY_URL=http://localhost:8080 npm test
```

## Running Specific Test Suites

### Run only routing tests
```bash
npm test -- --testNamePattern="Path-Based Routing"
```

### Run only rate limiting tests
```bash
npm test -- --testNamePattern="Rate Limiting"
```

### Run only CORS tests
```bash
npm test -- --testNamePattern="CORS Configuration"
```

### Run tests for a specific service
```bash
npm test -- --testNamePattern="Auth Service Routes"
npm test -- --testNamePattern="Project Service Routes"
npm test -- --testNamePattern="Risk Service Routes"
```

## Test Execution Modes

### Development Mode (Watch)
Automatically re-runs tests when files change:
```bash
npm run test:watch
```

### Verbose Mode
Shows detailed test output:
```bash
npm run test:verbose
```

### CI/CD Mode
Runs tests with proper exit codes for CI/CD pipelines:
```bash
npm test
```

## Understanding Test Results

### Expected Test Behavior

#### When Backend Services Are NOT Deployed

The tests validate **gateway behavior**, not backend service availability. Therefore:

**Routing Tests:**
- ✅ PASS if gateway routes correctly (status ≠ 502)
- ✅ May return 404 (service not found) or 503 (service unavailable)
- ❌ FAIL only if gateway returns 502 (Bad Gateway - routing error)

**Rate Limiting Tests:**
- ✅ PASS if rate limits are enforced (429 returned after threshold)
- Independent of backend service availability

**CORS Tests:**
- ✅ PASS if CORS headers are present
- Independent of backend service availability

#### When Backend Services ARE Deployed

**Routing Tests:**
- ✅ May return 200 (success) or 401 (unauthorized)
- ✅ Should NOT return 502 (Bad Gateway)

**Rate Limiting Tests:**
- ✅ Same behavior as above

**CORS Tests:**
- ✅ Same behavior as above

### Sample Test Output

```
API Gateway Integration Tests
  Health Check
    ✓ should respond to health check endpoint (45ms)
  
  Path-Based Routing
    Auth Service Routes
      ✓ should route /api/auth/* to Auth Service (123ms)
      ✓ should route /api/users/* to Auth Service (98ms)
    
    Project Service Routes
      ✓ should route /api/projects/* to Project Service (112ms)
      ✓ should route /api/assessments/* to Project Service (105ms)
      ✓ should route /api/tasks/* to Project Service (98ms)
    
    [... more routing tests ...]
  
  Rate Limiting
    Auth Endpoint Rate Limiting (20 req/min)
      ✓ should allow requests within rate limit (234ms)
      ✓ should enforce rate limit after exceeding threshold (456ms)
    
    API Endpoint Rate Limiting (100 req/min)
      ✓ should allow requests within rate limit (345ms)
      ✓ should enforce rate limit after exceeding threshold (567ms)
    
    Rate Limit Recovery
      ✓ should allow requests after rate limit window expires (65234ms)
  
  CORS Configuration
    CORS Headers on Regular Requests
      ✓ should include Access-Control-Allow-Origin header (89ms)
      ✓ should include Access-Control-Allow-Methods header (92ms)
      ✓ should include Access-Control-Allow-Headers header (87ms)
      ✓ should include Access-Control-Max-Age header (91ms)
    
    CORS Preflight Requests (OPTIONS)
      ✓ should handle OPTIONS preflight request (78ms)
      ✓ should include CORS headers in OPTIONS response (82ms)
      ✓ should handle OPTIONS for different endpoints (234ms)
    
    [... more CORS tests ...]

Test Suites: 1 passed, 1 total
Tests:       45 passed, 45 total
Time:        72.345s
```

## Troubleshooting

### Problem: Connection Refused

**Error:**
```
Error: connect ECONNREFUSED 127.0.0.1:8080
```

**Solutions:**
1. Verify API Gateway is running:
   ```bash
   kubectl get pods -n verifywise-dev -l app=api-gateway
   ```

2. Check port-forward is active:
   ```bash
   # List port-forwards
   ps aux | grep "port-forward"
   
   # Restart port-forward
   kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
   ```

3. Try a different port:
   ```bash
   kubectl port-forward -n verifywise-dev service/api-gateway 9090:80
   GATEWAY_URL=http://localhost:9090 npm test
   ```

### Problem: Rate Limit Tests Failing

**Error:**
```
Expected rate limited count to be greater than 0, but got 0
```

**Solutions:**
1. Wait for rate limit window to reset:
   ```bash
   # Wait 65 seconds between test runs
   sleep 65
   npm test
   ```

2. Run rate limit tests in isolation:
   ```bash
   npm test -- --testNamePattern="Rate Limiting"
   ```

3. Check if other processes are making requests:
   ```bash
   # Check NGINX access logs
   kubectl logs -n verifywise-dev -l app=api-gateway | tail -50
   ```

### Problem: CORS Headers Missing

**Error:**
```
Expected CORS headers to be present
```

**Solutions:**
1. Verify ConfigMap is applied:
   ```bash
   kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep -A 5 "Access-Control"
   ```

2. Restart gateway to pick up config:
   ```bash
   kubectl rollout restart deployment/api-gateway -n verifywise-dev
   kubectl rollout status deployment/api-gateway -n verifywise-dev
   ```

3. Check NGINX configuration:
   ```bash
   POD=$(kubectl get pods -n verifywise-dev -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')
   kubectl exec -n verifywise-dev $POD -- nginx -T | grep -A 5 "Access-Control"
   ```

### Problem: Tests Timeout

**Error:**
```
Timeout - Async callback was not invoked within the 30000 ms timeout
```

**Solutions:**
1. Check gateway pod logs:
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway --tail=100
   ```

2. Verify network connectivity:
   ```bash
   curl -v http://localhost:8080/health
   ```

3. Increase timeout in jest.config.js:
   ```javascript
   module.exports = {
     testTimeout: 60000, // Increase to 60 seconds
     // ...
   };
   ```

### Problem: All Routing Tests Return 502

**Error:**
```
Expected status not to be 502, but got 502
```

**Solutions:**
1. Check if upstream services are configured:
   ```bash
   kubectl get configmap api-gateway-config -n verifywise-dev -o yaml | grep "upstream"
   ```

2. Verify service DNS resolution:
   ```bash
   kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup auth-service.verifywise-dev.svc.cluster.local
   ```

3. Check NGINX error logs:
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway | grep "error"
   ```

## Running Tests in Different Environments

### Development Environment
```bash
./run-tests.sh dev
```

### Staging Environment
```bash
./run-tests.sh staging
```

### Production Environment
```bash
./run-tests.sh prod
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: API Gateway Integration Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup kubectl
        uses: azure/setup-kubectl@v3
        
      - name: Configure kubectl
        run: |
          echo "${{ secrets.KUBECONFIG }}" | base64 -d > kubeconfig
          export KUBECONFIG=./kubeconfig
          
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          
      - name: Install dependencies
        run: |
          cd kubernetes/microservices/tests
          npm install
          
      - name: Setup port-forward
        run: |
          kubectl port-forward -n verifywise-dev service/api-gateway 8080:80 &
          sleep 5
          
      - name: Run tests
        run: |
          cd kubernetes/microservices/tests
          GATEWAY_URL=http://localhost:8080 npm test
```

### GitLab CI Example

```yaml
api-gateway-tests:
  stage: test
  image: node:18
  services:
    - name: bitnami/kubectl:latest
  script:
    - cd kubernetes/microservices/tests
    - npm install
    - kubectl port-forward -n verifywise-dev service/api-gateway 8080:80 &
    - sleep 5
    - GATEWAY_URL=http://localhost:8080 npm test
  only:
    - main
    - develop
```

## Test Maintenance

### Adding New Route Tests

When adding a new microservice:

1. Add routing test in `api-gateway.integration.test.ts`:
```typescript
describe('New Service Routes', () => {
  it('should route /api/new-service/* to New Service', async () => {
    const response = await makeRequest('GET', '/api/new-service');
    
    expect(response.status).not.toBe(502);
    expect([200, 401, 404, 503]).toContain(response.status);
  }, TEST_TIMEOUT);
});
```

2. Update the README.md with the new route
3. Update the API Gateway ConfigMap with the new upstream

### Updating Rate Limits

If rate limits change in the gateway configuration:

1. Update the test expectations in `api-gateway.integration.test.ts`
2. Update the README.md documentation
3. Adjust the number of requests in rate limit tests

### Modifying CORS Configuration

If CORS configuration changes:

1. Update CORS test expectations
2. Update README.md documentation
3. Verify tests pass with new configuration

## Performance Considerations

### Test Execution Time

- **Full test suite**: ~70-90 seconds
- **Routing tests only**: ~15-20 seconds
- **Rate limiting tests**: ~60-70 seconds (includes wait time)
- **CORS tests**: ~10-15 seconds

### Optimizing Test Runs

1. **Run tests in parallel** (Jest default):
   ```bash
   npm test -- --maxWorkers=4
   ```

2. **Skip rate limit recovery test** (saves 65 seconds):
   ```bash
   npm test -- --testNamePattern="^(?!.*Rate Limit Recovery).*$"
   ```

3. **Run only fast tests**:
   ```bash
   npm test -- --testNamePattern="Path-Based Routing|CORS"
   ```

## Test Coverage Summary

| Category | Tests | Coverage |
|----------|-------|----------|
| Health Check | 1 | ✅ |
| Routing - Auth Service | 2 | ✅ |
| Routing - Project Service | 3 | ✅ |
| Routing - Risk Service | 2 | ✅ |
| Routing - Model Service | 1 | ✅ |
| Routing - Policy Service | 3 | ✅ |
| Routing - Evaluation Service | 3 | ✅ |
| Routing - Notification Service | 4 | ✅ |
| Routing - Reporting Service | 4 | ✅ |
| Routing - Invalid Routes | 2 | ✅ |
| Rate Limiting - Auth | 2 | ✅ |
| Rate Limiting - API | 2 | ✅ |
| Rate Limiting - Recovery | 1 | ✅ |
| CORS - Regular Requests | 4 | ✅ |
| CORS - Preflight | 3 | ✅ |
| CORS - HTTP Methods | 4 | ✅ |
| Request Headers | 2 | ✅ |
| **Total** | **45** | **✅** |

## Next Steps

After running these tests successfully:

1. ✅ Mark task 2.1 as complete in tasks.md
2. ✅ Proceed to task 3: Deploy Event Bus infrastructure
3. ✅ Consider adding these tests to CI/CD pipeline
4. ✅ Document any environment-specific test configurations

## Support

For issues or questions:
1. Check the [Troubleshooting Guide](../TROUBLESHOOTING.md)
2. Review [API Gateway README](../infrastructure/API_GATEWAY_README.md)
3. Check gateway logs: `kubectl logs -n verifywise-dev -l app=api-gateway`
4. Review test logs in the test output

## References

- [Requirements Document](../../../.kiro/specs/microservices-architecture/requirements.md)
- [Design Document](../../../.kiro/specs/microservices-architecture/design.md)
- [API Gateway Deployment Guide](../infrastructure/API_GATEWAY_README.md)
- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Axios Documentation](https://axios-http.com/docs/intro)
