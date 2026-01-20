# Project Service Deployment Guide

This guide provides instructions for deploying the Project Service to Kubernetes.

## Prerequisites

- Docker installed and configured
- Kubernetes cluster running (local or cloud)
- kubectl configured to access your cluster
- Access to a Docker registry (Docker Hub, ECR, etc.)

## Deployment Steps

### 1. Build and Push Docker Image

Build and push the Docker image to your registry:

**Linux/macOS:**
```bash
./scripts/build-and-push.sh [version]
```

**Windows:**
```cmd
scripts\build-and-push.bat [version]
```

If no version is specified, `latest` will be used.

### 2. Configure Environment Variables

Update the Kubernetes manifests in `k8s/deployment.yaml` with your specific configuration:

- Database connection details
- RabbitMQ connection details
- Service registry (Consul) details
- Configuration service details
- CORS origins

### 3. Deploy to Kubernetes

Deploy the service to your Kubernetes cluster:

**Linux/macOS:**
```bash
./scripts/deploy-k8s.sh
```

**Windows:**
```cmd
scripts\deploy-k8s.bat
```

### 4. Verify Deployment

Test the deployment to ensure everything is working:

**Linux/macOS:**
```bash
./scripts/test-deployment.sh
```

**Windows:**
```cmd
scripts\test-deployment.bat
```

## Deployment Components

The deployment includes:

1. **Namespace**: `verifywise` - Isolated namespace for all services
2. **ConfigMap**: `project-service-config` - Non-sensitive configuration
3. **Secret**: `project-service-secrets` - Sensitive configuration (passwords, URLs)
4. **Deployment**: `project-service` - Main application deployment with 2 replicas
5. **Service**: `project-service` - ClusterIP service for internal communication
6. **HPA**: `project-service-hpa` - Horizontal Pod Autoscaler for scaling

## Configuration

### Environment Variables

The service uses the following environment variables:

#### Server Configuration
- `PORT`: Service port (default: 3003)
- `NODE_ENV`: Environment (development/production)
- `LOG_LEVEL`: Logging level (info, debug, warn, error)
- `CORS_ORIGIN`: Allowed CORS origins

#### Database Configuration
- `DB_HOST`: PostgreSQL host
- `DB_PORT`: PostgreSQL port
- `DB_NAME`: Database name
- `DB_USER`: Database username
- `DB_PASSWORD`: Database password

#### Event Bus Configuration
- `RABBITMQ_URL`: RabbitMQ connection URL
- `RABBITMQ_EXCHANGE`: Exchange name for events

#### Service Discovery
- `CONSUL_HOST`: Consul host for service registry
- `CONSUL_PORT`: Consul port
- `CONFIG_SERVICE_URL`: Configuration service URL

### Resource Limits

The deployment is configured with:
- **Requests**: 256Mi memory, 250m CPU
- **Limits**: 512Mi memory, 500m CPU

### Autoscaling

The HPA is configured to:
- Minimum replicas: 2
- Maximum replicas: 10
- CPU target: 70%
- Memory target: 80%

## Health Checks

The service provides health check endpoints:

- **Liveness Probe**: `GET /health` - Checks if the service is alive
- **Readiness Probe**: `GET /health` - Checks if the service is ready to serve traffic

## Monitoring

The service exposes metrics at `/metrics` endpoint for Prometheus scraping.

## API Endpoints

The service exposes the following API endpoints:

- `GET /health` - Health check
- `GET /metrics` - Prometheus metrics
- `/api/projects/*` - Project management endpoints
- `/api/assessments/*` - Assessment management endpoints
- `/api/tasks/*` - Task management endpoints
- `/api/milestones/*` - Milestone management endpoints
- `/api/compliance-records/*` - Compliance record endpoints

## Troubleshooting

### Common Issues

1. **Pod not starting**: Check logs with `kubectl logs -l app=project-service -n verifywise`
2. **Database connection issues**: Verify database credentials and connectivity
3. **Service registry issues**: Check Consul connectivity and configuration
4. **Event bus issues**: Verify RabbitMQ connectivity and exchange configuration

### Useful Commands

```bash
# Check deployment status
kubectl get deployment project-service -n verifywise

# Check pod status
kubectl get pods -l app=project-service -n verifywise

# View logs
kubectl logs -l app=project-service -n verifywise --tail=100

# Describe pod for troubleshooting
kubectl describe pod -l app=project-service -n verifywise

# Port forward for local testing
kubectl port-forward service/project-service 3003:3003 -n verifywise
```

## Scaling

To manually scale the service:

```bash
kubectl scale deployment project-service --replicas=5 -n verifywise
```

The HPA will automatically scale based on CPU and memory usage.

## Updates

To update the service:

1. Build and push a new image with a new version tag
2. Update the image tag in `k8s/deployment.yaml`
3. Apply the updated manifest: `kubectl apply -f k8s/deployment.yaml`

The deployment will perform a rolling update with zero downtime.