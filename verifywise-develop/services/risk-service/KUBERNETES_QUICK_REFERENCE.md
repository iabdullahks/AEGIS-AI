# Risk Service Kubernetes Quick Reference

Quick commands and references for managing the Risk Service in Kubernetes.

## Quick Start

```bash
# Build and deploy (Linux/Mac)
cd verifywise-develop/services/risk-service
./scripts/build-and-push.sh
./scripts/deploy-k8s.sh
./scripts/test-deployment.sh

# Build and deploy (Windows)
cd verifywise-develop\services\risk-service
scripts\build-and-push.bat
scripts\deploy-k8s.bat
scripts\test-deployment.bat
```

## Common Commands

### Deployment Management

```bash
# Get deployment status
kubectl get deployment risk-service -n verifywise

# Describe deployment
kubectl describe deployment risk-service -n verifywise

# Scale deployment
kubectl scale deployment risk-service -n verifywise --replicas=3

# Restart deployment
kubectl rollout restart deployment/risk-service -n verifywise

# Check rollout status
kubectl rollout status deployment/risk-service -n verifywise

# View rollout history
kubectl rollout history deployment/risk-service -n verifywise

# Rollback deployment
kubectl rollout undo deployment/risk-service -n verifywise
```

### Pod Management

```bash
# List pods
kubectl get pods -l app=risk-service -n verifywise

# Describe pod
kubectl describe pod <pod-name> -n verifywise

# View logs
kubectl logs <pod-name> -n verifywise

# Follow logs
kubectl logs -f <pod-name> -n verifywise

# View logs from all pods
kubectl logs -l app=risk-service -n verifywise --tail=100

# Execute command in pod
kubectl exec -it <pod-name> -n verifywise -- sh

# Port forward to pod
kubectl port-forward <pod-name> -n verifywise 3004:3004
```

### Service Management

```bash
# Get service
kubectl get service risk-service -n verifywise

# Describe service
kubectl describe service risk-service -n verifywise

# Get endpoints
kubectl get endpoints risk-service -n verifywise

# Port forward to service
kubectl port-forward -n verifywise svc/risk-service 3004:3004
```

### Auto-scaling

```bash
# Get HPA status
kubectl get hpa risk-service-hpa -n verifywise

# Describe HPA
kubectl describe hpa risk-service-hpa -n verifywise

# Edit HPA
kubectl edit hpa risk-service-hpa -n verifywise

# Delete HPA
kubectl delete hpa risk-service-hpa -n verifywise
```

### Configuration

```bash
# View ConfigMap
kubectl get configmap risk-service-config -n verifywise -o yaml

# Edit ConfigMap
kubectl edit configmap risk-service-config -n verifywise

# View Secret (base64 encoded)
kubectl get secret risk-service-secrets -n verifywise -o yaml

# Decode secret value
kubectl get secret risk-service-secrets -n verifywise -o jsonpath='{.data.DB_PASSWORD}' | base64 -d
```

### Monitoring

```bash
# Resource usage
kubectl top pods -l app=risk-service -n verifywise

# Node resource usage
kubectl top nodes

# Events
kubectl get events -n verifywise --sort-by='.lastTimestamp'

# Watch pods
kubectl get pods -l app=risk-service -n verifywise -w
```

### Debugging

```bash
# Check pod status
kubectl get pods -l app=risk-service -n verifywise -o wide

# View pod events
kubectl describe pod <pod-name> -n verifywise | grep -A 10 Events

# Check logs for errors
kubectl logs -l app=risk-service -n verifywise | grep -i error

# Previous container logs (if crashed)
kubectl logs <pod-name> -n verifywise --previous

# Run debug container
kubectl run -it --rm debug --image=alpine --restart=Never -n verifywise -- sh
```

## Service Endpoints

### Internal (within cluster)
```
http://risk-service.verifywise.svc.cluster.local:3004
```

### API Endpoints
```
GET    /health                    - Health check
GET    /api/risks                 - List risks
POST   /api/risks                 - Create risk
GET    /api/risks/:id             - Get risk
PUT    /api/risks/:id             - Update risk
DELETE /api/risks/:id             - Delete risk
GET    /api/vendors               - List vendors
POST   /api/vendors               - Create vendor
GET    /api/vendors/:id           - Get vendor
PUT    /api/vendors/:id           - Update vendor
DELETE /api/vendors/:id           - Delete vendor
GET    /api/vendors/:id/risks     - Get vendor risks
POST   /api/vendors/:id/risks     - Create vendor risk
GET    /api/risks/:id/mitigations - Get risk mitigations
POST   /api/risks/:id/mitigations - Create mitigation
GET    /api/external-risks        - Get external risks
POST   /api/external-risks/sync   - Sync external risks
```

### Metrics
```
http://risk-service:9090/metrics
```

## Resource Specifications

### Deployment
- **Replicas**: 2 (default)
- **Image**: verifywise/risk-service:latest
- **Port**: 3004 (HTTP), 9090 (metrics)
- **Requests**: 256Mi memory, 250m CPU
- **Limits**: 512Mi memory, 500m CPU

### HPA
- **Min Replicas**: 2
- **Max Replicas**: 10
- **CPU Target**: 70%
- **Memory Target**: 80%

## Environment Variables

### From ConfigMap
- `PORT`: 3004
- `NODE_ENV`: production
- `LOG_LEVEL`: info
- `LOG_FORMAT`: json
- `CORS_ORIGIN`: https://verifywise.ai
- `SERVICE_NAME`: risk-service
- `PROMETHEUS_PORT`: 9090

### From Secrets
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD`
- `SERVICE_REGISTRY_HOST`, `SERVICE_REGISTRY_PORT`
- `CONFIG_SERVICE_HOST`, `CONFIG_SERVICE_PORT`
- `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
- `JWT_SECRET`
- `MIT_RISK_REPO_URL`, `IBM_RISK_REPO_URL`, `RISK_REPO_API_KEY`
- `JAEGER_AGENT_HOST`, `JAEGER_AGENT_PORT`

## Health Checks

### Liveness Probe
- **Path**: /health
- **Port**: 3004
- **Initial Delay**: 30s
- **Period**: 10s
- **Timeout**: 5s
- **Failure Threshold**: 3

### Readiness Probe
- **Path**: /health
- **Port**: 3004
- **Initial Delay**: 20s
- **Period**: 5s
- **Timeout**: 3s
- **Failure Threshold**: 3

## Troubleshooting Quick Fixes

### Pod CrashLoopBackOff
```bash
kubectl logs <pod-name> -n verifywise --previous
kubectl describe pod <pod-name> -n verifywise
```

### ImagePullBackOff
```bash
# Check image name and tag
kubectl describe pod <pod-name> -n verifywise | grep Image

# Verify registry credentials
kubectl get secret -n verifywise
```

### Service Unavailable
```bash
# Check endpoints
kubectl get endpoints risk-service -n verifywise

# Check pod readiness
kubectl get pods -l app=risk-service -n verifywise
```

### Database Connection Failed
```bash
# Test database connectivity
kubectl exec -it <pod-name> -n verifywise -- nc -zv postgres-service 5432

# Check database credentials
kubectl get secret risk-service-secrets -n verifywise -o yaml
```

### High Memory Usage
```bash
# Check current usage
kubectl top pods -l app=risk-service -n verifywise

# Increase memory limits
kubectl edit deployment risk-service -n verifywise
```

## Update Procedures

### Update Image
```bash
# Build new image
./scripts/build-and-push.sh v1.1.0

# Update deployment
kubectl set image deployment/risk-service -n verifywise \
  risk-service=verifywise/risk-service:v1.1.0

# Monitor rollout
kubectl rollout status deployment/risk-service -n verifywise
```

### Update Configuration
```bash
# Edit ConfigMap
kubectl edit configmap risk-service-config -n verifywise

# Restart pods to pick up changes
kubectl rollout restart deployment/risk-service -n verifywise
```

### Update Secrets
```bash
# Edit Secret
kubectl edit secret risk-service-secrets -n verifywise

# Restart pods to pick up changes
kubectl rollout restart deployment/risk-service -n verifywise
```

## Cleanup

```bash
# Delete all resources
kubectl delete -f k8s/deployment.yaml -n verifywise

# Delete specific resources
kubectl delete deployment risk-service -n verifywise
kubectl delete service risk-service -n verifywise
kubectl delete hpa risk-service-hpa -n verifywise
kubectl delete configmap risk-service-config -n verifywise
kubectl delete secret risk-service-secrets -n verifywise
```

## Related Documentation

- [Deployment Guide](./DEPLOYMENT_GUIDE.md) - Comprehensive deployment instructions
- [Infrastructure Integration](./INFRASTRUCTURE_INTEGRATION.md) - Service registry and config service
- [Event Quick Reference](./EVENT_QUICK_REFERENCE.md) - Event publishing and consumption
- [Migration Guide](./MIGRATION_GUIDE.md) - Data migration from monolith
