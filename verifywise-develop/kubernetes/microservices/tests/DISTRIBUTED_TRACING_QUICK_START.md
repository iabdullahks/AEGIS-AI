# Distributed Tracing Tests - Quick Start Guide

## Overview

Property-based tests for validating distributed tracing continuity across microservices.

**Property 9**: For any request flowing through multiple services, each service should propagate the correlation ID to downstream services, ensuring complete trace continuity.

## Quick Setup

### 1. Deploy Jaeger

```bash
# Deploy Jaeger to monitoring namespace
kubectl apply -f kubernetes/microservices/infrastructure/jaeger-setup.yaml

# Verify deployment
kubectl get pods -n monitoring -l app=jaeger

# Wait for Jaeger to be ready
kubectl wait --for=condition=ready pod -l app=jaeger -n monitoring --timeout=120s
```

### 2. Set Up Port Forwarding

```bash
# Forward Jaeger Query UI (for tests)
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686 &

# Forward API Gateway (if testing locally)
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80 &
```

### 3. Run Tests

```bash
# Navigate to tests directory
cd verifywise-develop/kubernetes/microservices/tests

# Run distributed tracing tests
npm test -- distributed-tracing.property.test.ts
```

## Environment Variables

```bash
# Optional: Override default URLs
export JAEGER_QUERY_URL=http://localhost:16686
export API_GATEWAY_URL=http://localhost:8080
```

## Test Coverage

The test suite validates 7 key properties:

1. ✅ **Correlation ID Propagation** - IDs appear in all spans
2. ✅ **Parent-Child Relationships** - Valid span hierarchy
3. ✅ **Timing Information** - All spans have timestamps
4. ✅ **Chronological Ordering** - Parent starts before child
5. ✅ **Service Name Information** - All spans identify their service
6. ✅ **Root Span Existence** - Each trace has a root
7. ✅ **Trace Isolation** - Concurrent requests create separate traces

## Expected Output

```
PASS  ./distributed-tracing.property.test.ts
  Distributed Tracing Property-Based Tests
    Property 9: Distributed Tracing Continuity
      ✓ should propagate correlation ID through all services (15234ms)
      ✓ should maintain valid parent-child relationships (14892ms)
      ✓ should include timing information in all spans (15103ms)
      ✓ should have chronologically ordered spans (14756ms)
      ✓ should include service name in all spans (15421ms)
      ✓ should have exactly one root span per trace (14998ms)
      ✓ should create separate traces for concurrent requests (15567ms)

Test Suites: 1 passed, 1 total
Tests:       7 passed, 7 total
Time:        106.971s
```

## Troubleshooting

### Jaeger Not Accessible

```bash
# Check Jaeger status
kubectl get pods -n monitoring -l app=jaeger

# Check Jaeger logs
kubectl logs -n monitoring -l app=jaeger

# Verify port forwarding
curl http://localhost:16686/api/services
```

### No Traces Found

1. **Check service instrumentation**:
   ```bash
   kubectl logs -n verifywise-dev <service-pod> | grep -i trace
   ```

2. **Verify Jaeger collector**:
   ```bash
   kubectl logs -n monitoring <jaeger-pod> | grep -i span
   ```

3. **Check sampling rate** in `jaeger-setup.yaml`

### Tests Timeout

- Increase `TEST_TIMEOUT` in test file (default: 60s)
- Check Jaeger performance and resource limits
- Verify network connectivity

## CI/CD Integration

```yaml
# Example GitHub Actions workflow
- name: Run Distributed Tracing Tests
  env:
    JAEGER_QUERY_URL: http://jaeger-query.monitoring.svc.cluster.local:16686
    API_GATEWAY_URL: http://api-gateway.verifywise-dev.svc.cluster.local
  run: |
    cd verifywise-develop/kubernetes/microservices/tests
    npm test -- distributed-tracing.property.test.ts
```

## Next Steps

1. ✅ Tests implemented
2. ⏳ Deploy Jaeger infrastructure
3. ⏳ Instrument services with OpenTelemetry
4. ⏳ Configure correlation ID propagation
5. ⏳ Run tests and validate results

## Files Created

- `distributed-tracing.property.test.ts` - Main test suite
- `DISTRIBUTED_TRACING_PROPERTY_TESTS.md` - Detailed documentation
- `DISTRIBUTED_TRACING_QUICK_START.md` - This quick start guide

## References

- Task: `.kiro/specs/microservices-architecture/tasks.md` (Task 6.1)
- Design: `.kiro/specs/microservices-architecture/design.md` (Property 9)
- Requirements: `.kiro/specs/microservices-architecture/requirements.md` (8.1, 8.2)
