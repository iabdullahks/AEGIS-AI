# End-to-End Testing Guide

This guide covers the comprehensive end-to-end testing setup for the VerifyWise microservices architecture.

## Overview

The E2E testing suite validates complete user workflows across all microservices, ensuring that:
- Services communicate correctly via API Gateway
- Event-driven communication works between services
- Data consistency is maintained across service boundaries
- Complete user workflows function as expected
- Service contracts are maintained and compatible

## Test Types

### 1. End-to-End User Workflow Tests (`e2e-user-workflows.test.ts`)

Tests complete user journeys across multiple services:

- **User Registration and Login Flow**
  - User registration with Auth Service
  - JWT token-based authentication
  - Protected endpoint access validation

- **Project Creation with Risk Assessment**
  - AI project creation via Project Service
  - Automatic risk assessment triggering via Risk Service
  - Project milestone and task creation

- **Assessment Completion Workflow**
  - Compliance assessment creation
  - Assessment question answering
  - Assessment completion and compliance record generation

- **Policy Assignment and Acknowledgment**
  - Policy template creation via Policy Service
  - Policy publishing and distribution
  - User policy acknowledgment tracking

- **Model Registration and Evaluation**
  - AI model registration via Model Service
  - Automatic evaluation triggering via Evaluation Service
  - Model metrics recording and tracking

- **Notification Delivery**
  - Event-driven notification creation
  - Webhook configuration and triggering
  - Multi-channel notification delivery

- **Report Generation**
  - Executive and operational dashboard data aggregation
  - PDF/DOCX report generation via Reporting Service
  - Activity log and audit trail verification

### 2. Contract Tests (`contract-tests.test.ts`)

Validates API contracts between services:

- **Request/Response Structure Validation**
  - Correct HTTP methods and endpoints
  - Expected request body formats
  - Response data structure consistency

- **Cross-Service Contract Compatibility**
  - Consistent data formats (timestamps, IDs, etc.)
  - Standardized error response formats
  - Uniform pagination structures

- **Service-Specific Contract Tests**
  - Auth Service: Authentication and user management endpoints
  - Project Service: Project, assessment, and task management
  - Risk Service: Risk and vendor management
  - Model Service: Model registration and metrics
  - Policy Service: Policy and compliance framework management
  - Evaluation Service: Model evaluation and test suites
  - Notification Service: Notifications, integrations, and webhooks
  - Reporting Service: Dashboards, reports, and analytics

### 3. Integration Tests (`api-gateway.integration.test.ts`)

Tests API Gateway functionality:
- Path-based routing to microservices
- Rate limiting enforcement
- CORS configuration
- Request header propagation

## Prerequisites

### Infrastructure Requirements

1. **Kubernetes Cluster**: All microservices deployed and running
2. **API Gateway**: Kong or NGINX configured with routing rules
3. **Event Bus**: RabbitMQ or Kafka for inter-service communication
4. **Databases**: Each service's database initialized and accessible
5. **Monitoring**: Optional but recommended for debugging

### Environment Variables

Set the following environment variables before running tests:

```bash
# Required
export GATEWAY_URL="http://localhost:8080"  # API Gateway URL
export TEST_USER_EMAIL="e2e-test@verifywise.com"  # Test user email
export TEST_USER_PASSWORD="E2ETestPassword123!"  # Test user password

# Optional
export TEST_TIMEOUT="60000"  # Test timeout in milliseconds
export LOG_LEVEL="info"  # Logging level for tests
```

### Service Health Check

Ensure all services are healthy before running tests:

```bash
# Check API Gateway
curl -f http://localhost:8080/health

# Check individual services
curl -f http://localhost:8080/api/auth/health
curl -f http://localhost:8080/api/projects
curl -f http://localhost:8080/api/risks
curl -f http://localhost:8080/api/models
curl -f http://localhost:8080/api/policies
curl -f http://localhost:8080/api/evaluations
curl -f http://localhost:8080/api/notifications
curl -f http://localhost:8080/api/dashboard/executive
```

## Running Tests

### Quick Start

1. **Navigate to test directory**:
   ```bash
   cd verifywise-develop/kubernetes/microservices/tests
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set environment variables**:
   ```bash
   export GATEWAY_URL="http://localhost:8080"
   export TEST_USER_EMAIL="e2e-test@verifywise.com"
   export TEST_USER_PASSWORD="E2ETestPassword123!"
   ```

4. **Run all tests**:
   ```bash
   # Linux/macOS
   ./run-e2e-tests.sh
   
   # Windows
   run-e2e-tests.bat
   ```

### Individual Test Suites

Run specific test suites:

```bash
# Contract tests (fast, no side effects)
npm run test:contracts

# API Gateway integration tests
npm run test:integration

# End-to-end user workflow tests (comprehensive)
npm run test:e2e

# All tests
npm run test:all
```

### Test Options

```bash
# Run with verbose output
npm run test:verbose

# Run specific test file
npm test -- e2e-user-workflows.test.ts

# Run tests matching pattern
npm test -- --testNamePattern="User Registration"

# Run with custom timeout
npm test -- --testTimeout=90000
```

## Test Data Management

### Test User Management

The E2E tests create a test user with the configured email and password. The tests handle:
- User registration (creates user if doesn't exist)
- User login and token management
- Test data cleanup after test completion

### Data Isolation

Tests are designed to:
- Use unique identifiers (timestamps) to avoid conflicts
- Clean up created resources after test completion
- Handle existing data gracefully
- Not interfere with production data

### Test Data Cleanup

The test suite automatically cleans up:
- Created projects and associated resources
- Registered models and metrics
- Created policies and acknowledgments
- Generated reports and temporary files

## Troubleshooting

### Common Issues

1. **Service Unavailable Errors**
   ```
   Error: connect ECONNREFUSED 127.0.0.1:8080
   ```
   - Ensure API Gateway is running
   - Check GATEWAY_URL environment variable
   - Verify service deployments in Kubernetes

2. **Authentication Failures**
   ```
   Error: 401 Unauthorized
   ```
   - Verify Auth Service is running
   - Check test user credentials
   - Ensure JWT token generation is working

3. **Timeout Errors**
   ```
   Error: Timeout - Async callback was not invoked within the 30000ms timeout
   ```
   - Increase test timeout: `--testTimeout=60000`
   - Check service response times
   - Verify database connectivity

4. **Event Bus Communication Issues**
   ```
   Error: Events not received by subscriber services
   ```
   - Check RabbitMQ/Kafka connectivity
   - Verify event bus configuration
   - Check service event subscriptions

### Debugging Tips

1. **Enable Verbose Logging**:
   ```bash
   npm run test:verbose
   ```

2. **Run Single Test**:
   ```bash
   npm test -- --testNamePattern="should register a new user"
   ```

3. **Check Service Logs**:
   ```bash
   kubectl logs -f deployment/auth-service
   kubectl logs -f deployment/project-service
   ```

4. **Monitor API Gateway**:
   ```bash
   kubectl logs -f deployment/api-gateway
   ```

5. **Database Inspection**:
   ```bash
   # Connect to service databases to inspect test data
   kubectl exec -it postgres-pod -- psql -U postgres -d auth_service
   ```

## Test Reports

### Automated Reports

The test runner generates detailed reports:
- **Console Output**: Real-time test progress and results
- **Test Report File**: `e2e-test-report-YYYYMMDD-HHMMSS.txt`
- **Jest Coverage**: Optional code coverage reports

### Report Contents

- Test execution summary
- Individual test results
- Service availability status
- Performance metrics
- Error details and stack traces

### CI/CD Integration

The test suite is designed for CI/CD integration:

```yaml
# Example GitHub Actions workflow
- name: Run E2E Tests
  run: |
    cd kubernetes/microservices/tests
    export GATEWAY_URL="http://api-gateway:8080"
    export TEST_USER_EMAIL="ci-test@verifywise.com"
    export TEST_USER_PASSWORD="CITestPassword123!"
    ./run-e2e-tests.sh
```

## Best Practices

### Test Development

1. **Idempotent Tests**: Tests should be repeatable without side effects
2. **Unique Identifiers**: Use timestamps or UUIDs for test data
3. **Proper Cleanup**: Always clean up created resources
4. **Error Handling**: Handle service unavailability gracefully
5. **Timeouts**: Set appropriate timeouts for async operations

### Test Maintenance

1. **Regular Updates**: Keep tests in sync with API changes
2. **Contract Validation**: Update contract tests when APIs evolve
3. **Performance Monitoring**: Track test execution times
4. **Documentation**: Keep this guide updated with changes

### Production Considerations

1. **Separate Test Environment**: Never run E2E tests against production
2. **Test Data Isolation**: Use dedicated test databases
3. **Service Mocking**: Consider mocking external dependencies
4. **Load Testing**: Supplement E2E tests with load testing

## Contributing

When adding new E2E tests:

1. Follow existing test patterns and structure
2. Add appropriate cleanup logic
3. Update this documentation
4. Test against all supported environments
5. Consider both happy path and error scenarios

## Support

For issues with E2E testing:

1. Check service logs and health endpoints
2. Verify environment configuration
3. Review test output and error messages
4. Consult troubleshooting section above
5. Contact the development team for assistance