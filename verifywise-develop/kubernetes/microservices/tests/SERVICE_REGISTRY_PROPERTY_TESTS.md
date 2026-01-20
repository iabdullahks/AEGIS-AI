# Service Registry Property-Based Tests

## Overview

This document describes the property-based tests for the Service Registry (Consul) that validate **Property 6: Service Discovery Consistency**.

## Property Being Tested

**Property 6: Service Discovery Consistency**

*For any healthy service instance registered with the Service Registry, the registry should return that instance's location when queried, ensuring discoverable services.*

**Validates Requirements**: 5.3, 5.6

## Test Suite

The test suite is located in `service-registry.property.test.ts` and includes the following property-based tests:

### 1. Basic Service Discovery

**Property**: For all registered services, querying the registry returns the service location.

**Test**: Registers a service with random parameters (name, address, port, tags) and verifies that:
- The service is discoverable via the registry
- The returned location matches the registered location
- All metadata (address, port, tags) is preserved

**Generators**:
- Service names: `auth-service`, `project-service`, `risk-service`, `model-service`, `policy-service`
- IP addresses: Private IP range (10.x.x.x)
- Ports: 3000-9000
- Tags: Various combinations of `microservice`, `v1`, `v2`, `production`, `staging`, `test`

### 2. Multiple Instance Discovery

**Property**: When multiple instances of the same service are registered, all instances should be discoverable.

**Test**: Registers 2-5 instances of the same service and verifies that:
- All instances are returned when querying the service
- Each instance has the correct address and port
- No duplicate instances are created

**Generators**:
- Service names: `auth-service`, `project-service`, `notification-service`
- Instance count: 2-5
- Base port: 3000-8000 (each instance gets basePort + instanceIndex)

### 3. Tag-Based Filtering

**Property**: Services with different tags should be filterable and tags should be preserved.

**Test**: Registers services with specific version and environment tags and verifies that:
- Tags are preserved in the registry
- Services can be filtered by tags
- All expected tags are present in query results

**Generators**:
- Service names: `model-service`, `evaluation-service`, `reporting-service`
- Version tags: `v1`, `v2`, `v3`
- Environment tags: `production`, `staging`, `development`

### 4. Service Deregistration

**Property**: Deregistered services should not be discoverable.

**Test**: Registers a service, verifies it's discoverable, deregisters it, and verifies that:
- The service is discoverable after registration
- The service is not discoverable after deregistration
- Deregistration is complete and consistent

**Generators**:
- Service names: `auth-service`, `notification-service`, `policy-service`
- IP addresses: Private IP range (10.x.x.x)
- Ports: 3000-9000

### 5. Metadata Preservation

**Property**: Service metadata should be preserved and retrievable.

**Test**: Registers services with custom metadata and verifies that:
- All metadata fields are preserved
- Metadata is returned in query results
- Metadata values match what was registered

**Generators**:
- Service names: `risk-service`, `model-service`, `project-service`
- Metadata fields:
  - version: `1.0.0`, `1.1.0`, `2.0.0`
  - environment: `test`, `staging`, `production`
  - region: `us-east-1`, `us-west-2`, `eu-west-1`

### 6. Non-Existent Service Queries

**Property**: Querying non-existent services should return empty results.

**Test**: Queries random non-existent service names and verifies that:
- Empty array is returned, or
- 404 error is returned (both are acceptable)

**Generators**:
- Random service names: 10-30 character strings with prefix `nonexistent-service-`

### 7. Idempotent Registration

**Property**: Service registration should be idempotent (re-registering the same service should not create duplicates).

**Test**: Registers a service, re-registers the same service, and verifies that:
- Service is still discoverable
- Only one instance exists (no duplicates)
- Service details remain unchanged

**Generators**:
- Service names: `auth-service`, `project-service`
- IP addresses: Private IP range (10.x.x.x)
- Ports: 3000-9000

## Test Configuration

### Minimum Runs

Each property test runs a minimum of **100 iterations** to ensure comprehensive coverage across the input space.

### Timeout

Each test has a timeout of **60 seconds** to accommodate:
- Service registration delays
- Network latency
- Consul propagation time
- Multiple test iterations

### Test Framework

- **Property-Based Testing**: fast-check
- **Test Runner**: Jest
- **HTTP Client**: axios

## Prerequisites

### 1. Consul Service Registry Deployed

The Consul service registry must be deployed to Kubernetes:

```bash
cd verifywise-develop/kubernetes/microservices/scripts
./deploy-service-registry.sh
```

### 2. Environment Variables

Set the `CONSUL_URL` environment variable:

```bash
# For local development with port-forward
export CONSUL_URL=http://localhost:8500

# For Minikube
export CONSUL_URL=http://$(minikube ip):30850

# For Kind or other clusters (use port-forward)
kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev
export CONSUL_URL=http://localhost:8500
```

### 3. Network Access

Ensure the test environment can access Consul:
- Port 8500 must be accessible
- Network policies must allow connections
- Firewall rules must permit traffic

## Running the Tests

### Install Dependencies

```bash
cd verifywise-develop/kubernetes/microservices/tests
npm install
```

### Run All Tests

```bash
npm test
```

### Run Only Service Registry Tests

```bash
npm test service-registry.property.test.ts
```

### Run with Verbose Output

```bash
npm run test:verbose service-registry.property.test.ts
```

### Run with Custom Consul URL

```bash
CONSUL_URL=http://localhost:8500 npm test service-registry.property.test.ts
```

## Expected Output

### Successful Test Run

```
Service Registry Property-Based Tests
  Property 6: Service Discovery Consistency
    ✓ should return location for any registered healthy service instance (45000ms)
    ✓ should return all registered instances when multiple instances exist (50000ms)
    ✓ should return services matching tag filters (42000ms)
    ✓ should not return deregistered services (38000ms)
    ✓ should preserve and return service metadata (40000ms)
    ✓ should return empty results for non-existent services (35000ms)
    ✓ should handle re-registration of the same service idempotently (43000ms)

Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
```

### Test Failure

If a property test fails, fast-check will provide a counterexample:

```
Property failed after 23 tests
{ serviceName: 'auth-service', address: '10.45.123.67', port: 5432, tags: ['microservice', 'v2'] }
Shrunk 5 time(s)
Got error: Expected service to be discoverable but was not found
```

## Troubleshooting

### Consul Not Accessible

**Error**: `Failed to connect to Consul at http://localhost:8500`

**Solutions**:
1. Verify Consul is running:
   ```bash
   kubectl get pods -n verifywise-dev -l app=consul
   ```

2. Check port-forward is active:
   ```bash
   kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev
   ```

3. Verify CONSUL_URL is set correctly:
   ```bash
   echo $CONSUL_URL
   ```

### Tests Timing Out

**Error**: `Timeout - Async callback was not invoked within the 60000 ms timeout`

**Solutions**:
1. Increase timeout in jest.config.js:
   ```javascript
   testTimeout: 90000  // 90 seconds
   ```

2. Check Consul performance:
   ```bash
   kubectl exec -n verifywise-dev consul-0 -- consul monitor
   ```

3. Reduce number of test runs (for debugging):
   ```typescript
   { numRuns: 10 }  // Instead of MIN_RUNS (100)
   ```

### Service Registration Failures

**Error**: `Service registration failed`

**Solutions**:
1. Check Consul logs:
   ```bash
   kubectl logs -n verifywise-dev -l app=consul --tail=100
   ```

2. Verify network policies allow registration:
   ```bash
   kubectl get networkpolicies -n verifywise-dev
   ```

3. Test manual registration:
   ```bash
   kubectl exec -n verifywise-dev consul-0 -- consul services register -name=test -address=127.0.0.1 -port=8080
   ```

### Cleanup Issues

**Error**: Services not being deregistered properly

**Solutions**:
1. Manually deregister test services:
   ```bash
   kubectl exec -n verifywise-dev consul-0 -- consul catalog services
   kubectl exec -n verifywise-dev consul-0 -- consul services deregister -id=<service-id>
   ```

2. Restart Consul (last resort):
   ```bash
   kubectl delete pod -n verifywise-dev -l app=consul
   ```

## Integration with CI/CD

### GitHub Actions Example

```yaml
name: Service Registry Property Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Kubernetes
        uses: helm/kind-action@v1
        
      - name: Deploy Consul
        run: |
          cd kubernetes/microservices/scripts
          ./deploy-service-registry.sh
          
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          
      - name: Install Dependencies
        run: |
          cd kubernetes/microservices/tests
          npm install
          
      - name: Port Forward Consul
        run: |
          kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev &
          sleep 5
          
      - name: Run Property Tests
        env:
          CONSUL_URL: http://localhost:8500
        run: |
          cd kubernetes/microservices/tests
          npm test service-registry.property.test.ts
```

## Maintenance

### Adding New Properties

To add new property-based tests:

1. Identify the property to test
2. Define the generators for input data
3. Write the test using `fc.asyncProperty`
4. Set appropriate timeout and numRuns
5. Add cleanup in finally block
6. Document the property in this file

### Updating Generators

When updating generators:
- Ensure they cover the full input space
- Consider edge cases (empty strings, boundary values)
- Use filters to exclude invalid inputs
- Document any constraints

### Performance Optimization

If tests are slow:
- Reduce numRuns for development (increase for CI)
- Use more specific generators to reduce invalid inputs
- Optimize cleanup operations
- Consider parallel test execution

## References

- [fast-check Documentation](https://github.com/dubzzz/fast-check)
- [Property-Based Testing Guide](https://hypothesis.works/articles/what-is-property-based-testing/)
- [Consul HTTP API](https://www.consul.io/api-docs)
- [Service Registry Design](../.kiro/specs/microservices-architecture/design.md)
- [Service Registry Requirements](../.kiro/specs/microservices-architecture/requirements.md)

## Support

For issues or questions:
1. Check the [Troubleshooting](#troubleshooting) section
2. Review Consul logs
3. Verify network connectivity
4. Consult the main test documentation
5. Contact the DevOps team

