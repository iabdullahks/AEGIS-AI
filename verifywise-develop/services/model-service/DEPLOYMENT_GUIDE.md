# Model Service Deployment Guide

This guide provides comprehensive instructions for deploying the Model Service to Kubernetes.

## Prerequisites

Before deploying the Model Service, ensure you have:

1. **Kubernetes Cluster**: A running Kubernetes cluster (Minikube, Kind, EKS, GKE, or AKS)
2. **kubectl**: Kubernetes CLI tool installed and configured
3. **Docker**: Docker installed for building images
4. **Docker Registry Access**: Access to push images to a Docker registry
5. **Infrastructure Services**: The following services should be deployed:
   - PostgreSQL (for database)
   - RabbitMQ (for event bus)
   - Consul (for service registry and configuration)
   - MLFlow (optional, for model tracking)

## Deployment Steps

### Step 1: Build Docker Image

Build the Docker image for the Model Service:

**Linux/Mac:**
```bash
cd verifywise-develop/services/model-service
./scripts/build-and-push.sh [tag]
```

**Windows:**
```cmd
cd verifywise-develop\services\model-service
scripts\build-and-push.bat [tag]
```

The script will:
- Build the Docker image
- Tag it with the specified version (default: `latest`)
- Push it to the Docker registry

**Example:**
```bash
# Build and push with version tag
./scripts/build-and-push.sh v1.0.0

# Build and push with latest tag
./scripts/build-and-push.sh
```

### Step 2: Configure Environment

Before deploying, review and update the configuration in `k8s/deployment.yaml`:

#### ConfigMap Settings

Update the ConfigMap with your environment-specific values:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: model-service-config
  namespace: verifywise
data:
  PORT: "3003"
  NODE_ENV: "production"  # or "development", "staging"
  LOG_LEVEL: "info"       # or "debug", "warn", "error"
  CORS_ORIGIN: "https://verifywise.ai"
  MLFLOW_ENABLED: "true"  # Set to "false" to disable MLFlow
```

#### Secret Settings

Update the Secret with your actual credentials:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: model-service-secrets
  namespace: verifywise
type: Opaque
stringData:
  DB_HOST: "postgres-service"
  DB_PORT: "5432"
  DB_NAME: "model_service_db"
  DB_USER: "postgres"
  DB_PASSWORD: "your-secure-password"  # Change this!
  RABBITMQ_HOST: "rabbitmq-service"
  RABBITMQ_PORT: "5672"
  RABBITMQ_USER: "guest"
  RABBITMQ_PASSWORD: "your-secure-password"  # Change this!
  SERVICE_REGISTRY_HOST: "consul-service"
  SERVICE_REGISTRY_PORT: "8500"
  CONFIG_SERVICE_HOST: "consul-service"
  CONFIG_SERVICE_PORT: "8500"
  MLFLOW_TRACKING_URI: "http://mlflow-service:5000"
```

**Security Note:** Never commit actual passwords to version control. Use Kubernetes secrets management or external secret stores (e.g., HashiCorp Vault, AWS Secrets Manager).

### Step 3: Deploy to Kubernetes

Deploy the Model Service to your Kubernetes cluster:

**Linux/Mac:**
```bash
./scripts/deploy-k8s.sh [environment]
```

**Windows:**
```cmd
scripts\deploy-k8s.bat [environment]
```

The script will:
- Create the namespace if it doesn't exist
- Apply all Kubernetes manifests
- Wait for the deployment to be ready
- Display deployment status

**Example:**
```bash
# Deploy to development environment
./scripts/deploy-k8s.sh development

# Deploy to production environment
./scripts/deploy-k8s.sh production
```

### Step 4: Verify Deployment

Test the deployment to ensure everything is working correctly:

**Linux/Mac:**
```bash
./scripts/test-deployment.sh [namespace]
```

**Windows:**
```cmd
scripts\test-deployment.bat [namespace]
```

The test script will:
- Check namespace existence
- Verify deployment status
- Check pod health
- Test service endpoints
- Verify health checks
- Check HPA configuration
- Review recent logs and events

**Example:**
```bash
# Test deployment in verifywise namespace
./scripts/test-deployment.sh verifywise
```

## Deployment Architecture

The Model Service deployment includes:

### Deployment
- **Replicas**: 2 (minimum for high availability)
- **Image**: `verifywise/model-service:latest`
- **Port**: 3003
- **Resources**:
  - Requests: 256Mi memory, 250m CPU
  - Limits: 512Mi memory, 500m CPU

### Service
- **Type**: ClusterIP (internal service)
- **Port**: 3003
- **Selector**: `app=model-service`

### HorizontalPodAutoscaler
- **Min Replicas**: 2
- **Max Replicas**: 10
- **Target CPU**: 70%
- **Target Memory**: 80%

### Health Checks

**Liveness Probe:**
- Endpoint: `/api/health/live`
- Initial Delay: 30s
- Period: 10s
- Timeout: 5s
- Failure Threshold: 3

**Readiness Probe:**
- Endpoint: `/api/health/ready`
- Initial Delay: 20s
- Period: 5s
- Timeout: 3s
- Failure Threshold: 3

## Environment-Specific Deployments

### Development Environment

For development, you may want to:
- Use a single replica
- Reduce resource limits
- Enable debug logging
- Use local Docker registry

```yaml
spec:
  replicas: 1
  template:
    spec:
      containers:
      - name: model-service
        env:
        - name: NODE_ENV
          value: "development"
        - name: LOG_LEVEL
          value: "debug"
```

### Staging Environment

For staging, configure:
- 2 replicas for testing HA
- Production-like resources
- Staging database and services

### Production Environment

For production, ensure:
- Minimum 2 replicas
- Appropriate resource limits
- Production credentials
- Monitoring and alerting enabled
- Backup and disaster recovery configured

## Scaling

### Manual Scaling

Scale the deployment manually:

```bash
kubectl scale deployment model-service -n verifywise --replicas=5
```

### Automatic Scaling

The HorizontalPodAutoscaler automatically scales based on:
- CPU utilization (target: 70%)
- Memory utilization (target: 80%)

Monitor HPA status:

```bash
kubectl get hpa model-service-hpa -n verifywise
```

## Monitoring

### Check Deployment Status

```bash
kubectl get deployment model-service -n verifywise
```

### Check Pods

```bash
kubectl get pods -l app=model-service -n verifywise
```

### Check Service

```bash
kubectl get service model-service -n verifywise
```

### View Logs

```bash
# View logs from all pods
kubectl logs -l app=model-service -n verifywise

# View logs from specific pod
kubectl logs <pod-name> -n verifywise

# Follow logs
kubectl logs -f <pod-name> -n verifywise

# View logs from previous container (if crashed)
kubectl logs <pod-name> -n verifywise --previous
```

### Check Events

```bash
kubectl get events -n verifywise --field-selector involvedObject.name=model-service
```

## Troubleshooting

### Pods Not Starting

1. Check pod status:
```bash
kubectl describe pod <pod-name> -n verifywise
```

2. Check logs:
```bash
kubectl logs <pod-name> -n verifywise
```

3. Common issues:
   - Image pull errors: Check registry credentials
   - CrashLoopBackOff: Check application logs
   - Resource limits: Check if resources are available

### Health Checks Failing

1. Check health endpoint directly:
```bash
kubectl exec <pod-name> -n verifywise -- wget -q -O- http://localhost:3003/api/health
```

2. Check database connectivity:
```bash
kubectl exec <pod-name> -n verifywise -- env | grep DB_
```

3. Check service dependencies:
   - PostgreSQL is running
   - RabbitMQ is accessible
   - Consul is available

### Service Not Accessible

1. Check service endpoints:
```bash
kubectl get endpoints model-service -n verifywise
```

2. Check if pods are ready:
```bash
kubectl get pods -l app=model-service -n verifywise
```

3. Test from another pod:
```bash
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise -- wget -q -O- http://model-service:3003/api/health
```

### Database Connection Issues

1. Check database credentials in secrets
2. Verify database service is running
3. Check network policies
4. Test database connectivity:
```bash
kubectl exec <pod-name> -n verifywise -- nc -zv postgres-service 5432
```

### Event Bus Connection Issues

1. Check RabbitMQ credentials
2. Verify RabbitMQ service is running
3. Check RabbitMQ management UI
4. Test RabbitMQ connectivity:
```bash
kubectl exec <pod-name> -n verifywise -- nc -zv rabbitmq-service 5672
```

## Rolling Updates

To update the Model Service:

1. Build and push new image:
```bash
./scripts/build-and-push.sh v1.1.0
```

2. Update deployment image:
```bash
kubectl set image deployment/model-service model-service=verifywise/model-service:v1.1.0 -n verifywise
```

3. Monitor rollout:
```bash
kubectl rollout status deployment/model-service -n verifywise
```

4. Check rollout history:
```bash
kubectl rollout history deployment/model-service -n verifywise
```

## Rollback

If an update causes issues, rollback to previous version:

```bash
# Rollback to previous version
kubectl rollout undo deployment/model-service -n verifywise

# Rollback to specific revision
kubectl rollout undo deployment/model-service -n verifywise --to-revision=2
```

## Cleanup

To remove the Model Service deployment:

```bash
kubectl delete -f k8s/deployment.yaml -n verifywise
```

To remove the entire namespace:

```bash
kubectl delete namespace verifywise
```

## Best Practices

1. **Use Version Tags**: Always tag images with version numbers, not just `latest`
2. **Resource Limits**: Set appropriate resource requests and limits
3. **Health Checks**: Ensure health check endpoints are reliable
4. **Secrets Management**: Use external secret stores for production
5. **Monitoring**: Set up monitoring and alerting
6. **Backup**: Regularly backup database
7. **Testing**: Test deployments in staging before production
8. **Documentation**: Keep deployment documentation up to date

## Next Steps

After deploying the Model Service:

1. **Update API Gateway**: Configure routing to Model Service (Task 38)
2. **Monitor Service**: Set up monitoring dashboards
3. **Test Integration**: Verify integration with other services
4. **Load Testing**: Perform load testing to validate scaling
5. **Documentation**: Update operational runbooks

## Support

For issues or questions:
- Check logs: `kubectl logs -l app=model-service -n verifywise`
- Review events: `kubectl get events -n verifywise`
- Consult troubleshooting section above
- Contact DevOps team

## References

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Docker Documentation](https://docs.docker.com/)
- [Model Service README](./README.md)
- [Microservices Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
