# Service Registry Property Tests - Quick Start

## Prerequisites

1. Consul deployed to Kubernetes
2. Port-forward active to Consul
3. Node.js and npm installed

## Quick Setup

```bash
# 1. Deploy Consul (if not already deployed)
cd verifywise-develop/kubernetes/microservices/scripts
./deploy-service-registry.sh

# 2. Verify Consul is running
kubectl get pods -n verifywise-dev -l app=consul

# 3. Set up port-forward
kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev

# 4. Install test dependencies
cd ../tests
npm install

# 5. Run the tests
CONSUL_URL=http://localhost:8500 npm test service-registry.property.test.ts
```

## Expected Output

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

## Troubleshooting

### Connection Refused

```bash
# Check Consul is running
kubectl get pods -n verifywise-dev -l app=consul

# Restart port-forward
kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev
```

### Tests Timeout

```bash
# Check Consul logs
kubectl logs -n verifywise-dev -l app=consul --tail=50

# Verify Consul is healthy
kubectl exec -n verifywise-dev consul-0 -- consul members
```

### Service Registration Fails

```bash
# Test manual registration
kubectl exec -n verifywise-dev consul-0 -- consul services register -name=test -address=127.0.0.1 -port=8080

# Check Consul catalog
kubectl exec -n verifywise-dev consul-0 -- consul catalog services
```

## What's Being Tested

**Property 6: Service Discovery Consistency**

For any healthy service instance registered with the Service Registry, the registry should return that instance's location when queried.

The tests verify:
- ✅ Registered services are discoverable
- ✅ Multiple instances are all returned
- ✅ Tags are preserved and filterable
- ✅ Deregistered services are not discoverable
- ✅ Metadata is preserved
- ✅ Non-existent services return empty results
- ✅ Re-registration is idempotent

Each property is tested with **100+ random inputs** to ensure comprehensive coverage.

## More Information

See [SERVICE_REGISTRY_PROPERTY_TESTS.md](./SERVICE_REGISTRY_PROPERTY_TESTS.md) for detailed documentation.
