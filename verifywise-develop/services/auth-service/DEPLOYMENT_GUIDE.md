# Auth Service Deployment Guide

This guide provides comprehensive instructions for deploying the Auth Service to Kubernetes.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Detailed Deployment Steps](#detailed-deployment-steps)
- [Configuration](#configuration)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)
- [Scaling](#scaling)
- [Rollback](#rollback)

## Prerequisites

### Required Tools

1. **Docker** - For building container images
   - Install: https://docs.docker.com/get-docker/
   - Verify: `docker --version`

2. **kubectl** - Kubernetes command-line tool
   - Install: https://kubernetes.io/docs/tasks/tools/
   - Verify: `kubectl version --client`

3. **Kubernetes Cluster** - One of the following:
   - Minikube (local development)
   - Kind (local development)
   - EKS, GKE, AKS (cloud production)

### Infrastructure Requirements

Before deploying the Auth Service, ensure the following infrastructure components are deployed:

1. **PostgreSQL Database** - For Auth Service data
2. **Redis** - For caching (optional but recommended)
3. **RabbitMQ** - Event bus for inter-service communication
4. **Consul** - Service registry for service discovery
5. **Spring Cloud Config** - Configuration service

See the [Infrastructure Setup Guide](../../kubernetes/microservices/README.md) for details.

## Quick Start

### Option 1: Automated Deployment (Recommended)

```bash
# Build and push Docker image
./scripts/build-and-push.sh

# Deploy to Kubernetes
./scripts/deploy-k8s.sh
```

### Option 2: Manual Deployment

```bash
# 1. Build Docker image
docker build -t auth-service:latest .

# 2. Tag for registry
docker tag auth-service:latest localhost:5000/auth-service:latest

# 3. Push to registry
docker push localhost:5000/auth-service:latest

# 4. Deploy to Kubernetes
kubectl apply -f k8s/deployment.yaml
```

## Detailed Deployment Steps

### Step 1: Configure Environment

Update the ConfigMap and Secrets in `k8s/deployment.yaml`:

**ConfigMap (Non-sensitive configuration):**
```yaml
data:
  NODE_ENV: "production"
  PORT: "3001"
  SERVICE_NAME: "auth-service"
  LOG_LEVEL: "info"
  LOG_FORMAT: "json"
```

**Secrets (Sensitive configuration):**
```yaml
stringData:
  DB_HOST: "postgres-service"
  DB_PORT: "5432"
  DB_NAME: "auth_db"
  DB_USER: "postgres"
  DB_PASSWORD: "your-secure-password"
  JWT_SECRET: "your-jwt-secret-key"
  GOOGLE_CLIENT_ID: "your-google-client-id"
  GOOGLE_CLIENT_SECRET: "your-google-client-secret"
```

**Important:** Never commit real secrets to version control. Use Kubernetes secrets management or external secret stores like HashiCorp Vault.

### Step 2: Build Docker Image

Build the Docker image with proper versioning:

```bash
# Build with version tag
VERSION=1.0.0 ./scripts/build-and-push.sh

# Or build manually
docker build -t auth-service:1.0.0 .
```

The Dockerfile uses multi-stage builds for optimization:
- **Builder stage**: Compiles TypeScript to JavaScript
- **Production stage**: Runs the compiled application with minimal dependencies

### Step 3: Push to Container Registry

Push the image to your container registry:

**For local development (Minikube/Kind):**
```bash
# Minikube
eval $(minikube docker-env)
docker build -t auth-service:latest .

# Kind
kind load docker-image auth-service:latest
```

**For cloud registries:**
```bash
# Docker Hub
docker tag auth-service:latest username/auth-service:latest
docker push username/auth-service:latest

# AWS ECR
aws ecr get-login-password --region region | docker login --username AWS --password-stdin account-id.dkr.ecr.region.amazonaws.com
docker tag auth-service:latest account-id.dkr.ecr.region.amazonaws.com/auth-service:latest
docker push account-id.dkr.ecr.region.amazonaws.com/auth-service:latest

# Google GCR
docker tag auth-service:latest gcr.io/project-id/auth-service:latest
docker push gcr.io/project-id/auth-service:latest
```

### Step 4: Deploy to Kubernetes

Deploy using the provided script:

```bash
# Deploy to default namespace (verifywise-services)
./scripts/deploy-k8s.sh

# Deploy to custom namespace
NAMESPACE=production ./scripts/deploy-k8s.sh

# Deploy specific environment
ENVIRONMENT=staging ./scripts/deploy-k8s.sh
```

Or deploy manually:

```bash
# Create namespace
kubectl create namespace verifywise-services

# Apply manifests
kubectl apply -f k8s/deployment.yaml -n verifywise-services

# Wait for rollout
kubectl rollout status deployment/auth-service -n verifywise-services
```

### Step 5: Verify Deployment

Check deployment status:

```bash
# Check pods
kubectl get pods -n verifywise-services -l app=auth-service

# Check deployment
kubectl get deployment auth-service -n verifywise-services

# Check service
kubectl get service auth-service -n verifywise-services

# Check HPA
kubectl get hpa auth-service-hpa -n verifywise-services
```

## Configuration

### Resource Limits

The deployment includes resource requests and limits:

```yaml
resources:
  requests:
    memory: "256Mi"
    cpu: "250m"
  limits:
    memory: "512Mi"
    cpu: "500m"
```

Adjust based on your workload:
- **Development**: Lower limits (128Mi/100m)
- **Production**: Higher limits (1Gi/1000m)

### Horizontal Pod Autoscaler

The HPA automatically scales pods based on CPU and memory usage:

```yaml
minReplicas: 2
maxReplicas: 10
metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

Customize scaling behavior:
```bash
# Update HPA
kubectl autoscale deployment auth-service \
  --min=2 --max=20 \
  --cpu-percent=80 \
  -n verifywise-services
```

### Health Checks

The deployment includes liveness and readiness probes:

**Liveness Probe** (restarts unhealthy pods):
```yaml
livenessProbe:
  httpGet:
    path: /health
    port: 3001
  initialDelaySeconds: 30
  periodSeconds: 10
```

**Readiness Probe** (removes unhealthy pods from service):
```yaml
readinessProbe:
  httpGet:
    path: /ready
    port: 3001
  initialDelaySeconds: 10
  periodSeconds: 5
```

## Verification

### 1. Check Pod Status

```bash
kubectl get pods -n verifywise-services -l app=auth-service
```

Expected output:
```
NAME                            READY   STATUS    RESTARTS   AGE
auth-service-7d9f8b6c5d-abc12   1/1     Running   0          2m
auth-service-7d9f8b6c5d-def34   1/1     Running   0          2m
```

### 2. Check Logs

```bash
# View logs from all pods
kubectl logs -f deployment/auth-service -n verifywise-services

# View logs from specific pod
kubectl logs -f auth-service-7d9f8b6c5d-abc12 -n verifywise-services

# View last 100 lines
kubectl logs --tail=100 deployment/auth-service -n verifywise-services
```

### 3. Test Health Endpoint

```bash
# Port forward to local machine
kubectl port-forward service/auth-service 3001:3001 -n verifywise-services

# Test health endpoint
curl http://localhost:3001/health

# Expected response
{"status":"ok","timestamp":"2024-01-15T10:30:00.000Z"}
```

### 4. Test API Endpoints

```bash
# Register a user
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123!",
    "firstName": "Test",
    "lastName": "User"
  }'

# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123!"
  }'
```

### 5. Verify Service Registration

If using Consul for service discovery:

```bash
# Check Consul UI or API
curl http://consul-service:8500/v1/catalog/service/auth-service
```

## Troubleshooting

### Pods Not Starting

**Check pod events:**
```bash
kubectl describe pod <pod-name> -n verifywise-services
```

**Common issues:**
- Image pull errors: Check image name and registry credentials
- Resource limits: Increase memory/CPU limits
- Database connection: Verify database is accessible

### Database Connection Issues

**Check database connectivity:**
```bash
# Exec into pod
kubectl exec -it <pod-name> -n verifywise-services -- /bin/sh

# Test database connection
nc -zv postgres-service 5432
```

**Verify secrets:**
```bash
kubectl get secret auth-service-secrets -n verifywise-services -o yaml
```

### High Memory Usage

**Check resource usage:**
```bash
kubectl top pods -n verifywise-services -l app=auth-service
```

**Solutions:**
- Increase memory limits
- Check for memory leaks in application logs
- Review database connection pool settings

### Service Not Accessible

**Check service endpoints:**
```bash
kubectl get endpoints auth-service -n verifywise-services
```

**Check network policies:**
```bash
kubectl get networkpolicies -n verifywise-services
```

### View Recent Events

```bash
kubectl get events -n verifywise-services --sort-by='.lastTimestamp' | grep auth-service
```

## Scaling

### Manual Scaling

```bash
# Scale to 5 replicas
kubectl scale deployment/auth-service --replicas=5 -n verifywise-services

# Verify scaling
kubectl get pods -n verifywise-services -l app=auth-service
```

### Automatic Scaling

The HPA automatically scales based on metrics:

```bash
# Check HPA status
kubectl get hpa auth-service-hpa -n verifywise-services

# Describe HPA
kubectl describe hpa auth-service-hpa -n verifywise-services
```

### Load Testing

Test autoscaling with load:

```bash
# Install hey (HTTP load generator)
# https://github.com/rakyll/hey

# Generate load
hey -z 60s -c 50 http://localhost:3001/health

# Watch HPA scale up
kubectl get hpa auth-service-hpa -n verifywise-services --watch
```

## Rollback

### Rollback to Previous Version

```bash
# View rollout history
kubectl rollout history deployment/auth-service -n verifywise-services

# Rollback to previous version
kubectl rollout undo deployment/auth-service -n verifywise-services

# Rollback to specific revision
kubectl rollout undo deployment/auth-service --to-revision=2 -n verifywise-services
```

### Zero-Downtime Updates

The deployment uses rolling updates by default:

```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0
```

This ensures:
- New pods are created before old ones are terminated
- Service remains available during updates
- Automatic rollback on failure

## Production Checklist

Before deploying to production:

- [ ] Update all secrets with production values
- [ ] Configure proper resource limits
- [ ] Set up monitoring and alerting
- [ ] Configure backup for database
- [ ] Set up log aggregation
- [ ] Configure network policies
- [ ] Enable TLS/SSL
- [ ] Set up disaster recovery
- [ ] Document rollback procedures
- [ ] Perform load testing
- [ ] Security audit completed

## Additional Resources

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Docker Documentation](https://docs.docker.com/)
- [Auth Service README](./README.md)
- [Infrastructure Setup Guide](../../kubernetes/microservices/README.md)
- [Troubleshooting Guide](../../kubernetes/microservices/TROUBLESHOOTING.md)

## Support

For issues or questions:
1. Check the [Troubleshooting](#troubleshooting) section
2. Review application logs
3. Check Kubernetes events
4. Contact the DevOps team
