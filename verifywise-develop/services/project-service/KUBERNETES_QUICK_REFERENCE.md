# Project Service - Kubernetes Quick Reference

## Quick Commands

### Deployment
```bash
# Build and push image
./scripts/build-and-push.sh

# Deploy to Kubernetes
./scripts/deploy-k8s.sh

# Test deployment
./scripts/test-deployment.sh
```

### Status Checks
```bash
# Check deployment
kubectl get deployment project-service -n verifywise

# Check pods
kubectl get pods -l app=project-service -n verifywise

# Check service
kubectl get service project-service -n verifywise

# Check HPA
kubectl get hpa project-service-hpa -n verifywise
```

### Logs and Debugging
```bash
# View logs
kubectl logs -l app=project-service -n verifywise --tail=100

# Follow logs
kubectl logs -l app=project-service -n verifywise -f

# Describe deployment
kubectl describe deployment project-service -n verifywise

# Describe pods
kubectl describe pod -l app=project-service -n verifywise
```

### Port Forwarding
```bash
# Forward service port for local testing
kubectl port-forward service/project-service 3003:3003 -n verifywise

# Forward specific pod
kubectl port-forward pod/<pod-name> 3003:3003 -n verifywise
```

### Scaling
```bash
# Manual scaling
kubectl scale deployment project-service --replicas=3 -n verifywise

# Check HPA status
kubectl get hpa project-service-hpa -n verifywise -w
```

### Configuration
```bash
# View ConfigMap
kubectl get configmap project-service-config -n verifywise -o yaml

# View Secret (base64 encoded)
kubectl get secret project-service-secrets -n verifywise -o yaml

# Edit ConfigMap
kubectl edit configmap project-service-config -n verifywise

# Edit Secret
kubectl edit secret project-service-secrets -n verifywise
```

### Updates
```bash
# Update image
kubectl set image deployment/project-service project-service=verifywise/project-service:v1.1.0 -n verifywise

# Check rollout status
kubectl rollout status deployment/project-service -n verifywise

# Rollback deployment
kubectl rollout undo deployment/project-service -n verifywise
```

### Cleanup
```bash
# Delete deployment
kubectl delete -f k8s/deployment.yaml

# Delete specific resources
kubectl delete deployment project-service -n verifywise
kubectl delete service project-service -n verifywise
kubectl delete hpa project-service-hpa -n verifywise
kubectl delete configmap project-service-config -n verifywise
kubectl delete secret project-service-secrets -n verifywise
```

## Service Information

- **Service Name**: project-service
- **Namespace**: verifywise
- **Port**: 3003
- **Image**: verifywise/project-service:latest
- **Replicas**: 2 (min) - 10 (max)

## Health Endpoints

- **Health Check**: `http://project-service:3003/health`
- **Metrics**: `http://project-service:3003/metrics`

## API Endpoints

- **Projects**: `http://project-service:3003/api/projects`
- **Assessments**: `http://project-service:3003/api/assessments`
- **Tasks**: `http://project-service:3003/api/tasks`
- **Milestones**: `http://project-service:3003/api/milestones`
- **Compliance Records**: `http://project-service:3003/api/compliance-records`

## Resource Limits

- **CPU Request**: 250m
- **CPU Limit**: 500m
- **Memory Request**: 256Mi
- **Memory Limit**: 512Mi

## Autoscaling Triggers

- **CPU**: 70% average utilization
- **Memory**: 80% average utilization