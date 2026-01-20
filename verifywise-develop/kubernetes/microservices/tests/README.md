# Microservices Integration, Property-Based, and End-to-End Tests

This directory contains comprehensive tests for the microservices architecture including integration tests, property-based tests, contract tests, and end-to-end user workflow tests.

## Test Types

### 1. Integration Tests
- **API Gateway Integration** (`api-gateway.integration.test.ts`): Path-based routing, rate limiting, and CORS
- **Infrastructure Property Tests** (`*.property.test.ts`): Event Bus and Service Registry property-based tests

### 2. End-to-End Tests
- **User Workflow Tests** (`e2e-user-workflows.test.ts`): Complete user journeys across all microservices
- **Contract Tests** (`contract-tests.test.ts`): API contract validation between services

### 3. Property-Based Tests
- **Event Bus Tests** (`event-bus.property.test.ts`): Event delivery guarantees
- **Service Registry Tests** (`service-registry.property.test.ts`): Service discovery consistency

## Quick Start

### Prerequisites
1. All microservices deployed to Kubernetes
2. API Gateway configured and running
3. Event Bus and Service Registry operational
4. Node.js (v18+) and npm installed

### Setup and Run All Tests

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set environment variables**:
   ```bash
   export GATEWAY_URL="http://localhost:8080"
   export TEST_USER_EMAIL="e2e-test@verifywise.com"
   export TEST_USER_PASSWORD="E2ETestPassword123!"
   ```

3. **Run comprehensive test suite**:
   ```bash
   # Linux/macOS
   ./run-e2e-tests.sh
   
   # Windows
   run-e2e-tests.bat
   ```

### Individual Test Suites

```bash
# Contract tests (fast, no side effects)
npm run test:contracts

# API Gateway integration tests
npm run test:integration

# End-to-end user workflow tests (comprehensive)
npm run test:e2e

# Property-based tests
npm test -- "*property*.test.ts"

# All tests
npm run test:all
```

## Comprehensive Testing Documentation

For detailed information about E2E testing, troubleshooting, and best practices, see:
- **[E2E_TESTING_GUIDE.md](E2E_TESTING_GUIDE.md)** - Complete guide for end-to-end testing

## Requirements Validation

These tests validate:

### API Gateway Tests
- **Path-based routing** to different backend services (Requirement 2.2)
- **Rate limiting** functionality (Requirement 2.4)
- **CORS configuration** (Requirement 2.4)

### Event Bus Property Tests
- **Property 4: Event Delivery Guarantee** - Events are delivered to all subscribers at least once (Requirement 3.4)

### Service Registry Property Tests
- **Property 6: Service Discovery Consistency** - Registered services are discoverable (Requirements 5.3, 5.6)

## Prerequisites

1. **Infrastructure must be deployed** to Kubernetes cluster:
   - API Gateway (for integration tests)
   - Event Bus / RabbitMQ (for event bus property tests)
   - Service Registry / Consul (for service registry property tests)
2. **Node.js** (v18 or higher)
3. **npm** or **yarn**
4. **kubectl** configured to access your cluster

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Ensure infrastructure components are deployed:
   ```bash
   # Check if API Gateway is running
   kubectl get pods -n verifywise-dev -l app=api-gateway
   
   # Check if Event Bus (RabbitMQ) is running
   kubectl get pods -n verifywise-dev -l app=rabbitmq
   
   # Check if Service Registry (Consul) is running
   kubectl get pods -n verifywise-dev -l app=consul
   
   # If not deployed, deploy them first
   cd ../scripts
   ./deploy-api-gateway.sh dev
   ./deploy-event-bus.sh
   ./deploy-service-registry.sh
   ```

3. Set up port forwarding to access the components:
   ```bash
   # API Gateway
   kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
   
   # RabbitMQ (Event Bus)
   kubectl port-forward -n verifywise-dev service/rabbitmq 5672:5672
   
   # Consul (Service Registry)
   kubectl port-forward -n verifywise-dev service/consul-ui 8500:8500
   ```

## Running Tests

### Run all tests
```bash
npm test
```

### Run specific test suites

#### API Gateway Integration Tests
```bash
npm test api-gateway.integration.test.ts
```

#### Event Bus Property Tests
```bash
npm test event-bus.property.test.ts
```

#### Service Registry Property Tests
```bash
npm test service-registry.property.test.ts
```

### Run tests with verbose output
```bash
npm run test:verbose
```

### Run tests in watch mode (for development)
```bash
npm run test:watch
```

### Run with custom URLs
```bash
# API Gateway
GATEWAY_URL=http://localhost:8080 npm test api-gateway.integration.test.ts

# Event Bus
RABBITMQ_URL=amqp://verifywise:verifywise@localhost:5672 npm test event-bus.property.test.ts

# Service Registry
CONSUL_URL=http://localhost:8500 npm test service-registry.property.test.ts
```

### Run against LoadBalancer IP (if available)
```bash
GATEWAY_IP=$(kubectl get service api-gateway -n verifywise-dev -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
GATEWAY_URL=http://$GATEWAY_IP npm test
```

## Test Structure

### 1. Path-Based Routing Tests
Tests that verify requests are routed to the correct backend service based on URL path:

- **Auth Service**: `/api/auth/*`, `/api/users/*`
- **Project Service**: `/api/projects/*`, `/api/assessments/*`, `/api/tasks/*`
- **Risk Service**: `/api/risks/*`, `/api/vendors/*`
- **Model Service**: `/api/models/*`
- **Policy Service**: `/api/policies/*`, `/api/policy-templates/*`, `/api/compliance-frameworks/*`
- **Evaluation Service**: `/api/evaluations/*`, `/api/test-suites/*`, `/api/benchmarks/*`
- **Notification Service**: `/api/notifications/*`, `/api/integrations/*`, `/api/webhooks/*`, `/api/automation-rules/*`
- **Reporting Service**: `/api/reports/*`, `/api/dashboard/*`, `/api/activity-logs/*`, `/api/metrics/*`

**Expected Behavior**: 
- Valid routes should NOT return 502 (Bad Gateway)
- May return 404, 401, 503 if service is not deployed or requires auth
- Invalid routes should return 404

### 2. Rate Limiting Tests
Tests that verify rate limiting is enforced according to configuration:

- **Auth endpoints**: 20 requests/minute + 10 burst
- **API endpoints**: 100 requests/minute + 20 burst

**Expected Behavior**:
- Requests within limit should be allowed
- Requests exceeding limit should return 429 (Too Many Requests)
- Rate limit should reset after the time window expires

**Note**: Rate limit tests may take up to 90 seconds to complete due to waiting for rate limit windows to reset.

### 3. CORS Configuration Tests
Tests that verify CORS headers are properly configured:

- **Regular requests**: Should include CORS headers
- **OPTIONS preflight**: Should return 204 with CORS headers
- **All HTTP methods**: GET, POST, PUT, DELETE should include CORS headers

**Expected Behavior**:
- `Access-Control-Allow-Origin: *` (development)
- `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS`
- `Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With`
- `Access-Control-Max-Age: 1728000`
- OPTIONS requests should return 204 No Content

## Test Expectations

### When Backend Services Are Not Deployed

The tests are designed to validate **gateway behavior**, not backend service functionality. Therefore:

- **Routing tests** will pass if the gateway routes correctly (even if backend returns 404 or 503)
- **Rate limiting tests** will pass if rate limits are enforced at the gateway level
- **CORS tests** will pass if CORS headers are added by the gateway

### When Backend Services Are Deployed

If backend services are deployed and healthy:
- Routing tests may return 200 or 401 (depending on authentication)
- All other test expectations remain the same

## Troubleshooting

### Tests fail with connection errors

**Problem**: Cannot connect to gateway
```
Error: connect ECONNREFUSED 127.0.0.1:8080
```

**Solution**: 
1. Verify API Gateway is running:
   ```bash
   kubectl get pods -n verifywise-dev -l app=api-gateway
   ```
2. Ensure port-forward is active:
   ```bash
   kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
   ```

### Rate limit tests are flaky

**Problem**: Rate limit tests sometimes pass, sometimes fail

**Solution**: 
1. Ensure no other processes are making requests to the gateway
2. Wait for rate limit windows to fully reset between test runs
3. Run rate limit tests in isolation:
   ```bash
   npm test -- --testNamePattern="Rate Limiting"
   ```

### CORS tests fail

**Problem**: CORS headers not present

**Solution**:
1. Verify ConfigMap is correctly applied:
   ```bash
   kubectl get configmap api-gateway-config -n verifywise-dev -o yaml
   ```
2. Restart gateway to pick up config changes:
   ```bash
   kubectl rollout restart deployment/api-gateway -n verifywise-dev
   ```

### Tests timeout

**Problem**: Tests exceed 30 second timeout

**Solution**:
1. Check gateway pod logs for errors:
   ```bash
   kubectl logs -n verifywise-dev -l app=api-gateway
   ```
2. Verify network connectivity to cluster
3. Increase timeout in jest.config.js if needed

## CI/CD Integration

To run these tests in CI/CD pipelines:

```bash
# Example GitHub Actions workflow
- name: Setup port-forward
  run: |
    kubectl port-forward -n verifywise-dev service/api-gateway 8080:80 &
    sleep 5

- name: Run integration tests
  run: |
    cd kubernetes/microservices/tests
    npm install
    GATEWAY_URL=http://localhost:8080 npm test
```

## Test Coverage

### API Gateway Integration Tests
These integration tests cover:
- ✅ Path-based routing to all 8 microservices
- ✅ Rate limiting for auth endpoints (20 req/min)
- ✅ Rate limiting for API endpoints (100 req/min)
- ✅ Rate limit recovery after window expiration
- ✅ CORS headers on regular requests
- ✅ CORS preflight (OPTIONS) handling
- ✅ CORS headers on all HTTP methods
- ✅ Invalid route handling (404)
- ✅ Request header propagation

### Event Bus Property Tests
These property-based tests cover:
- ✅ Event delivery to all subscribers (at-least-once guarantee)
- ✅ Multiple events published rapidly
- ✅ Events delivered to late subscribers (durable queues)
- ✅ Routing key-based filtering
- ✅ 100+ iterations per property for comprehensive coverage

### Service Registry Property Tests
These property-based tests cover:
- ✅ Service discovery for registered instances
- ✅ Multiple instance discovery
- ✅ Tag-based filtering
- ✅ Service deregistration
- ✅ Metadata preservation
- ✅ Non-existent service queries
- ✅ Idempotent registration
- ✅ 100+ iterations per property for comprehensive coverage

## Test Files

- **api-gateway.integration.test.ts** - Integration tests for API Gateway routing, rate limiting, and CORS
- **event-bus.property.test.ts** - Property-based tests for Event Bus (RabbitMQ) event delivery
- **service-registry.property.test.ts** - Property-based tests for Service Registry (Consul) service discovery
- **SERVICE_REGISTRY_PROPERTY_TESTS.md** - Detailed documentation for service registry property tests
- **EVENT_BUS_PROPERTY_TESTS.md** - Detailed documentation for event bus property tests

## Future Enhancements

- [ ] Add tests for JWT validation at gateway level
- [ ] Add tests for request/response caching
- [ ] Add tests for circuit breaker behavior
- [ ] Add tests for request body size limits
- [ ] Add performance/load testing
- [ ] Add tests for different environments (staging, prod)

## References

- [API Gateway Design Document](../.kiro/specs/microservices-architecture/design.md)
- [API Gateway Requirements](../.kiro/specs/microservices-architecture/requirements.md)
- [API Gateway Deployment Guide](../infrastructure/API_GATEWAY_README.md)
- [Event Bus Deployment Guide](../EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Service Registry Deployment Guide](../SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md)
- [Service Registry Property Tests Documentation](./SERVICE_REGISTRY_PROPERTY_TESTS.md)
- [Event Bus Property Tests Documentation](./EVENT_BUS_PROPERTY_TESTS.md)
