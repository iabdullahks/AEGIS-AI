# Evaluation Service Deployment Guide

This guide provides comprehensive instructions for deploying the Evaluation Service to Kubernetes.

## Prerequisites

Before deploying the Evaluation Service, ensure you have:

1. **Kubernetes Cluster**: A running Kubernetes cluster (Minikube, Kind, EKS, GKE, or AKS)
2. **kubectl**: Kubernetes command-line tool installed and configured
3. **Docker**: Docker installed for building images
4. **Infrastructure Services**: The following services should be deployed:
   - PostgreSQL database
   - Redis cache
   - RabbitMQ event bus
   - Consul service registry
   - Configuration service (optional)

## Deployment Steps

### Step 1: Build Docker Image

Build the Docker image for the Evaluation Service:

```bash
# Linux/Mac
./scripts/build-and-push.sh [version]

# Windows
scripts\build-and-push.bat [version]
```

**Options:**
- `version`: Optional version tag (default: `latest`)
- Set `DOCKER_REGISTRY` environment variable to push to a remote registry

**Example:**
```bash
# Build with default version
./scripts/build-and-push.sh

# Build with specific version
./scripts/build-and-push.sh v1.0.0

# Build and push to remote registry
export DOCKER_REGISTRY=myregistry.azurecr.io
./scripts/build-and-push.sh v1.0.0
```

### Step 2: Configure Secrets

Before deploying, update the secrets in `k8s/deployment.yaml`:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: evaluation-service-secrets
  namespace: verifywise-services
type: Opaque
stringData:
  DB_HOST: "postgres-service"
  DB_PORT: "5432"
  DB_NAME: "evaluation_db"
  DB_USER: "postgres"
  DB_PASSWORD: "your-secure-password"  # Change this!
  REDIS_PASSWORD: "your-redis-password"  # Change this!
  BACKEND_URL: "https://your-frontend-url.com"
```

**Important:** Never commit real secrets to version control. Use Kubernetes secrets management or external secret stores (e.g., HashiCorp Vault, AWS Secrets Manager).

### Step 3: Deploy to Kubernetes

Deploy the service to your Kubernetes cluster:

```bash
# Linux/Mac
./scripts/deploy-k8s.sh

# Windows
scripts\deploy-k8s.bat
```

This script will:
1. Create the `verifywise-services` namespace if it doesn't exist
2. Apply all Kubernetes manifests (ConfigMap, Secret, Deployment, Service, HPA)
3. Wait for the deployment to be ready
4. Display deployment status

### Step 4: Verify Deployment

Test the deployed service:

```bash
# Linux/Mac
./scripts/test-deployment.sh

# Windows
scripts\test-deployment.bat
```

This script will:
1. Check if pods are running
2. Test health endpoints (`/health`, `/ready`)
3. Test metrics endpoint (`/metrics`)
4. Test root endpoint (`/`)
5. Display recent logs

## Configuration

### Environment Variables

The Evaluation Service uses the following environment variables:

#### Required Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DB_HOST` | PostgreSQL host | `postgres-service` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `evaluation_db` |
| `DB_USER` | Database user | `postgres` |
| `DB_PASSWORD` | Database password | - |

#### Optional Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `LLM_EVALS_PORT` | Service port | `8000` |
| `SERVICE_NAME` | Service name | `evaluation-service` |
| `LOG_LEVEL` | Logging level | `INFO` |
| `REDIS_URL` | Redis connection URL | `redis://redis-service:6379/0` |
| `BACKEND_URL` | Frontend URL for CORS | `http://localhost:3000` |
| `CONSUL_HOST` | Consul host | `consul-service` |
| `CONSUL_PORT` | Consul port | `8500` |
| `CONFIG_SERVICE_URL` | Configuration service URL | `http://config-service:8888` |
| `RABBITMQ_URL` | RabbitMQ connection URL | `amqp://rabbitmq-service:5672` |

### Resource Limits

The deployment is configured with the following resource limits:

**Requests:**
- Memory: 512Mi
- CPU: 500m

**Limits:**
- Memory: 2Gi
- CPU: 2000m

These can be adjusted in `k8s/deployment.yaml` based on your workload requirements.

### Autoscaling

The Horizontal Pod Autoscaler (HPA) is configured with:

- **Min Replicas:** 2
- **Max Replicas:** 10
- **CPU Target:** 70% utilization
- **Memory Target:** 80% utilization

The HPA will automatically scale the number of pods based on resource utilization.

## Accessing the Service

### Within the Cluster

Other services can access the Evaluation Service using:

```
http://evaluation-service.verifywise-services.svc.cluster.local:8000
```

Or simply:

```
http://evaluation-service:8000
```

(if in the same namespace)

### From Outside the Cluster

#### Port Forwarding (Development)

```bash
kubectl port-forward svc/evaluation-service 8000:8000 -n verifywise-services
```

Then access at: `http://localhost:8000`

#### Ingress (Production)

Configure an Ingress resource to expose the service:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: evaluation-service-ingress
  namespace: verifywise-services
spec:
  rules:
  - host: api.yourdomain.com
    http:
      paths:
      - path: /api/evaluations
        pathType: Prefix
        backend:
          service:
            name: evaluation-service
            port:
              number: 8000
```

## Monitoring

### Health Checks

The service exposes the following health endpoints:

- **Liveness Probe:** `GET /health`
  - Returns service health status
  - Used by Kubernetes to restart unhealthy pods

- **Readiness Probe:** `GET /ready`
  - Returns readiness status
  - Used by Kubernetes to route traffic only to ready pods

### Metrics

Prometheus metrics are exposed at:

```
GET /metrics
```

Key metrics include:
- Request count and latency
- Database connection pool status
- Redis connection status
- Service health status

### Logs

View service logs:

```bash
# View logs from all pods
kubectl logs -f deployment/evaluation-service -n verifywise-services

# View logs from a specific pod
kubectl logs -f <pod-name> -n verifywise-services

# View logs from previous container (if crashed)
kubectl logs <pod-name> -n verifywise-services --previous
```

## Troubleshooting

### Pods Not Starting

1. Check pod status:
   ```bash
   kubectl get pods -n verifywise-services -l app=evaluation-service
   ```

2. Describe pod for events:
   ```bash
   kubectl describe pod <pod-name> -n verifywise-services
   ```

3. Check logs:
   ```bash
   kubectl logs <pod-name> -n verifywise-services
   ```

### Database Connection Issues

1. Verify database service is running:
   ```bash
   kubectl get svc postgres-service -n verifywise-services
   ```

2. Test database connectivity from pod:
   ```bash
   kubectl exec <pod-name> -n verifywise-services -- \
     curl -v telnet://postgres-service:5432
   ```

3. Check database credentials in secrets:
   ```bash
   kubectl get secret evaluation-service-secrets -n verifywise-services -o yaml
   ```

### Service Registry Issues

1. Verify Consul is running:
   ```bash
   kubectl get pods -n verifywise-services -l app=consul
   ```

2. Check service registration:
   ```bash
   kubectl port-forward svc/consul-service 8500:8500 -n verifywise-services
   # Visit http://localhost:8500/ui
   ```

3. Check service logs for registration errors:
   ```bash
   kubectl logs <pod-name> -n verifywise-services | grep "service registry"
   ```

### Event Bus Connection Issues

1. Verify RabbitMQ is running:
   ```bash
   kubectl get pods -n verifywise-services -l app=rabbitmq
   ```

2. Check RabbitMQ management UI:
   ```bash
   kubectl port-forward svc/rabbitmq-service 15672:15672 -n verifywise-services
   # Visit http://localhost:15672
   ```

3. Test event publishing:
   ```bash
   # Use the test script from Task 27
   python scripts/test-event-publishing.py
   ```

## Updating the Service

### Rolling Update

To update the service with a new version:

1. Build new image:
   ```bash
   ./scripts/build-and-push.sh v1.1.0
   ```

2. Update deployment:
   ```bash
   kubectl set image deployment/evaluation-service \
     evaluation-service=evaluation-service:v1.1.0 \
     -n verifywise-services
   ```

3. Monitor rollout:
   ```bash
   kubectl rollout status deployment/evaluation-service -n verifywise-services
   ```

### Rollback

If the update fails, rollback to the previous version:

```bash
kubectl rollout undo deployment/evaluation-service -n verifywise-services
```

## Scaling

### Manual Scaling

Scale the number of replicas manually:

```bash
kubectl scale deployment evaluation-service --replicas=5 -n verifywise-services
```

### Autoscaling

The HPA automatically scales based on CPU and memory utilization. To adjust HPA settings:

```bash
kubectl edit hpa evaluation-service-hpa -n verifywise-services
```

## Cleanup

To remove the Evaluation Service:

```bash
kubectl delete -f k8s/deployment.yaml
```

To remove the entire namespace:

```bash
kubectl delete namespace verifywise-services
```

## Next Steps

After deploying the Evaluation Service:

1. **Update API Gateway Routing** (Task 30)
   - Configure routing for `/api/evaluations/*`
   - Configure routing for `/api/test-suites/*`
   - Configure routing for `/api/benchmarks/*`

2. **Validate Service** (Task 31)
   - Test evaluation execution
   - Test event publishing
   - Test automatic evaluation triggering
   - Monitor service health

## Additional Resources

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Docker Documentation](https://docs.docker.com/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Prometheus Metrics](https://prometheus.io/docs/introduction/overview/)
