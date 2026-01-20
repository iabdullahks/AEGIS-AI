# Infrastructure Validation Guide - Task 8

This guide provides comprehensive instructions for validating the infrastructure setup as part of Task 8 in the microservices migration plan.

## Overview

Task 8 is a checkpoint to ensure all infrastructure components from Phase 1 are properly deployed and functional before proceeding to Phase 2 (Extract Auth Service).

## Prerequisites

Before running the validation:

1. Kubernetes cluster is running (Minikube, Kind, or cloud provider)
2. `kubectl` is configured and connected to the cluster
3. All Phase 1 tasks (1-7) have been completed:
   - Task 1: Kubernetes cluster and base infrastructure
   - Task 2: API Gateway deployed
   - Task 3: Event Bus deployed
   - Task 4: Service Registry deployed
   - Task 5: Configuration Service deployed
   - Task 6: Monitoring and observability infrastructure
   - Task 7: CI/CD pipelines

## Validation Components

The validation script checks the following components:

### 1. Infrastructure Components Running

- **API Gateway (Kong)**: Entry point for all client requests
- **Event Bus (RabbitMQ)**: Asynchronous messaging between services
- **Service Registry (Consul)**: Service discovery and health monitoring
- **Configuration Service (Consul KV)**: Centralized configuration management
- **Monitoring Stack**:
  - Prometheus: Metrics collection
  - Grafana: Visualization dashboards
  - Jaeger: Distributed tracing
  - Loki: Centralized logging

### 2. Service Registration and Discovery

Tests that:
- Consul is accessible and responsive
- Service catalog can be queried
- Services can register and be discovered
- Health checks are functioning

### 3. Event Bus Message Delivery

Tests that:
- RabbitMQ is running and responsive
- Queues can be created and listed
- Exchanges are configured
- Messages can be published and consumed

### 4. Configuration Retrieval

Tests that:
- Consul KV store is accessible
- Configuration keys can be written
- Configuration keys can be read
- Configuration values are correct

### 5. Monitoring and Logging Collection

Tests that:
- Prometheus is collecting metrics
- Grafana is accessible
- Jaeger is collecting traces
- Loki is collecting logs
- All monitoring APIs are responsive

## Running the Validation

### Quick Validation

Run the automated validation script:

```bash
cd verifywise-develop/kubernetes/microservices
./scripts/validate-infrastructure.sh
```

### Custom Namespace

To validate a different namespace:

```bash
NAMESPACE=verifywise-staging ./scripts/validate-infrastructure.sh
```

### Expected Output

The script will output:
- ✓ Green checkmarks for passed checks
- ✗ Red X marks for failed checks
- ! Yellow warnings for non-critical issues

Example successful output:
```
==========================================
Task 8: Infrastructure Validation
==========================================

==========================================
1. Verify All Infrastructure Components
==========================================

[INFO] Checking namespace: verifywise-dev
[PASS] Namespace verifywise-dev exists

[INFO] Checking API Gateway...
[PASS] API Gateway (Kong) is running (1 pod(s))
[PASS] API Gateway service exists with 1 endpoint(s)

[INFO] Checking Event Bus (RabbitMQ)...
[PASS] Event Bus (RabbitMQ) is running (1 pod(s))
[PASS] Event Bus service exists with 1 endpoint(s)

...

==========================================
Validation Summary
==========================================

Total Checks: 25
Passed: 25
Failed: 0
Warnings: 0

✓ All infrastructure components are validated!

Infrastructure is ready for Phase 2: Extract Auth Service
```

## Manual Validation Steps

If you prefer to validate manually or need to troubleshoot specific components:

### 1. Check All Pods

```bash
kubectl get pods -n verifywise-dev
```

All pods should be in `Running` state with `READY` showing all containers ready (e.g., `1/1`).

### 2. Check All Services

```bash
kubectl get services -n verifywise-dev
```

All services should have `CLUSTER-IP` assigned and appropriate `PORT(S)`.

### 3. Test API Gateway

```bash
# Port forward to Kong
kubectl port-forward -n verifywise-dev svc/kong-proxy 8000:8000

# In another terminal, test the gateway
curl http://localhost:8000/
```

### 4. Test RabbitMQ

```bash
# Get RabbitMQ pod name
RABBITMQ_POD=$(kubectl get pods -n verifywise-dev -l app.kubernetes.io/name=rabbitmq -o jsonpath='{.items[0].metadata.name}')

# Check RabbitMQ status
kubectl exec -n verifywise-dev $RABBITMQ_POD -- rabbitmqctl status

# List queues
kubectl exec -n verifywise-dev $RABBITMQ_POD -- rabbitmqctl list_queues

# Access RabbitMQ Management UI
kubectl port-forward -n verifywise-dev $RABBITMQ_POD 15672:15672
# Open http://localhost:15672 (default credentials: guest/guest)
```

### 5. Test Consul

```bash
# Get Consul pod name
CONSUL_POD=$(kubectl get pods -n verifywise-dev -l app=consul,component=server -o jsonpath='{.items[0].metadata.name}')

# List services
kubectl exec -n verifywise-dev $CONSUL_POD -- consul catalog services

# Check KV store
kubectl exec -n verifywise-dev $CONSUL_POD -- consul kv get -recurse config/

# Access Consul UI
kubectl port-forward -n verifywise-dev $CONSUL_POD 8500:8500
# Open http://localhost:8500
```

### 6. Test Prometheus

```bash
# Port forward to Prometheus
kubectl port-forward -n verifywise-dev svc/prometheus-server 9090:9090

# Open http://localhost:9090
# Check Status > Targets to see monitored endpoints
```

### 7. Test Grafana

```bash
# Port forward to Grafana
kubectl port-forward -n verifywise-dev svc/grafana 3000:3000

# Open http://localhost:3000
# Default credentials: admin/admin (change on first login)
```

### 8. Test Jaeger

```bash
# Port forward to Jaeger
kubectl port-forward -n verifywise-dev svc/jaeger-query 16686:16686

# Open http://localhost:16686
# Check for any existing traces
```

### 9. Test Loki

```bash
# Port forward to Loki
kubectl port-forward -n verifywise-dev svc/loki 3100:3100

# Test Loki API
curl http://localhost:3100/ready
```

## Troubleshooting

### Pod Not Running

If a pod is not running:

```bash
# Check pod status
kubectl describe pod -n verifywise-dev <pod-name>

# Check pod logs
kubectl logs -n verifywise-dev <pod-name>

# Check previous logs if pod restarted
kubectl logs -n verifywise-dev <pod-name> --previous
```

### Service Has No Endpoints

If a service has no endpoints:

```bash
# Check endpoints
kubectl get endpoints -n verifywise-dev <service-name>

# Check if pods have correct labels
kubectl get pods -n verifywise-dev --show-labels

# Check service selector
kubectl get service -n verifywise-dev <service-name> -o yaml | grep -A 5 selector
```

### Cannot Connect to Component

If you cannot connect to a component:

```bash
# Check if service exists
kubectl get service -n verifywise-dev <service-name>

# Check if pods are ready
kubectl get pods -n verifywise-dev -l <label-selector>

# Check network policies
kubectl get networkpolicies -n verifywise-dev

# Test connectivity from within cluster
kubectl run -n verifywise-dev test-pod --image=curlimages/curl --rm -it -- sh
# Then: curl http://<service-name>:<port>
```

### Insufficient Resources

If pods are pending due to insufficient resources:

```bash
# Check node resources
kubectl top nodes

# Check pod resource requests
kubectl describe pod -n verifywise-dev <pod-name> | grep -A 5 Requests

# Check resource quotas
kubectl get resourcequota -n verifywise-dev
```

## Common Issues and Solutions

### Issue: RabbitMQ Pod CrashLoopBackOff

**Solution:**
```bash
# Check logs
kubectl logs -n verifywise-dev <rabbitmq-pod> --previous

# Common causes:
# 1. Insufficient memory - increase memory limits
# 2. PVC not bound - check PersistentVolumeClaim status
# 3. Configuration error - check ConfigMap

# Check PVC
kubectl get pvc -n verifywise-dev
```

### Issue: Consul Not Forming Cluster

**Solution:**
```bash
# Check Consul logs
kubectl logs -n verifywise-dev <consul-pod>

# Check if all Consul pods are running
kubectl get pods -n verifywise-dev -l app=consul

# Check Consul members
kubectl exec -n verifywise-dev <consul-pod> -- consul members
```

### Issue: Prometheus Not Scraping Targets

**Solution:**
```bash
# Check Prometheus configuration
kubectl get configmap -n verifywise-dev prometheus-server -o yaml

# Check if ServiceMonitor CRDs are installed (if using Prometheus Operator)
kubectl get servicemonitors -n verifywise-dev

# Check Prometheus logs
kubectl logs -n verifywise-dev <prometheus-pod>
```

### Issue: Jaeger Not Receiving Traces

**Solution:**
```bash
# Check Jaeger collector logs
kubectl logs -n verifywise-dev <jaeger-collector-pod>

# Verify Jaeger agent is running
kubectl get pods -n verifywise-dev -l app=jaeger,component=agent

# Check if applications are configured to send traces
# Applications need JAEGER_AGENT_HOST and JAEGER_AGENT_PORT environment variables
```

## Validation Checklist

Use this checklist to manually verify each component:

- [ ] Kubernetes cluster is accessible
- [ ] Namespace `verifywise-dev` exists
- [ ] API Gateway (Kong) pod is running
- [ ] API Gateway service has endpoints
- [ ] RabbitMQ pod is running
- [ ] RabbitMQ service has endpoints
- [ ] RabbitMQ is responsive (rabbitmqctl status works)
- [ ] Consul server pod is running
- [ ] Consul service has endpoints
- [ ] Consul catalog is accessible
- [ ] Consul KV store is accessible
- [ ] Consul KV read/write operations work
- [ ] Prometheus pod is running
- [ ] Prometheus service has endpoints
- [ ] Prometheus API is accessible
- [ ] Grafana pod is running
- [ ] Grafana service has endpoints
- [ ] Grafana is responsive
- [ ] Jaeger query pod is running
- [ ] Jaeger service has endpoints
- [ ] Jaeger API is accessible
- [ ] Loki pod is running
- [ ] Loki service has endpoints
- [ ] Loki is ready

## Next Steps

Once all validation checks pass:

1. Review the validation summary
2. Document any warnings or non-critical issues
3. Proceed to **Phase 2: Extract Auth Service** (Task 9)

If validation fails:

1. Review the failed checks
2. Check the troubleshooting section
3. Fix the issues
4. Re-run the validation script
5. Do not proceed to Phase 2 until all checks pass

## Additional Resources

- [Kubernetes Troubleshooting Guide](../TROUBLESHOOTING.md)
- [API Gateway Deployment Guide](../API_GATEWAY_DEPLOYMENT_GUIDE.md)
- [Event Bus Deployment Guide](../EVENT_BUS_DEPLOYMENT_GUIDE.md)
- [Service Registry Deployment Guide](../SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md)
- [Configuration Service Deployment Guide](../CONFIG_SERVICE_DEPLOYMENT_GUIDE.md)
- [Monitoring Deployment Guide](../MONITORING_DEPLOYMENT_GUIDE.md)

## Support

If you encounter issues not covered in this guide:

1. Check the main [TROUBLESHOOTING.md](../TROUBLESHOOTING.md) guide
2. Review component-specific deployment guides
3. Check Kubernetes events: `kubectl get events -n verifywise-dev --sort-by='.lastTimestamp'`
4. Consult the component's official documentation
