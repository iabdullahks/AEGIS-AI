# Model Service Kubernetes Quick Reference

Quick reference guide for common Kubernetes operations with the Model Service.

## Quick Start

```bash
# Build and push image
./scripts/build-and-push.sh

# Deploy to Kubernetes
./scripts/deploy-k8s.sh

# Test deployment
./scripts/test-deployment.sh
```

## Common Commands

### Deployment Management

```bash
# Get deployment status
kubectl get deployment model-service -n verifywise

# Describe deployment
kubectl describe deployment model-service -n verifywise

# Edit deployment
kubectl edit deployment model-service -n verifywise

# Delete deployment
kubectl delete deployment model-service -n verifywise

# Restart deployment (rolling restart)
kubectl rollout restart deployment/model-service -n verifywise
```

### Pod Management

```bash
# List pods
kubectl get pods -l app=model-service -n verifywise

# Describe pod
kubectl describe pod <pod-name> -n verifywise

# Get pod logs
kubectl logs <pod-name> -n verifywise

# Follow logs
kubectl logs -f <pod-name> -n verifywise

# Get logs from all pods
kubectl logs -l app=model-service -n verifywise --all-containers=true

# Execute command in pod
kubectl exec -it <pod-name> -n verifywise -- /bin/sh

# Port forward to pod
kubectl port-forward <pod-name> -n verifywise 3003:3003
```

### Service Management

```bash
# Get service
kubectl get service model-service -n verifywise

# Describe service
kubectl describe service model-service -n verifywise

# Get service endpoints
kubectl get endpoints model-service -n verifywise

# Port forward to service
kubectl port-forward service/model-service -n verifywise 3003:3003
```

### Scaling

```bash
# Manual scale
kubectl scale deployment model-service -n verifywise --replicas=3

# Get HPA status
kubectl get hpa model-service-hpa -n verifywise

# Describe HPA
kubectl describe hpa model-service-hpa -n verifywise

# Edit HPA
kubectl edit hpa model-service-hpa -n verifywise
```

### Configuration

```bash
# Get ConfigMap
kubectl get configmap model-service-config -n verifywise -o yaml

# Edit ConfigMap
kubectl edit configmap model-service-config -n verifywise

# Get Secret
kubectl get secret model-service-secrets -n verifywise -o yaml

# Edit Secret
kubectl edit secret model-service-secrets -n verifywise

# Decode secret value
kubectl get secret model-service-secrets -n verifywise -o jsonpath='{.data.DB_PASSWORD}' | base64 --decode
```

### Rolling Updates

```bash
# Update image
kubectl set image deployment/model-service model-service=verifywise/model-service:v1.1.0 -n verifywise

# Check rollout status
kubectl rollout status deployment/model-service -n verifywise

# View rollout history
kubectl rollout history deployment/model-service -n verifywise

# Rollback to previous version
kubectl rollout undo deployment/model-service -n verifywise

# Rollback to specific revision
kubectl rollout undo deployment/model-service -n verifywise --to-revision=2

# Pause rollout
kubectl rollout pause deployment/model-service -n verifywise

# Resume rollout
kubectl rollout resume deployment/model-service -n verifywise
```

### Monitoring

```bash
# Get resource usage
kubectl top pods -l app=model-service -n verifywise

# Get events
kubectl get events -n verifywise --field-selector involvedObject.name=model-service

# Watch pods
kubectl get pods -l app=model-service -n verifywise -w

# Get pod status
kubectl get pods -l app=model-service -n verifywise -o wide
```

### Debugging

```bash
# Describe pod for issues
kubectl describe pod <pod-name> -n verifywise

# Get logs from crashed container
kubectl logs <pod-name> -n verifywise --previous

# Execute shell in pod
kubectl exec -it <pod-name> -n verifywise -- /bin/sh

# Test health endpoint
kubectl exec <pod-name> -n verifywise -- wget -q -O- http://localhost:3003/api/health

# Check environment variables
kubectl exec <pod-name> -n verifywise -- env

# Test database connection
kubectl exec <pod-name> -n verifywise -- nc -zv postgres-service 5432

# Test RabbitMQ connection
kubectl exec <pod-name> -n verifywise -- nc -zv rabbitmq-service 5672

# Test Consul connection
kubectl exec <pod-name> -n verifywise -- nc -zv consul-service 8500
```

### Testing

```bash
# Create test pod
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise -- sh

# Test service from test pod
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise -- wget -q -O- http://model-service:3003/api/health

# Test with curl
kubectl run -it --rm debug --image=curlimages/curl --restart=Never -n verifywise -- curl http://model-service:3003/api/health
```

## Health Check Endpoints

```bash
# Liveness check
curl http://localhost:3003/api/health/live

# Readiness check
curl http://localhost:3003/api/health/ready

# General health
curl http://localhost:3003/api/health
```

## Resource Specifications

### Current Configuration

- **Replicas**: 2 (min) to 10 (max with HPA)
- **CPU Request**: 250m
- **CPU Limit**: 500m
- **Memory Request**: 256Mi
- **Memory Limit**: 512Mi
- **Port**: 3003

### HPA Targets

- **CPU**: 70% utilization
- **Memory**: 80% utilization

## Common Issues

### ImagePullBackOff

```bash
# Check image name and tag
kubectl describe pod <pod-name> -n verifywise | grep Image

# Check image pull secrets
kubectl get secrets -n verifywise
```

### CrashLoopBackOff

```bash
# Check logs
kubectl logs <pod-name> -n verifywise

# Check previous logs
kubectl logs <pod-name> -n verifywise --previous

# Check events
kubectl describe pod <pod-name> -n verifywise
```

### Pending Pods

```bash
# Check pod status
kubectl describe pod <pod-name> -n verifywise

# Check node resources
kubectl top nodes

# Check PVC status
kubectl get pvc -n verifywise
```

### Service Not Accessible

```bash
# Check service endpoints
kubectl get endpoints model-service -n verifywise

# Check if pods are ready
kubectl get pods -l app=model-service -n verifywise

# Test from another pod
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise -- wget -q -O- http://model-service:3003/api/health
```

## Environment Variables

Key environment variables used by the service:

```bash
PORT=3003
NODE_ENV=production
LOG_LEVEL=info
CORS_ORIGIN=https://verifywise.ai
MLFLOW_ENABLED=true
DB_HOST=postgres-service
DB_PORT=5432
DB_NAME=model_service_db
DB_USER=postgres
DB_PASSWORD=<secret>
RABBITMQ_HOST=rabbitmq-service
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=<secret>
SERVICE_REGISTRY_HOST=consul-service
SERVICE_REGISTRY_PORT=8500
CONFIG_SERVICE_HOST=consul-service
CONFIG_SERVICE_PORT=8500
MLFLOW_TRACKING_URI=http://mlflow-service:5000
```

## Useful Aliases

Add these to your shell profile for quick access:

```bash
# Alias for kubectl
alias k=kubectl

# Model Service specific
alias kgp-model='kubectl get pods -l app=model-service -n verifywise'
alias kgd-model='kubectl get deployment model-service -n verifywise'
alias kgs-model='kubectl get service model-service -n verifywise'
alias kl-model='kubectl logs -l app=model-service -n verifywise'
alias kd-model='kubectl describe deployment model-service -n verifywise'
alias ke-model='kubectl get events -n verifywise --field-selector involvedObject.name=model-service'
```

## Quick Troubleshooting Checklist

1. ✓ Check pod status: `kubectl get pods -l app=model-service -n verifywise`
2. ✓ Check logs: `kubectl logs <pod-name> -n verifywise`
3. ✓ Check events: `kubectl get events -n verifywise`
4. ✓ Check service: `kubectl get service model-service -n verifywise`
5. ✓ Check endpoints: `kubectl get endpoints model-service -n verifywise`
6. ✓ Test health: `kubectl exec <pod-name> -n verifywise -- wget -q -O- http://localhost:3003/api/health`
7. ✓ Check resources: `kubectl top pods -l app=model-service -n verifywise`
8. ✓ Check HPA: `kubectl get hpa model-service-hpa -n verifywise`

## References

- [Full Deployment Guide](./DEPLOYMENT_GUIDE.md)
- [Model Service README](./README.md)
- [Kubernetes Documentation](https://kubernetes.io/docs/)
