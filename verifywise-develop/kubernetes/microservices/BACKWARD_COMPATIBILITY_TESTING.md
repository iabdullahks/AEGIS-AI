# Backward Compatibility Testing Guide

This guide covers the comprehensive backward compatibility testing suite for the VerifyWise microservices migration. The tests ensure that all existing frontend API calls continue to work correctly after the migration.

## Overview

The backward compatibility testing suite validates:

1. **API Endpoint Availability** - All existing API endpoints remain accessible
2. **Response Format Compatibility** - API responses maintain expected structure
3. **Feature Flag Functionality** - Seamless switching between microservices and monolith
4. **Data Consistency** - Data integrity across services during migration
5. **Performance Regression** - Response times remain acceptable

## Requirements Validated

- **Requirement 1.3**: Maintain backward compatibility with existing frontend
- **Requirement 10.3**: Support running monolithic and microservices in parallel
- **Requirement 10.4**: Support feature flags to toggle between implementations
- **Requirement 10.5**: Provide migration path for existing data
- **Requirement 10.6**: Ensure data consistency and zero data loss

## Test Structure

```
kubernetes/microservices/
├── tests/
│   ├── backward-compatibility.test.ts    # Main test suite
│   ├── jest.config.js                    # Jest configuration
│   ├── jest.setup.js                     # Test setup
│   ├── package.json                      # Test dependencies
│   └── tsconfig.json                     # TypeScript config
└── scripts/
    ├── validate-backward-compatibility.ts # Main validation script
    ├── test-feature-flags.ts             # Feature flag testing
    ├── validate-data-consistency.ts      # Data consistency validation
    ├── test-backward-compatibility.sh    # Linux/Mac runner
    └── test-backward-compatibility.bat   # Windows runner
```

## Prerequisites

### Required Tools

- **Node.js** (v16 or higher)
- **npm** or **yarn**
- **kubectl** (for Kubernetes operations)
- **curl** (for API testing)

### Required Infrastructure

- **API Gateway** running and accessible
- **Kubernetes cluster** with microservices deployed
- **Database services** accessible for data consistency checks

## Running the Tests

### Quick Start

```bash
# Linux/Mac
./kubernetes/microservices/scripts/test-backward-compatibility.sh

# Windows
kubernetes\microservices\scripts\test-backward-compatibility.bat
```

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `API_GATEWAY_URL` | `http://localhost:8080` | API Gateway endpoint |
| `NAMESPACE` | `verifywise-dev` | Kubernetes namespace |
| `TIMEOUT` | `300` | Test timeout in seconds |

### Manual Execution

```bash
# Set environment variables
export API_GATEWAY_URL="http://localhost:8080"
export NAMESPACE="verifywise-dev"

# Install dependencies
cd kubernetes/microservices/tests
npm install

# Run comprehensive validation
ts-node ../scripts/validate-backward-compatibility.ts

# Or run individual test suites
npm test -- backward-compatibility.test.ts
```

## Test Suites

### 1. API Compatibility Tests

Tests all existing API endpoints to ensure they remain accessible and return expected responses.

**Endpoints Tested:**
- Authentication: `/api/auth/*`
- User Management: `/api/users/*`
- Project Management: `/api/projects/*`, `/api/assessments/*`, `/api/tasks/*`
- Risk Management: `/api/risks/*`, `/api/vendors/*`
- Model Management: `/api/models/*`
- Policy Management: `/api/policies/*`, `/api/policy-templates/*`
- Evaluation: `/api/evaluations/*`
- Notifications: `/api/notifications/*`, `/api/integrations/*`
- Reporting: `/api/reports/*`, `/api/dashboard/*`

**Success Criteria:**
- 80% of endpoints return non-404, non-5xx responses
- Response times under 10 seconds
- Proper error handling for invalid requests

### 2. Feature Flag Tests

Validates that feature flags correctly route requests between microservices and monolith.

**Tests:**
- Auth Service toggle (`FEATURE_FLAG_AUTH_SERVICE_ENABLED`)
- Request routing verification
- Response consistency between backends

**Success Criteria:**
- All feature flags toggle correctly
- No routing errors during switches
- Consistent response formats

### 3. Data Consistency Tests

Ensures data integrity across services and validates cross-service references.

**Checks:**
- User data consistency between Auth Service and other services
- Project-assessment relationship integrity
- Cross-service reference validation
- Event-driven data synchronization

**Success Criteria:**
- All data consistency checks pass
- Cross-service references remain valid
- Event propagation works correctly

### 4. Performance Regression Tests

Validates that response times remain acceptable after migration.

**Metrics:**
- Health check: < 1 second
- Basic API calls: < 5 seconds
- Dashboard queries: < 10 seconds

**Success Criteria:**
- All endpoints meet performance thresholds
- No significant regression from baseline

## Test Output

### Successful Run

```
🚀 Starting Comprehensive Backward Compatibility Validation
API Gateway URL: http://localhost:8080
Timestamp: 2024-01-15T10:30:00.000Z

✅ Infrastructure check passed
🧪 Running API Compatibility Tests...
    ✅ POST /api/auth/login: 401
    ✅ GET /api/users: 200
    ✅ GET /api/projects: 200
    ...

🧪 Running Feature Flag Tests...
    ✅ Auth Service Feature Flag passed
    ✅ User Management Feature Flag passed

🧪 Running Data Consistency Tests...
    ✅ User Data Consistency passed
    ✅ Project Data Consistency passed
    ✅ Cross-Service References passed
    ✅ Event Consistency passed

🧪 Running Performance Regression Tests...
    ✅ /health: 45ms
    ✅ /api/users: 234ms
    ✅ /api/projects: 456ms

📊 Backward Compatibility Test Report
==================================================

Overall Results:
  Tests Passed: 4/4
  Success Rate: 100.0%
  Total Duration: 45.2s

Detailed Results:
  ✅ API Compatibility Tests (12.3s)
     32/35 endpoints working (91.4%)
  ✅ Feature Flag Tests (15.7s)
     2/2 feature flag tests passed
  ✅ Data Consistency Tests (8.9s)
     4/4 consistency checks passed
  ✅ Performance Regression Tests (8.3s)
     4/4 endpoints under 5000ms

🎉 All backward compatibility tests passed!
   The microservices migration maintains full backward compatibility.
```

### Failed Run

```
❌ Some backward compatibility tests failed!

📊 Backward Compatibility Test Report
==================================================

Overall Results:
  Tests Passed: 2/4
  Success Rate: 50.0%
  Total Duration: 67.8s

Detailed Results:
  ❌ API Compatibility Tests (18.4s)
     Error: 5 endpoints returning 404 errors
  ✅ Feature Flag Tests (22.1s)
     2/2 feature flag tests passed
  ❌ Data Consistency Tests (15.2s)
     2/4 consistency checks passed
  ✅ Performance Regression Tests (12.1s)
     4/4 endpoints under 5000ms

❌ Some backward compatibility tests failed!
   Review the failed tests and fix issues before proceeding.
```

## Troubleshooting

### Common Issues

#### API Gateway Not Accessible

```
❌ API Gateway is not accessible at http://localhost:8080
```

**Solutions:**
- Verify API Gateway is running: `kubectl get pods -n verifywise-dev`
- Check port forwarding: `kubectl port-forward svc/api-gateway 8080:80 -n verifywise-dev`
- Verify service status: `kubectl get svc -n verifywise-dev`

#### Authentication Failures

```
⚠️ Authentication setup failed, some tests may not work
```

**Solutions:**
- Check Auth Service status: `kubectl get pods -l app=auth-service -n verifywise-dev`
- Verify database connectivity
- Check service logs: `kubectl logs -l app=auth-service -n verifywise-dev`

#### Feature Flag Toggle Failures

```
❌ Failed to set feature flag FEATURE_FLAG_AUTH_SERVICE_ENABLED
```

**Solutions:**
- Verify kubectl access to cluster
- Check ConfigMap exists: `kubectl get configmap api-gateway-jwt-config -n verifywise-dev`
- Verify deployment permissions

#### Data Consistency Failures

```
❌ User count mismatch: API=25, DB=30
```

**Solutions:**
- Check data migration status
- Verify event bus connectivity
- Review service logs for errors
- Run data reconciliation scripts

### Debug Mode

Enable verbose logging by setting environment variables:

```bash
export DEBUG=true
export LOG_LEVEL=debug
```

### Manual Verification

If automated tests fail, manually verify endpoints:

```bash
# Test API Gateway health
curl -v http://localhost:8080/health

# Test authentication
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test"}'

# Test with authentication
curl -H "Authorization: Bearer <token>" \
  http://localhost:8080/api/users
```

## Integration with CI/CD

### GitHub Actions

```yaml
name: Backward Compatibility Tests

on:
  pull_request:
    paths:
      - 'services/**'
      - 'kubernetes/**'

jobs:
  backward-compatibility:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Setup Kubernetes
        uses: helm/kind-action@v1.4.0
        
      - name: Deploy Infrastructure
        run: |
          kubectl apply -f kubernetes/microservices/infrastructure/
          
      - name: Run Backward Compatibility Tests
        run: |
          ./kubernetes/microservices/scripts/test-backward-compatibility.sh
        env:
          API_GATEWAY_URL: http://localhost:8080
```

### Pre-deployment Validation

Include backward compatibility tests in your deployment pipeline:

```bash
# Before deploying to production
./scripts/test-backward-compatibility.sh

# Only proceed if tests pass
if [ $? -eq 0 ]; then
  echo "✅ Backward compatibility verified, proceeding with deployment"
  kubectl apply -f production/
else
  echo "❌ Backward compatibility tests failed, aborting deployment"
  exit 1
fi
```

## Best Practices

1. **Run Tests Regularly**: Execute tests after any API changes
2. **Monitor Performance**: Track response time trends over time
3. **Validate Feature Flags**: Test flag toggles before production deployment
4. **Data Backup**: Always backup data before running consistency tests
5. **Gradual Rollout**: Use feature flags for gradual traffic migration
6. **Rollback Plan**: Have rollback procedures ready if tests fail

## Contributing

When adding new API endpoints or modifying existing ones:

1. Update the endpoint list in `backward-compatibility.test.ts`
2. Add appropriate test data and expected responses
3. Update feature flag tests if new services are added
4. Run the full test suite before submitting changes
5. Update this documentation if test procedures change

## Support

For issues with backward compatibility testing:

1. Check the troubleshooting section above
2. Review service logs: `kubectl logs -l app=<service-name> -n verifywise-dev`
3. Verify infrastructure status: `kubectl get all -n verifywise-dev`
4. Contact the DevOps team for cluster-related issues