# Task 8: Checkpoint - Validate Infrastructure Setup

## Task Description

This is a checkpoint task to validate that all infrastructure components from Phase 1 (Tasks 1-7) are properly deployed and functional before proceeding to Phase 2 (Extract Auth Service).

## Task Requirements

From `.kiro/specs/microservices-architecture/tasks.md`:

- Verify all infrastructure components are running
- Test service registration and discovery
- Test event bus message delivery
- Test configuration retrieval
- Test monitoring and logging collection
- Ask the user if questions arise

## Implementation

### Files Created

1. **`scripts/validate-infrastructure.sh`**
   - Automated validation script
   - Checks all infrastructure components
   - Tests functional capabilities
   - Provides detailed pass/fail reporting

2. **`INFRASTRUCTURE_VALIDATION_GUIDE.md`**
   - Comprehensive validation guide
   - Manual validation steps
   - Troubleshooting instructions
   - Common issues and solutions

3. **`TASK_8_VALIDATION_SUMMARY.md`**
   - Implementation summary
   - Quick reference
   - Success criteria
   - Next steps

### What Gets Validated

#### 1. Infrastructure Components Running

The script verifies that all the following components are deployed and running:

- **API Gateway (Kong)**: Entry point for client requests
- **Event Bus (RabbitMQ)**: Asynchronous messaging
- **Service Registry (Consul)**: Service discovery
- **Configuration Service (Consul KV)**: Centralized configuration
- **Monitoring Stack**:
  - Prometheus: Metrics collection
  - Grafana: Visualization
  - Jaeger: Distributed tracing
  - Loki: Centralized logging

#### 2. Service Registration and Discovery

Tests that:
- Consul is accessible
- Service catalog can be queried
- Services can register and be discovered

#### 3. Event Bus Message Delivery

Tests that:
- RabbitMQ is running and responsive
- Queues can be listed
- Exchanges are configured
- Message delivery is functional

#### 4. Configuration Retrieval

Tests that:
- Consul KV store is accessible
- Configuration can be written
- Configuration can be read
- Values are correctly stored and retrieved

#### 5. Monitoring and Logging Collection

Tests that:
- Prometheus is collecting metrics
- Grafana is accessible
- Jaeger is collecting traces
- Loki is collecting logs

## How to Run

### Prerequisites

1. Kubernetes cluster is running
2. `kubectl` is configured
3. All Phase 1 tasks (1-7) are completed

### Run Validation

```bash
cd verifywise-develop/kubernetes/microservices
./scripts/validate-infrastructure.sh
```

### Custom Namespace

```bash
NAMESPACE=verifywise-staging ./scripts/validate-infrastructure.sh
```

## Expected Results

### Success Output

```
==========================================
Task 8: Infrastructure Validation
==========================================

[PASS] Namespace verifywise-dev exists
[PASS] API Gateway (Kong) is running (1 pod(s))
[PASS] Event Bus (RabbitMQ) is running (1 pod(s))
[PASS] Service Registry (Consul) is running (1 pod(s))
[PASS] Configuration Service (Consul KV) is available
[PASS] Prometheus is running (1 pod(s))
[PASS] Grafana is running (1 pod(s))
[PASS] Jaeger (Distributed Tracing) is running (1 pod(s))
[PASS] Loki (Logging) is running (1 pod(s))

... (additional checks)

==========================================
Validation Summary
==========================================

Total Checks: 30
Passed: 30
Failed: 0
Warnings: 0

✓ All infrastructure components are validated!

Infrastructure is ready for Phase 2: Extract Auth Service
```

### Exit Codes

- **0**: All checks passed, ready to proceed
- **1**: Some checks failed, review and fix issues

## Troubleshooting

### If Validation Fails

1. **Check pod status**:
   ```bash
   kubectl get pods -n verifywise-dev
   ```

2. **Check pod logs**:
   ```bash
   kubectl logs -n verifywise-dev <pod-name>
   ```

3. **Describe pod for events**:
   ```bash
   kubectl describe pod -n verifywise-dev <pod-name>
   ```

4. **Check service endpoints**:
   ```bash
   kubectl get endpoints -n verifywise-dev
   ```

### Common Issues

1. **Pods not running**: Check resource availability and pod logs
2. **Services have no endpoints**: Verify pod labels match service selectors
3. **Cannot connect**: Check network policies and service configuration
4. **Insufficient resources**: Check node capacity and resource quotas

See [INFRASTRUCTURE_VALIDATION_GUIDE.md](./INFRASTRUCTURE_VALIDATION_GUIDE.md) for detailed troubleshooting.

## Manual Validation

If you prefer manual validation or need to debug specific components:

### Check All Components

```bash
# Get all pods
kubectl get pods -n verifywise-dev

# Get all services
kubectl get services -n verifywise-dev

# Get all deployments
kubectl get deployments -n verifywise-dev

# Get all statefulsets
kubectl get statefulsets -n verifywise-dev
```

### Test Individual Components

See [INFRASTRUCTURE_VALIDATION_GUIDE.md](./INFRASTRUCTURE_VALIDATION_GUIDE.md) for detailed manual testing steps for each component.

## Requirements Validated

This task validates requirements from the design document:

- ✓ **Requirement 2.1**: API Gateway implementation
- ✓ **Requirement 3.2**: Event Bus infrastructure
- ✓ **Requirement 3.4**: Event delivery guarantee
- ✓ **Requirement 5.1**: Service Registry implementation
- ✓ **Requirement 5.2**: Service registration
- ✓ **Requirement 5.4**: Health check monitoring
- ✓ **Requirement 6.1**: Configuration Service implementation
- ✓ **Requirement 6.2**: Configuration retrieval
- ✓ **Requirement 8.1**: Distributed tracing
- ✓ **Requirement 8.2**: Tracing continuity
- ✓ **Requirement 8.3**: Centralized logging
- ✓ **Requirement 8.5**: Health check endpoints
- ✓ **Requirement 9.1**: Container orchestration
- ✓ **Requirement 9.2**: Kubernetes deployment
- ✓ **Requirement 9.3**: RBAC configuration

## Next Steps

Once validation passes:

1. ✅ Review validation summary
2. ✅ Document any warnings or issues
3. ✅ Proceed to **Phase 2: Extract Auth Service** (Task 9)

If validation fails:

1. ❌ Review failed checks
2. ❌ Check troubleshooting guide
3. ❌ Fix issues
4. ❌ Re-run validation
5. ❌ Do not proceed until all checks pass

## Integration with CI/CD

The validation script can be integrated into CI/CD pipelines:

```yaml
# Example GitHub Actions step
- name: Validate Infrastructure
  run: |
    cd verifywise-develop/kubernetes/microservices
    ./scripts/validate-infrastructure.sh
```

The script exits with code 0 on success and non-zero on failure, making it suitable for automated testing.

## Documentation

- [INFRASTRUCTURE_VALIDATION_GUIDE.md](./INFRASTRUCTURE_VALIDATION_GUIDE.md) - Comprehensive guide
- [TASK_8_VALIDATION_SUMMARY.md](./TASK_8_VALIDATION_SUMMARY.md) - Implementation summary
- [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) - General troubleshooting

## Notes

- The validation is non-destructive (except for a temporary test key in Consul KV)
- The script can be run multiple times safely
- Warnings are acceptable and don't block proceeding to Phase 2
- All checks should pass before starting Phase 2
- The script provides detailed output for debugging

## Success Criteria

✅ All infrastructure components deployed and running
✅ All services have healthy endpoints
✅ Service registration and discovery functional
✅ Event bus can handle messages
✅ Configuration service can store/retrieve data
✅ Monitoring stack collecting metrics, traces, and logs
✅ No critical failures

**When all criteria are met, you are ready for Phase 2!**
