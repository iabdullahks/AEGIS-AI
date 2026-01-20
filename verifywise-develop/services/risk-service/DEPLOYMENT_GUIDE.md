# Risk Service Deployment Guide

This guide provides comprehensive instructions for deploying the Risk Service to Kubernetes.

## Prerequisites

- Docker installed and configured
- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl configured to access your cluster
- Docker registry access (Docker Hub or private registry)

## Deployment Steps

### 1. Build Docker Image

Build and push the Docker image to your registry:

**Linux/Mac:**
```bash
cd verifywise-develop/services/risk-service
./scripts/build-and-push.sh [tag]
```

**Windows:**
```cmd
cd verifywise-develop\services\risk-service
scripts\build-and-push.bat [tag]
```

The script will:
- Build the Docker image using the Dockerfile
- Tag the image with the specified tag (default: latest)
- Push the image to the registry

**Custom Registry:**
```bash
export DOCKER_REGISTRY=your-registry.com/your-org
./scripts/build-and-push.sh v1.0.0
```

### 2. Configure Kubernetes Manifests

Review and update the configuration in `k8s/deployment.yaml`:

**ConfigMap (risk-service-config):**
- `PORT`: Service port (default: 3004)
- `NODE_ENV`: Environment (production/development)
- `LOG_LEVEL`: Logging level (info/debug/error)
- `CORS_ORIGIN`: Allowed CORS origin

**Secrets (risk-service-secrets):**
- Database credentials
- RabbitMQ connection details
- Service registry configuration
- Redis configuration
- JWT secret
- External risk repository credentials

**Important:** Update the secrets with production values before deploying!

### 3. Deploy to Kubernetes

Deploy the service to your Kubernetes cluster:

**Linux/Mac:**
```bash
./scripts/deploy-k8s.sh [environment]
```

**Windows:**
```cmd
scripts\deploy-k8s.bat [environment]
```

The script will:
- Create the `verifywise` namespace if it doesn't exist
- Apply all Kubernetes manifests
- Wait for the deployment to be ready
- Display deployment status

### 4. Verify Deployment

Test the deployment to ensure everything is working:

**Linux/Mac:**
```bash
./scripts/test-deployment.sh
```

**Windows:**
```cmd
scripts\test-deployment.bat
```

The test script checks:
- Namespace exists
- Deployment is ready
- Service is created
- HPA is configured
- Pods are running
- Health endpoint is responding
- No errors in logs

## Kubernetes Resources

The deployment creates the following resources:

### Namespace
- `verifywise`: Namespace for all VerifyWise services

### ConfigMap
- `risk-service-config`: Non-sensitive configuration

### Secret
- `risk-service-secrets`: Sensitive configuration (credentials, API keys)

### Deployment
- `risk-service`: Main deployment with 2 replicas
- Container image: `verifywise/risk-service:latest`
- Resource requests: 256Mi memory, 250m CPU
- Resource limits: 512Mi memory, 500m CPU
- Liveness probe: HTTP GET /health on port 3004
- Readiness probe: HTTP GET /health on port 3004

### Service
- `risk-service`: ClusterIP service
- Port 3004: HTTP API
- Port 9090: Prometheus metrics

### HorizontalPodAutoscaler
- `risk-service-hpa`: Auto-scaling configuration
- Min replicas: 2
- Max replicas: 10
- Target CPU utilization: 70%
- Target memory utilization: 80%

## Accessing the Service

### From within the cluster:
```
http://risk-service.verifywise.svc.cluster.local:3004
```

### Port forwarding for local access:
```bash
kubectl port-forward -n verifywise svc/risk-service 3004:3004
```

Then access at: http://localhost:3004

### Through API Gateway:
The service should be accessed through the API Gateway at:
```
http://api-gateway/api/risks/*
http://api-gateway/api/vendors/*
```

## Monitoring

### View Logs
```bash
# All pods
kubectl logs -l app=risk-service -n verifywise

# Specific pod
kubectl logs <pod-name> -n verifywise

# Follow logs
kubectl logs -f -l app=risk-service -n verifywise
```

### Check Pod Status
```bash
kubectl get pods -l app=risk-service -n verifywise
```

### Check Deployment Status
```bash
kubectl get deployment risk-service -n verifywise
```

### Check HPA Status
```bash
kubectl get hpa risk-service-hpa -n verifywise
```

### View Resource Usage
```bash
kubectl top pods -l app=risk-service -n verifywise
```

### Prometheus Metrics
Metrics are exposed on port 9090:
```bash
kubectl port-forward -n verifywise svc/risk-service 9090:9090
```
Access metrics at: http://localhost:9090/metrics

## Scaling

### Manual Scaling
```bash
kubectl scale deployment risk-service -n verifywise --replicas=5
```

### Update HPA
Edit the HPA configuration:
```bash
kubectl edit hpa risk-service-hpa -n verifywise
```

## Updating the Service

### Rolling Update
```bash
# Build and push new image
./scripts/build-and-push.sh v1.1.0

# Update deployment
kubectl set image deployment/risk-service -n verifywise \
  risk-service=verifywise/risk-service:v1.1.0

# Monitor rollout
kubectl rollout status deployment/risk-service -n verifywise
```

### Rollback
```bash
# Rollback to previous version
kubectl rollout undo deployment/risk-service -n verifywise

# Rollback to specific revision
kubectl rollout undo deployment/risk-service -n verifywise --to-revision=2

# View rollout history
kubectl rollout history deployment/risk-service -n verifywise
```

## Troubleshooting

### Pods not starting
```bash
# Check pod events
kubectl describe pod <pod-name> -n verifywise

# Check logs
kubectl logs <pod-name> -n verifywise

# Check previous container logs (if crashed)
kubectl logs <pod-name> -n verifywise --previous
```

### Service not accessible
```bash
# Check service endpoints
kubectl get endpoints risk-service -n verifywise

# Check service details
kubectl describe service risk-service -n verifywise

# Test from another pod
kubectl run -it --rm debug --image=alpine --restart=Never -n verifywise -- sh
# Inside the pod:
wget -O- http://risk-service:3004/health
```

### Database connection issues
```bash
# Check database service
kubectl get service postgres-service -n verifywise

# Test database connectivity from pod
kubectl exec -it <pod-name> -n verifywise -- sh
# Inside the pod:
nc -zv postgres-service 5432
```

### RabbitMQ connection issues
```bash
# Check RabbitMQ service
kubectl get service rabbitmq-service -n verifywise

# Check RabbitMQ logs
kubectl logs -l app=rabbitmq -n verifywise
```

### High memory/CPU usage
```bash
# Check resource usage
kubectl top pods -l app=risk-service -n verifywise

# Check HPA status
kubectl get hpa risk-service-hpa -n verifywise

# Adjust resource limits if needed
kubectl edit deployment risk-service -n verifywise
```

## Environment-Specific Configurations

### Development
- Lower resource limits
- Debug logging enabled
- Single replica for easier debugging

### Staging
- Production-like configuration
- Moderate resource limits
- 2 replicas minimum

### Production
- Full resource limits
- Info-level logging
- 2+ replicas minimum
- Strict security policies
- Production secrets

## Security Considerations

1. **Secrets Management**: Use Kubernetes secrets or external secret managers (Vault, AWS Secrets Manager)
2. **Network Policies**: Implement network policies to restrict pod-to-pod communication
3. **RBAC**: Configure proper role-based access control
4. **Image Security**: Scan images for vulnerabilities before deployment
5. **TLS**: Enable TLS for all external communications

## Next Steps

After deploying the Risk Service:

1. Configure API Gateway routing (Task 46)
2. Run checkpoint validation (Task 47)
3. Monitor service health and performance
4. Set up alerts for critical metrics
5. Document any environment-specific configurations

## Related Documentation

- [Quick Reference](./KUBERNETES_QUICK_REFERENCE.md)
- [Infrastructure Integration](./INFRASTRUCTURE_INTEGRATION.md)
- [Event Publishing](./EVENT_QUICK_REFERENCE.md)
- [Migration Guide](./MIGRATION_GUIDE.md)
