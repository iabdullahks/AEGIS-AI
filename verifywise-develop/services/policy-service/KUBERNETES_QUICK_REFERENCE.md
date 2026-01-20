# Policy Service Kubernetes Quick Reference

Quick reference for common Kubernetes operations with the Policy Service.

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

### Deployment

```bash
# Deploy service
kubectl apply -f k8s/deployment.yaml -n verifywise

# Check deployment status
kubectl get deployment policy-service -n verifywise

# Watch deployment rollout
kubectl rollout status deployment/policy-service -n verifywise

# Restart deployment
kubectl rollout restart deployment/policy-service -n verifywise
```

### Pods

```bash
# List pods
kubectl get pods -l app=policy-service -n verifywise

# Describe pod
kubectl describe pod <pod-name> -n verifywise

# Get pod logs
kubectl logs <pod-name> -n verifywise

# Follow logs
kubectl logs -f <pod-name> -n verifywise

# Execute command in pod
kubectl exec -it <pod-name> -n verifywise -- sh

# Delete pod (will be recreated)
kubectl delete pod <pod-name> -n verifywise
```

### Service

```bash
# Get service details
kubectl get svc policy-service -n verifywise

# Describe service
kubectl describe svc policy-service -n verifywise

# Port forward to local machine
kubectl port-forward svc/policy-service 3000:3000 -n verifywise
```

### Scaling

```bash
# Manual scale
kubectl scale deployment policy-service --replicas=5 -n verifywise

# Check HPA status
kubectl get hpa policy-service-hpa -n verifywise

# Describe HPA
kubectl describe hpa policy-service-hpa -n verifywise
```

### Configuration

```bash
# View ConfigMap
kubectl get configmap policy-service-config -n verifywise -o yaml

# Edit ConfigMap
kubectl edit configmap policy-service-config -n verifywise

# View Secret (base64 encoded)
kubectl get secret policy-service-secrets -n verifywise -o yaml

# Edit Secret
kubectl edit secret policy-service-secrets -n verifywise
```

### Monitoring

```bash
# Check resource usage
kubectl top pods -l app=policy-service -n verifywise

# View events
kubectl get events -n verifywise --sort-by='.lastTimestamp'

# Check health endpoint
kubectl exec <pod-name> -n verifywise -- wget -q -O- http://localhost:3000/health

# Check metrics endpoint
kubectl exec <pod-name> -n verifywise -- wget -q -O- http://localhost:9090/metrics
```

### Troubleshooting

```bash
# Get all resources
kubectl get all -l app=policy-service -n verifywise

# Describe deployment
kubectl describe deployment policy-service -n verifywise

# View recent logs
kubectl logs -l app=policy-service -n verifywise --tail=100

# View logs with timestamps
kubectl logs <pod-name> -n verifywise --timestamps

# View previous pod logs (if crashed)
kubectl logs <pod-name> -n verifywise --previous

# Check pod events
kubectl describe pod <pod-name> -n verifywise | grep -A 10 Events
```

### Updates and Rollbacks

```bash
# Update image
kubectl set image deployment/policy-service policy-service=verifywise/policy-service:v1.1.0 -n verifywise

# Check rollout status
kubectl rollout status deployment/policy-service -n verifywise

# View rollout history
kubectl rollout history deployment/policy-service -n verifywise

# Rollback to previous version
kubectl rollout undo deployment/policy-service -n verifywise

# Rollback to specific revision
kubectl rollout undo deployment/policy-service --to-revision=2 -n verifywise

# Pause rollout
kubectl rollout pause deployment/policy-service -n verifywise

# Resume rollout
kubectl rollout resume deployment/policy-service -n verifywise
```

### Cleanup

```bash
# Delete all resources
kubectl delete -f k8s/deployment.yaml -n verifywise

# Delete specific resources
kubectl delete deployment policy-service -n verifywise
kubectl delete service policy-service -n verifywise
kubectl delete hpa policy-service-hpa -n verifywise
kubectl delete configmap policy-service-config -n verifywise
kubectl delete secret policy-service-secrets -n verifywise
```

## Port Forwarding

```bash
# Forward HTTP port
kubectl port-forward svc/policy-service 3000:3000 -n verifywise

# Forward metrics port
kubectl port-forward svc/policy-service 9090:9090 -n verifywise

# Forward to specific pod
kubectl port-forward <pod-name> 3000:3000 -n verifywise
```

## Testing Endpoints

```bash
# Test health endpoint (from local machine after port-forward)
curl http://localhost:3000/health

# Test from within cluster
kubectl run -it --rm debug --image=alpine --restart=Never -n verifywise -- sh
# Inside pod:
wget -q -O- http://policy-service:3000/health

# Test metrics endpoint
curl http://localhost:9090/metrics
```

## Resource Management

```bash
# View resource requests and limits
kubectl describe deployment policy-service -n verifywise | grep -A 5 "Limits\|Requests"

# Edit resource limits
kubectl edit deployment policy-service -n verifywise

# Set new resource limits
kubectl set resources deployment policy-service \
  --limits=cpu=1000m,memory=1Gi \
  --requests=cpu=500m,memory=512Mi \
  -n verifywise
```

## Debugging

```bash
# Get pod YAML
kubectl get pod <pod-name> -n verifywise -o yaml

# Get deployment YAML
kubectl get deployment policy-service -n verifywise -o yaml

# Check pod environment variables
kubectl exec <pod-name> -n verifywise -- env

# Check pod filesystem
kubectl exec <pod-name> -n verifywise -- ls -la /app

# Copy files from pod
kubectl cp <pod-name>:/app/logs/app.log ./app.log -n verifywise

# Copy files to pod
kubectl cp ./config.json <pod-name>:/app/config.json -n verifywise
```

## Namespace Operations

```bash
# Create namespace
kubectl create namespace verifywise

# List all resources in namespace
kubectl get all -n verifywise

# Delete namespace (WARNING: deletes all resources)
kubectl delete namespace verifywise
```

## Labels and Selectors

```bash
# Get pods by label
kubectl get pods -l app=policy-service -n verifywise

# Get all resources by label
kubectl get all -l app=policy-service -n verifywise

# Add label to pod
kubectl label pod <pod-name> environment=production -n verifywise

# Remove label from pod
kubectl label pod <pod-name> environment- -n verifywise
```

## Useful Aliases

Add these to your shell profile for faster access:

```bash
# Kubectl aliases
alias k='kubectl'
alias kgp='kubectl get pods -n verifywise'
alias kgs='kubectl get svc -n verifywise'
alias kgd='kubectl get deployment -n verifywise'
alias kl='kubectl logs -n verifywise'
alias kex='kubectl exec -it -n verifywise'
alias kdesc='kubectl describe -n verifywise'

# Policy Service specific
alias kps='kubectl get pods -l app=policy-service -n verifywise'
alias klps='kubectl logs -l app=policy-service -n verifywise'
alias kpf='kubectl port-forward svc/policy-service 3000:3000 -n verifywise'
```

## Environment Variables

Key environment variables used by the service:

```bash
# Server
PORT=3000
NODE_ENV=production
SERVICE_NAME=policy-service

# Database
DB_HOST=postgres-service
DB_PORT=5432
DB_NAME=policy_db

# Event Bus
RABBITMQ_URL=amqp://rabbitmq-service:5672
RABBITMQ_EXCHANGE=verifywise.events

# Service Registry
CONSUL_HOST=consul-service
CONSUL_PORT=8500

# Monitoring
JAEGER_AGENT_HOST=jaeger-agent
JAEGER_AGENT_PORT=6831
PROMETHEUS_PORT=9090
```

## Health Check Endpoints

```bash
# Health check
GET /health

# Readiness check
GET /health

# Metrics
GET /metrics (port 9090)
```

## Common Issues

### Pod CrashLoopBackOff
```bash
# Check logs
kubectl logs <pod-name> -n verifywise --previous

# Check events
kubectl describe pod <pod-name> -n verifywise
```

### ImagePullBackOff
```bash
# Check image name
kubectl describe pod <pod-name> -n verifywise | grep Image

# Verify image exists in registry
docker pull verifywise/policy-service:latest
```

### Service Not Accessible
```bash
# Check service endpoints
kubectl get endpoints policy-service -n verifywise

# Check if pods are ready
kubectl get pods -l app=policy-service -n verifywise
```

## Additional Resources

- [Full Deployment Guide](DEPLOYMENT_GUIDE.md)
- [README](README.md)
- [Infrastructure Integration](INFRASTRUCTURE_INTEGRATION.md)
- [Event Publishing and Consumption](EVENT_PUBLISHING_CONSUMPTION.md)
