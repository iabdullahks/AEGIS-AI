# Policy Service Deployment Guide

This guide provides comprehensive instructions for deploying the Policy Service to Kubernetes.

## Prerequisites

Before deploying the Policy Service, ensure you have:

1. **Kubernetes Cluster**: A running Kubernetes cluster (Minikube, Kind, EKS, GKE, or AKS)
2. **kubectl**: Kubernetes CLI tool installed and configured
3. **Docker**: Docker installed for building images
4. **Docker Registry Access**: Access to push images to your Docker registry
5. **Infrastructure Services**: The following services should be deployed:
   - PostgreSQL (for database)
   - RabbitMQ (for event bus)
   - Consul (for service registry and configuration)
   - Redis (for caching)
   - Jaeger (for distributed tracing)
   - Prometheus (for metrics)

## Deployment Steps

### Step 1: Build Docker Image

Build and push the Docker image to your registry:

**Linux/Mac:**
```bash
cd verifywise-develop/services/policy-service
./scripts/build-and-push.sh [tag]
```

**Windows:**
```cmd
cd verifywise-develop\services\policy-service
scripts\build-and-push.bat [tag]
```

The `[tag]` parameter is optional and defaults to `latest`.

**Example:**
```bash
# Build with default 'latest' tag
./scripts/build-and-push.sh

# Build with specific version tag
./scripts/build-and-push.sh v1.0.0
```

### Step 2: Configure Secrets

Before deploying, update the secrets in `k8s/deployment.yaml`:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: policy-service-secrets
  namespace: verifywise
type: Opaque
stringData:
  DB_PASSWORD: "your-secure-password"
  RABBITMQ_URL: "amqp://user:password@rabbitmq-service:5672/"
  # Update other sensitive values as needed
```

**Important:** Never commit real secrets to version control. Use Kubernetes secrets management or external secret managers (e.g., HashiCorp Vault, AWS Secrets Manager).

### Step 3: Deploy to Kubernetes

Deploy the service to your Kubernetes cluster:

**Linux/Mac:**
```bash
./scripts/deploy-k8s.sh [environment]
```

**Windows:**
```cmd
scripts\deploy-k8s.bat [environment]
```

The `[environment]` parameter is optional and defaults to `development`.

**Example:**
```bash
# Deploy to development
./scripts/deploy-k8s.sh development

# Deploy to production
./scripts/deploy-k8s.sh production
```

### Step 4: Verify Deployment

Test the deployment to ensure everything is working correctly:

**Linux/Mac:**
```bash
./scripts/test-deployment.sh
```

**Windows:**
```cmd
scripts\test-deployment.bat
```

This script will verify:
- Namespace exists
- Deployment is ready
- Service is created
- HPA is configured
- Pods are running
- Health endpoint is responding
- No critical errors in logs

## Kubernetes Resources

The deployment creates the following Kubernetes resources:

### Namespace
- **Name:** `verifywise`
- **Purpose:** Isolates Policy Service resources

### ConfigMap
- **Name:** `policy-service-config`
- **Contains:** Non-sensitive configuration values
  - PORT
  - NODE_ENV
  - LOG_LEVEL
  - LOG_FORMAT
  - SERVICE_NAME
  - PROMETHEUS_PORT

### Secret
- **Name:** `policy-service-secrets`
- **Contains:** Sensitive configuration values
  - Database credentials
  - RabbitMQ connection details
  - Service registry configuration
  - Redis configuration
  - Jaeger configuration
  - API rate limiting settings

### Deployment
- **Name:** `policy-service`
- **Replicas:** 2 (minimum)
- **Image:** `verifywise/policy-service:latest`
- **Ports:**
  - 3000 (HTTP API)
  - 9090 (Prometheus metrics)
- **Resource Limits:**
  - Memory: 256Mi (request) / 512Mi (limit)
  - CPU: 250m (request) / 500m (limit)
- **Health Checks:**
  - Liveness probe: `/health` endpoint
  - Readiness probe: `/health` endpoint

### Service
- **Name:** `policy-service`
- **Type:** ClusterIP
- **Ports:**
  - 3000 (HTTP)
  - 9090 (Metrics)

### HorizontalPodAutoscaler
- **Name:** `policy-service-hpa`
- **Min Replicas:** 2
- **Max Replicas:** 10
- **Metrics:**
  - CPU: 70% utilization
  - Memory: 80% utilization

## Monitoring and Observability

### Health Checks

The service exposes a health check endpoint:

```bash
# Check health from within the cluster
kubectl exec -it <pod-name> -n verifywise -- wget -q -O- http://localhost:3000/health

# Port-forward and check locally
kubectl port-forward svc/policy-service 3000:3000 -n verifywise
curl http://localhost:3000/health
```

### Metrics

Prometheus metrics are exposed on port 9090:

```bash
# Port-forward metrics endpoint
kubectl port-forward svc/policy-service 9090:9090 -n verifywise
curl http://localhost:9090/metrics
```

### Logs

View service logs:

```bash
# View logs from all pods
kubectl logs -l app=policy-service -n verifywise

# Follow logs in real-time
kubectl logs -f -l app=policy-service -n verifywise

# View logs from specific pod
kubectl logs <pod-name> -n verifywise
```

### Distributed Tracing

The service integrates with Jaeger for distributed tracing. Access the Jaeger UI to view traces:

```bash
# Port-forward Jaeger UI
kubectl port-forward svc/jaeger-query 16686:16686 -n verifywise
# Open http://localhost:16686 in browser
```

## Scaling

### Manual Scaling

Scale the deployment manually:

```bash
# Scale to 5 replicas
kubectl scale deployment policy-service --replicas=5 -n verifywise

# Verify scaling
kubectl get deployment policy-service -n verifywise
```

### Autoscaling

The HPA automatically scales based on CPU and memory utilization:

```bash
# Check HPA status
kubectl get hpa policy-service-hpa -n verifywise

# Describe HPA for detailed metrics
kubectl describe hpa policy-service-hpa -n verifywise
```

## Updating the Service

### Rolling Update

Update the service with a new image version:

```bash
# Build and push new image
./scripts/build-and-push.sh v1.1.0

# Update deployment
kubectl set image deployment/policy-service policy-service=verifywise/policy-service:v1.1.0 -n verifywise

# Monitor rollout
kubectl rollout status deployment/policy-service -n verifywise
```

### Rollback

If an update causes issues, rollback to the previous version:

```bash
# Rollback to previous version
kubectl rollout undo deployment/policy-service -n verifywise

# Rollback to specific revision
kubectl rollout undo deployment/policy-service --to-revision=2 -n verifywise

# Check rollout history
kubectl rollout history deployment/policy-service -n verifywise
```

## Troubleshooting

### Pods Not Starting

Check pod status and events:

```bash
# Get pod status
kubectl get pods -l app=policy-service -n verifywise

# Describe pod for events
kubectl describe pod <pod-name> -n verifywise

# Check logs
kubectl logs <pod-name> -n verifywise
```

### Database Connection Issues

Verify database connectivity:

```bash
# Check if PostgreSQL service is running
kubectl get svc postgres-service -n verifywise

# Test connection from pod
kubectl exec -it <pod-name> -n verifywise -- sh
# Inside pod:
# wget -q -O- http://postgres-service:5432
```

### Event Bus Connection Issues

Verify RabbitMQ connectivity:

```bash
# Check if RabbitMQ service is running
kubectl get svc rabbitmq-service -n verifywise

# Check RabbitMQ management UI
kubectl port-forward svc/rabbitmq-service 15672:15672 -n verifywise
# Open http://localhost:15672 in browser
```

### Service Registry Issues

Verify Consul connectivity:

```bash
# Check if Consul service is running
kubectl get svc consul-service -n verifywise

# Check Consul UI
kubectl port-forward svc/consul-service 8500:8500 -n verifywise
# Open http://localhost:8500 in browser
```

### High Memory/CPU Usage

Check resource usage:

```bash
# View resource usage
kubectl top pods -l app=policy-service -n verifywise

# Check HPA status
kubectl get hpa policy-service-hpa -n verifywise

# Adjust resource limits if needed
kubectl edit deployment policy-service -n verifywise
```

## Environment-Specific Configuration

### Development Environment

For development, you may want to:
- Use lower resource limits
- Enable debug logging
- Disable autoscaling

```bash
# Update ConfigMap for development
kubectl edit configmap policy-service-config -n verifywise
# Set LOG_LEVEL: "debug"
# Set NODE_ENV: "development"
```

### Production Environment

For production, ensure:
- Proper resource limits are set
- Secrets are managed securely
- Monitoring and alerting are configured
- Backup and disaster recovery plans are in place

```bash
# Update ConfigMap for production
kubectl edit configmap policy-service-config -n verifywise
# Set LOG_LEVEL: "info"
# Set NODE_ENV: "production"
```

## Cleanup

To remove the Policy Service from Kubernetes:

```bash
# Delete all resources
kubectl delete -f k8s/deployment.yaml -n verifywise

# Or delete specific resources
kubectl delete deployment policy-service -n verifywise
kubectl delete service policy-service -n verifywise
kubectl delete hpa policy-service-hpa -n verifywise
kubectl delete configmap policy-service-config -n verifywise
kubectl delete secret policy-service-secrets -n verifywise
```

## Next Steps

After deploying the Policy Service:

1. **Configure API Gateway**: Update API Gateway routing to include Policy Service endpoints
2. **Test Integration**: Verify integration with other microservices
3. **Monitor Performance**: Set up alerts and dashboards in Grafana
4. **Load Testing**: Perform load testing to validate autoscaling
5. **Documentation**: Update API documentation with Policy Service endpoints

## Support

For issues or questions:
- Check the [Troubleshooting](#troubleshooting) section
- Review service logs
- Consult the main [README.md](README.md)
- Contact the VerifyWise team
