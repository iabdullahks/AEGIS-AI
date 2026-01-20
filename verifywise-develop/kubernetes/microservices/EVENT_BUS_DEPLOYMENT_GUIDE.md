# Event Bus Deployment Guide

## Overview

This guide provides step-by-step instructions for deploying and configuring the RabbitMQ Event Bus for VerifyWise microservices.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Deployment Steps](#deployment-steps)
3. [Verification](#verification)
4. [Configuration](#configuration)
5. [Testing](#testing)
6. [Troubleshooting](#troubleshooting)
7. [Production Considerations](#production-considerations)

## Prerequisites

### Required Tools

- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl CLI (v1.20+)
- bash shell

### Cluster Requirements

- At least 2GB of available memory
- 10GB of available storage for persistent volumes
- Network access to pull Docker images

### Namespace

Ensure the `verifywise` namespace exists:

```bash
kubectl get namespace verifywise
```

If not, create it:

```bash
kubectl create namespace verifywise
```

## Deployment Steps

### Step 1: Review Configuration

Before deploying, review the configuration files:

```bash
# Review RabbitMQ deployment manifest
cat infrastructure/event-bus-rabbitmq.yaml

# Review setup job
cat infrastructure/event-bus-setup.yaml
```

Key configuration parameters:
- **Memory limit**: 1Gi (adjust based on your needs)
- **CPU limit**: 500m (adjust based on your needs)
- **Storage**: 10Gi PersistentVolumeClaim
- **Credentials**: Stored in Kubernetes secret

### Step 2: Update Credentials (Production)

For production deployments, update the default credentials:

```bash
# Generate a secure password
RABBITMQ_PASSWORD=$(openssl rand -base64 32)
ERLANG_COOKIE=$(openssl rand -base64 32)

# Create the secret
kubectl create secret generic rabbitmq-secret \
  --from-literal=rabbitmq-username=verifywise \
  --from-literal=rabbitmq-password="$RABBITMQ_PASSWORD" \
  --from-literal=rabbitmq-erlang-cookie="$ERLANG_COOKIE" \
  --namespace=verifywise \
  --dry-run=client -o yaml | kubectl apply -f -

# Save credentials securely
echo "RabbitMQ Username: verifywise" > rabbitmq-credentials.txt
echo "RabbitMQ Password: $RABBITMQ_PASSWORD" >> rabbitmq-credentials.txt
echo "Erlang Cookie: $ERLANG_COOKIE" >> rabbitmq-credentials.txt
chmod 600 rabbitmq-credentials.txt
```

**⚠️ Important**: Store these credentials in a secure location (e.g., password manager, secrets vault).

### Step 3: Deploy RabbitMQ

Use the automated deployment script:

```bash
cd scripts
./deploy-event-bus.sh
```

Or deploy manually:

```bash
# Deploy RabbitMQ
kubectl apply -f infrastructure/event-bus-rabbitmq.yaml

# Wait for RabbitMQ to be ready
kubectl wait --for=condition=ready pod -l app=rabbitmq -n verifywise --timeout=300s

# Configure exchanges and queues
kubectl apply -f infrastructure/event-bus-setup.yaml

# Wait for setup to complete
kubectl wait --for=condition=complete job/rabbitmq-setup -n verifywise --timeout=120s
```

### Step 4: Monitor Deployment

Watch the deployment progress:

```bash
# Watch pod status
kubectl get pods -n verifywise -l app=rabbitmq -w

# Check logs
kubectl logs -n verifywise -l app=rabbitmq -f

# Check setup job logs
kubectl logs -n verifywise job/rabbitmq-setup -f
```

## Verification

### Automated Verification

Run the test script:

```bash
cd scripts
./test-event-bus.sh
```

This script performs comprehensive tests including:
- Infrastructure checks
- Health checks
- Configuration verification
- Connectivity tests
- Functional tests (publish/consume)
- Monitoring tests

### Manual Verification

#### 1. Check Pod Status

```bash
kubectl get pods -n verifywise -l app=rabbitmq
```

Expected output:
```
NAME         READY   STATUS    RESTARTS   AGE
rabbitmq-0   1/1     Running   0          5m
```

#### 2. Check Services

```bash
kubectl get svc -n verifywise -l app=rabbitmq
```

Expected output:
```
NAME                TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)
rabbitmq            ClusterIP   10.96.xxx.xxx   <none>        5672/TCP,15672/TCP,15692/TCP
rabbitmq-headless   ClusterIP   None            <none>        5672/TCP,15672/TCP
```

#### 3. Check RabbitMQ Health

```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics ping
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics check_running
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics node_health_check
```

#### 4. Verify Exchanges

```bash
# Get credentials
RABBITMQ_USER=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d)
RABBITMQ_PASS=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d)

# List exchanges
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list exchanges
```

Expected exchanges:
- user.events
- project.events
- risk.events
- model.events
- policy.events
- evaluation.events
- notification.events
- dlx (dead letter exchange)

#### 5. Verify Queues

```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list queues
```

Expected queues include:
- Dead letter queues (*.dlq)
- Example service queues

## Configuration

### Access Management UI

To access the RabbitMQ Management UI:

```bash
# Port forward
kubectl port-forward -n verifywise svc/rabbitmq 15672:15672

# Open browser to http://localhost:15672
# Login with credentials from secret
```

### Connection String for Services

Services should use this connection string:

```
amqp://USERNAME:PASSWORD@rabbitmq.verifywise.svc.cluster.local:5672
```

Store credentials in service-specific secrets:

```bash
kubectl create secret generic auth-service-rabbitmq \
  --from-literal=rabbitmq-url="amqp://verifywise:PASSWORD@rabbitmq.verifywise.svc.cluster.local:5672" \
  --namespace=verifywise
```

### Prometheus Metrics

Metrics are available at:

```
http://rabbitmq.verifywise.svc.cluster.local:15692/metrics
```

Configure Prometheus to scrape this endpoint.

## Testing

### Test Message Publishing

Create a test script to publish a message:

```bash
# Create test script
cat > test-publish.sh << 'EOF'
#!/bin/bash
RABBITMQ_USER=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d)
RABBITMQ_PASS=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d)

kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
  publish exchange=user.events routing_key="user.test" \
  payload='{"type":"user.test","message":"Hello from test"}'
EOF

chmod +x test-publish.sh
./test-publish.sh
```

### Test Message Consumption

Create a test queue and consume messages:

```bash
# Create test queue
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
  declare queue name=test-consumer durable=false

# Bind to exchange
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
  declare binding source=user.events destination=test-consumer routing_key="user.test"

# Get messages
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
  get queue=test-consumer count=10

# Clean up
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
  delete queue name=test-consumer
```

## Troubleshooting

### Pod Not Starting

**Symptoms**: Pod stuck in Pending or CrashLoopBackOff

**Solutions**:

1. Check pod events:
```bash
kubectl describe pod -n verifywise rabbitmq-0
```

2. Check logs:
```bash
kubectl logs -n verifywise rabbitmq-0
```

3. Check PVC status:
```bash
kubectl get pvc -n verifywise rabbitmq-data
```

4. Verify resource availability:
```bash
kubectl describe node
```

### Setup Job Failing

**Symptoms**: rabbitmq-setup job fails or times out

**Solutions**:

1. Check job logs:
```bash
kubectl logs -n verifywise job/rabbitmq-setup
```

2. Verify RabbitMQ is ready:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics ping
```

3. Delete and retry:
```bash
kubectl delete job rabbitmq-setup -n verifywise
kubectl apply -f infrastructure/event-bus-setup.yaml
```

### Connection Refused

**Symptoms**: Services cannot connect to RabbitMQ

**Solutions**:

1. Verify service is running:
```bash
kubectl get svc -n verifywise rabbitmq
```

2. Test connectivity from another pod:
```bash
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise -- \
  nc -zv rabbitmq.verifywise.svc.cluster.local 5672
```

3. Check network policies:
```bash
kubectl get networkpolicies -n verifywise
```

### Messages Not Being Delivered

**Symptoms**: Messages published but not consumed

**Solutions**:

1. Check queue bindings:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list bindings
```

2. Check queue status:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list queues
```

3. Check dead letter queues:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list queues name messages | grep dlq
```

### High Memory Usage

**Symptoms**: RabbitMQ pod using excessive memory

**Solutions**:

1. Check memory watermark:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqctl status | grep memory
```

2. Increase memory limits in deployment:
```yaml
resources:
  limits:
    memory: "2Gi"  # Increase from 1Gi
```

3. Purge old messages:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin \
  -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" purge queue name=QUEUE_NAME
```

## Production Considerations

### High Availability

For production, deploy a RabbitMQ cluster:

1. Update replicas in StatefulSet:
```yaml
spec:
  replicas: 3  # Change from 1
```

2. Verify cluster formation:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqctl cluster_status
```

### Backup and Recovery

1. **Backup definitions**:
```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin export definitions.json
kubectl cp verifywise/rabbitmq-0:definitions.json ./rabbitmq-backup-$(date +%Y%m%d).json
```

2. **Backup persistent data**:
- Use volume snapshots (cloud provider specific)
- Or use Velero for Kubernetes backup

3. **Restore definitions**:
```bash
kubectl cp ./rabbitmq-backup.json verifywise/rabbitmq-0:/tmp/definitions.json
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin import /tmp/definitions.json
```

### Monitoring

Set up monitoring with Prometheus and Grafana:

1. **Install Prometheus Operator** (if not already installed)

2. **Create ServiceMonitor**:
```bash
kubectl apply -f - <<EOF
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: rabbitmq
  namespace: verifywise
spec:
  selector:
    matchLabels:
      app: rabbitmq
  endpoints:
  - port: prometheus
    interval: 30s
EOF
```

3. **Import Grafana dashboard**:
- Use RabbitMQ official dashboard (ID: 10991)

### Security

1. **Enable TLS**:
- Generate TLS certificates
- Update RabbitMQ configuration
- Update service connection strings

2. **Network Policies**:
```bash
kubectl apply -f - <<EOF
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: rabbitmq-policy
  namespace: verifywise
spec:
  podSelector:
    matchLabels:
      app: rabbitmq
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector: {}  # Allow from same namespace
    ports:
    - protocol: TCP
      port: 5672
EOF
```

3. **Rotate credentials regularly**:
```bash
# Generate new password
NEW_PASSWORD=$(openssl rand -base64 32)

# Update secret
kubectl create secret generic rabbitmq-secret \
  --from-literal=rabbitmq-username=verifywise \
  --from-literal=rabbitmq-password="$NEW_PASSWORD" \
  --from-literal=rabbitmq-erlang-cookie="$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-erlang-cookie}' | base64 -d)" \
  --namespace=verifywise \
  --dry-run=client -o yaml | kubectl apply -f -

# Restart RabbitMQ
kubectl rollout restart statefulset rabbitmq -n verifywise
```

### Performance Tuning

1. **Adjust prefetch count** in consumers
2. **Enable publisher confirms** for reliability
3. **Use connection pooling** in services
4. **Monitor queue depths** and adjust consumers

### Scaling

Scale RabbitMQ horizontally:

```bash
kubectl scale statefulset rabbitmq -n verifywise --replicas=3
```

Monitor cluster status:

```bash
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqctl cluster_status
```

## Next Steps

1. ✅ Event Bus deployed and verified
2. Deploy microservices that use the event bus
3. Configure service-specific queues and bindings
4. Set up monitoring and alerting
5. Implement backup procedures
6. Plan for scaling and high availability

## References

- [RabbitMQ Documentation](https://www.rabbitmq.com/documentation.html)
- [Event Bus README](infrastructure/EVENT_BUS_README.md)
- [VerifyWise Design Document](../../.kiro/specs/microservices-architecture/design.md)
- [Kubernetes StatefulSets](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/)

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review RabbitMQ logs
3. Consult the EVENT_BUS_README.md
4. Open an issue in the project repository
