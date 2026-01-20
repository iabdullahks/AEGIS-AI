# Kubernetes Quick Reference - Auth Service

Quick commands for managing the Auth Service in Kubernetes.

## Deployment

```bash
# Quick deploy
./scripts/deploy-k8s.sh

# Build and deploy
./scripts/build-and-push.sh && ./scripts/deploy-k8s.sh

# Deploy to specific namespace
NAMESPACE=production ./scripts/deploy-k8s.sh
```

## Status Checks

```bash
# Check all resources
kubectl get all -n verifywise-services -l app=auth-service

# Check pods
kubectl get pods -n verifywise-services -l app=auth-service

# Check deployment
kubectl get deployment auth-service -n verifywise-services

# Check service
kubectl get svc auth-service -n verifywise-services

# Check HPA
kubectl get hpa auth-service-hpa -n verifywise-services
```

## Logs

```bash
# Follow logs from all pods
kubectl logs -f deployment/auth-service -n verifywise-services

# Logs from specific pod
kubectl logs -f <pod-name> -n verifywise-services

# Last 100 lines
kubectl logs --tail=100 deployment/auth-service -n verifywise-services

# Logs with timestamps
kubectl logs --timestamps deployment/auth-service -n verifywise-services
```

## Debugging

```bash
# Describe pod
kubectl describe pod <pod-name> -n verifywise-services

# Exec into pod
kubectl exec -it <pod-name> -n verifywise-services -- /bin/sh

# Port forward
kubectl port-forward service/auth-service 3001:3001 -n verifywise-services

# Check events
kubectl get events -n verifywise-services --sort-by='.lastTimestamp'

# Resource usage
kubectl top pods -n verifywise-services -l app=auth-service
```

## Scaling

```bash
# Manual scale
kubectl scale deployment/auth-service --replicas=5 -n verifywise-services

# Check HPA
kubectl get hpa auth-service-hpa -n verifywise-services

# Watch HPA
kubectl get hpa auth-service-hpa -n verifywise-services --watch
```

## Updates

```bash
# Update image
kubectl set image deployment/auth-service auth-service=auth-service:v2 -n verifywise-services

# Rollout status
kubectl rollout status deployment/auth-service -n verifywise-services

# Rollout history
kubectl rollout history deployment/auth-service -n verifywise-services

# Rollback
kubectl rollout undo deployment/auth-service -n verifywise-services
```

## Configuration

```bash
# View ConfigMap
kubectl get configmap auth-service-config -n verifywise-services -o yaml

# Edit ConfigMap
kubectl edit configmap auth-service-config -n verifywise-services

# View Secrets (base64 encoded)
kubectl get secret auth-service-secrets -n verifywise-services -o yaml

# Decode secret
kubectl get secret auth-service-secrets -n verifywise-services -o jsonpath='{.data.JWT_SECRET}' | base64 -d
```

## Testing

```bash
# Port forward
kubectl port-forward service/auth-service 3001:3001 -n verifywise-services

# Health check
curl http://localhost:3001/health

# Register user
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!","firstName":"Test","lastName":"User"}'

# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!"}'
```

## Cleanup

```bash
# Delete deployment
kubectl delete deployment auth-service -n verifywise-services

# Delete service
kubectl delete service auth-service -n verifywise-services

# Delete all resources
kubectl delete -f k8s/deployment.yaml -n verifywise-services

# Delete namespace (careful!)
kubectl delete namespace verifywise-services
```

## Troubleshooting

```bash
# Pod not starting
kubectl describe pod <pod-name> -n verifywise-services
kubectl logs <pod-name> -n verifywise-services

# Image pull errors
kubectl describe pod <pod-name> -n verifywise-services | grep -A 10 Events

# Database connection issues
kubectl exec -it <pod-name> -n verifywise-services -- nc -zv postgres-service 5432

# Check endpoints
kubectl get endpoints auth-service -n verifywise-services

# Check network policies
kubectl get networkpolicies -n verifywise-services
```

## Useful Aliases

Add to your `.bashrc` or `.zshrc`:

```bash
# Namespace alias
alias k='kubectl'
alias kn='kubectl -n verifywise-services'

# Auth service specific
alias kauth='kubectl -n verifywise-services'
alias kauth-pods='kubectl get pods -n verifywise-services -l app=auth-service'
alias kauth-logs='kubectl logs -f deployment/auth-service -n verifywise-services'
alias kauth-describe='kubectl describe deployment auth-service -n verifywise-services'
alias kauth-port='kubectl port-forward service/auth-service 3001:3001 -n verifywise-services'
```

## Environment Variables

Common environment variables for deployment:

```bash
# Namespace
export NAMESPACE=verifywise-services

# Environment
export ENVIRONMENT=development  # or staging, production

# Docker registry
export DOCKER_REGISTRY=localhost:5000

# Version
export VERSION=1.0.0

# Use in commands
NAMESPACE=production ./scripts/deploy-k8s.sh
```

## Monitoring

```bash
# Watch pods
kubectl get pods -n verifywise-services -l app=auth-service --watch

# Watch HPA
kubectl get hpa auth-service-hpa -n verifywise-services --watch

# Resource usage
kubectl top pods -n verifywise-services -l app=auth-service

# Node resource usage
kubectl top nodes
```

## Common Issues

### ImagePullBackOff
```bash
# Check image name in deployment
kubectl get deployment auth-service -n verifywise-services -o yaml | grep image:

# Check if image exists in registry
docker images | grep auth-service
```

### CrashLoopBackOff
```bash
# Check logs
kubectl logs <pod-name> -n verifywise-services --previous

# Check liveness probe
kubectl describe pod <pod-name> -n verifywise-services | grep -A 5 Liveness
```

### Pending Pods
```bash
# Check events
kubectl describe pod <pod-name> -n verifywise-services

# Check node resources
kubectl top nodes

# Check PVC status
kubectl get pvc -n verifywise-services
```
