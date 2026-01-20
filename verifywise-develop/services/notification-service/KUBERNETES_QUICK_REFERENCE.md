# Notification Service - Kubernetes Quick Reference

Quick reference for common Kubernetes operations with the Notification Service.

## Quick Start

```bash
# Build and deploy (Linux/Mac)
./scripts/build-and-push.sh
./scripts/deploy-k8s.sh
./scripts/test-deployment.sh

# Build and deploy (Windows)
scripts\build-and-push.bat
scripts\deploy-k8s.bat
scripts\test-deployment.bat
```

## Common Commands

### Deployment

```bash
# Deploy service
kubectl apply -f k8s/deployment.yaml

# Check deployment status
kubectl get deployment notification-service -n verifywise-services

# Watch deployment rollout
kubectl rollout status deployment/notification-service -n verifywise-services

# Restart deployment
kubectl rollout restart deployment/notification-service -n verifywise-services
```

### Pods

```bash
# List pods
kubectl get pods -n verifywise-services -l app=notification-service

# Describe pod
kubectl describe pod notification-service-xxx -n verifywise-services

# Get pod logs
kubectl logs notification-service-xxx -n verifywise-services

# Follow logs
kubectl logs -f notification-service-xxx -n verifywise-services

# Tail logs from all pods
kubectl logs -n verifywise-services -l app=notification-service -f --tail=100

# Execute command in pod
kubectl exec -it notification-service-xxx -n verifywise-services -- /bin/sh
```

### Service

```bash
# Get service details
kubectl get service notification-service -n verifywise-services

# Describe service
kubectl describe service notification-service -n verifywise-services

# Port forward to service
kubectl port-forward -n verifywise-services service/notification-service 3003:3003
```

### Scaling

```bash
# Manual scale
kubectl scale deployment notification-service -n verifywise-services --replicas=5

# View HPA status
kubectl get hpa notification-service-hpa -n verifywise-services

# Describe HPA
kubectl describe hpa notification-service-hpa -n verifywise-services

# Edit HPA
kubectl edit hpa notification-service-hpa -n verifywise-services
```

### Configuration

```bash
# View ConfigMap
kubectl get configmap notification-service-config -n verifywise-services -o yaml

# Edit ConfigMap
kubectl edit configmap notification-service-config -n verifywise-services

# View Secret (base64 encoded)
kubectl get secret notification-service-secrets -n verifywise-services -o yaml

# Decode secret value
kubectl get secret notification-service-secrets -n verifywise-services -o jsonpath='{.data.DB_PASSWORD}' | base64 -d
```

### Updates

```bash
# Update image
kubectl set image deployment/notification-service \
  notification-service=notification-service:v1.1.0 \
  -n verifywise-services

# Rollback to previous version
kubectl rollout undo deployment/notification-service -n verifywise-services

# View rollout history
kubectl rollout history deployment/notification-service -n verifywise-services

# Rollback to specific revision
kubectl rollout undo deployment/notification-service -n verifywise-services --to-revision=2
```

### Debugging

```bash
# Get events
kubectl get events -n verifywise-services --sort-by='.lastTimestamp'

# Describe deployment
kubectl describe deployment notification-service -n verifywise-services

# Check resource usage
kubectl top pods -n verifywise-services -l app=notification-service

# Check node allocation
kubectl describe nodes | grep -A 5 "notification-service"

# Run debug container
kubectl debug -it notification-service-xxx -n verifywise-services --image=busybox
```

### Testing

```bash
# Test health endpoint
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  curl http://localhost:3003/health

# Test ready endpoint
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  curl http://localhost:3003/ready

# Test metrics endpoint
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  curl http://localhost:3003/metrics

# Test database connection
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  psql -h postgres-service -U postgres -d notification_db -c "SELECT 1;"
```

### Monitoring

```bash
# View metrics
kubectl port-forward -n verifywise-services service/notification-service 9090:9090
curl http://localhost:9090/metrics

# View Prometheus targets
kubectl port-forward -n verifywise-services service/prometheus 9090:9090
# Open http://localhost:9090/targets

# View Grafana dashboards
kubectl port-forward -n verifywise-services service/grafana 3000:3000
# Open http://localhost:3000
```

### Cleanup

```bash
# Delete deployment
kubectl delete deployment notification-service -n verifywise-services

# Delete service
kubectl delete service notification-service -n verifywise-services

# Delete HPA
kubectl delete hpa notification-service-hpa -n verifywise-services

# Delete ConfigMap
kubectl delete configmap notification-service-config -n verifywise-services

# Delete Secret
kubectl delete secret notification-service-secrets -n verifywise-services

# Delete all resources
kubectl delete -f k8s/deployment.yaml
```

## Environment Variables

### ConfigMap Variables

```bash
NODE_ENV=production
PORT=3003
SERVICE_NAME=notification-service
LOG_LEVEL=info
LOG_FORMAT=json
SERVICE_REGISTRY_ENABLED=true
CONFIG_SERVICE_ENABLED=true
EVENT_BUS_ENABLED=true
ENABLE_METRICS=true
METRICS_PORT=9090
```

### Secret Variables

```bash
DB_HOST=postgres-service
DB_PORT=5432
DB_NAME=notification_db
DB_USER=postgres
DB_PASSWORD=<secret>
SMTP_USER=<secret>
SMTP_PASSWORD=<secret>
SLACK_BOT_TOKEN=<secret>
RESEND_API_KEY=<secret>
```

## Resource Limits

```yaml
resources:
  requests:
    memory: "256Mi"
    cpu: "250m"
  limits:
    memory: "512Mi"
    cpu: "500m"
```

## Auto-scaling Configuration

```yaml
minReplicas: 2
maxReplicas: 10
targetCPUUtilization: 70%
targetMemoryUtilization: 80%
```

## Health Checks

```yaml
livenessProbe:
  httpGet:
    path: /health
    port: 3003
  initialDelaySeconds: 30
  periodSeconds: 10

readinessProbe:
  httpGet:
    path: /ready
    port: 3003
  initialDelaySeconds: 10
  periodSeconds: 5
```

## Service Endpoints

- **HTTP**: `http://notification-service.verifywise-services.svc.cluster.local:3003`
- **Metrics**: `http://notification-service.verifywise-services.svc.cluster.local:9090`

## Useful Aliases

Add these to your shell profile for quick access:

```bash
# Bash/Zsh
alias k='kubectl'
alias kns='kubectl config set-context --current --namespace=verifywise-services'
alias kgp='kubectl get pods -n verifywise-services'
alias kgd='kubectl get deployment -n verifywise-services'
alias kgs='kubectl get service -n verifywise-services'
alias klf='kubectl logs -f -n verifywise-services'
alias kns-logs='kubectl logs -n verifywise-services -l app=notification-service -f'
alias kns-pods='kubectl get pods -n verifywise-services -l app=notification-service'
alias kns-desc='kubectl describe deployment notification-service -n verifywise-services'
```

## Troubleshooting Quick Checks

```bash
# 1. Check if pods are running
kubectl get pods -n verifywise-services -l app=notification-service

# 2. Check pod logs for errors
kubectl logs -n verifywise-services -l app=notification-service --tail=50

# 3. Check if service is accessible
kubectl port-forward -n verifywise-services service/notification-service 3003:3003
curl http://localhost:3003/health

# 4. Check database connectivity
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  nc -zv postgres-service 5432

# 5. Check RabbitMQ connectivity
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  nc -zv rabbitmq-service 5672

# 6. Check Consul registration
kubectl exec -it consul-0 -n verifywise-services -- \
  consul catalog services | grep notification

# 7. Check resource usage
kubectl top pods -n verifywise-services -l app=notification-service

# 8. Check events
kubectl get events -n verifywise-services --field-selector involvedObject.name=notification-service
```

## Common Issues

### ImagePullBackOff

```bash
# Check image name and tag
kubectl describe pod notification-service-xxx -n verifywise-services | grep Image

# Verify image exists in registry
docker images | grep notification-service

# Push image to registry
./scripts/build-and-push.sh
```

### CrashLoopBackOff

```bash
# Check logs for errors
kubectl logs notification-service-xxx -n verifywise-services

# Check previous container logs
kubectl logs notification-service-xxx -n verifywise-services --previous

# Check environment variables
kubectl exec -it notification-service-xxx -n verifywise-services -- env
```

### Service Not Accessible

```bash
# Check service endpoints
kubectl get endpoints notification-service -n verifywise-services

# Check if pods are ready
kubectl get pods -n verifywise-services -l app=notification-service

# Test from another pod
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise-services -- \
  wget -O- http://notification-service:3003/health
```

## Next Steps

- [Full Deployment Guide](DEPLOYMENT_GUIDE.md)
- [Infrastructure Integration](INFRASTRUCTURE_INTEGRATION.md)
- [Event Subscriptions Guide](EVENT_SUBSCRIPTIONS_GUIDE.md)
- [Main README](README.md)
