# Reporting Service Deployment Guide

This guide provides step-by-step instructions for deploying the Reporting Service to Kubernetes.

## Prerequisites

Before deploying the Reporting Service, ensure you have:

1. **Kubernetes Cluster**: A running Kubernetes cluster (local or cloud)
2. **kubectl**: Configured to connect to your cluster
3. **Docker**: For building container images
4. **Container Registry Access**: Push access to your container registry
5. **Dependencies**: Required infrastructure services running:
   - PostgreSQL database
   - RabbitMQ message broker
   - Consul service registry
   - Other microservices (Auth, Project, Risk, Model, Policy, Evaluation, Notification)

## Quick Start

### 1. Build and Push Docker Image

```bash
# Build and push to registry
./scripts/build-and-push.sh [version]

# Example with specific version
./scripts/build-and-push.sh v1.0.0

# Build latest version
./scripts/build-and-push.sh
```

### 2. Deploy to Kubernetes

```bash
# Deploy to development environment
./scripts/deploy-k8s.sh

# Deploy with specific kubectl context
./scripts/deploy-k8s.sh my-cluster-context
```

### 3. Test Deployment

```bash
# Run deployment tests
./scripts/test-deployment.sh
```

## Detailed Deployment Steps

### Step 1: Prepare Environment

1. **Set up namespace**:
   ```bash
   kubectl create namespace verifywise-dev
   ```

2. **Configure secrets** (update with your actual values):
   ```bash
   # Database credentials
   kubectl create secret generic reporting-service-secrets \
     --from-literal=db-user=reporting_user \
     --from-literal=db-password=your_secure_password \
     --from-literal=jwt-secret=your-jwt-secret-key \
     --from-literal=rabbitmq-url=amqp://user:pass@rabbitmq-service:5672 \
     -n verifywise-dev
   ```

3. **Update ConfigMap** (if needed):
   ```bash
   kubectl apply -f k8s/deployment.yaml -n verifywise-dev
   ```

### Step 2: Build Container Image

1. **Build locally**:
   ```bash
   docker build -t verifywise/reporting-service:latest .
   ```

2. **Test locally** (optional):
   ```bash
   docker run -p 3008:3008 --env-file .env verifywise/reporting-service:latest
   ```

3. **Push to registry**:
   ```bash
   docker push verifywise/reporting-service:latest
   ```

### Step 3: Deploy to Kubernetes

1. **Apply manifests**:
   ```bash
   kubectl apply -f k8s/deployment.yaml -n verifywise-dev
   ```

2. **Wait for rollout**:
   ```bash
   kubectl rollout status deployment/reporting-service -n verifywise-dev
   ```

3. **Verify deployment**:
   ```bash
   kubectl get pods -l app=reporting-service -n verifywise-dev
   kubectl get svc reporting-service -n verifywise-dev
   ```

### Step 4: Verify Service Health

1. **Check health endpoint**:
   ```bash
   kubectl port-forward svc/reporting-service 3008:3008 -n verifywise-dev
   curl http://localhost:3008/health
   ```

2. **Check logs**:
   ```bash
   kubectl logs -l app=reporting-service -n verifywise-dev
   ```

3. **Test API endpoints**:
   ```bash
   # Test dashboard endpoint (requires authentication)
   curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
        http://localhost:3008/api/dashboard/executive
   
   # Test reports endpoint
   curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
        http://localhost:3008/api/reports
   ```

## Configuration

### Environment Variables

The service requires the following environment variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment (development/production) | development |
| `PORT` | Service port | 3008 |
| `DB_HOST` | PostgreSQL host | postgres-service |
| `DB_PORT` | PostgreSQL port | 5432 |
| `DB_NAME` | Database name | reporting_db |
| `DB_USER` | Database user | reporting_user |
| `DB_PASSWORD` | Database password | (required) |
| `RABBITMQ_URL` | RabbitMQ connection URL | (required) |
| `CONSUL_HOST` | Consul host | consul-service |
| `CONSUL_PORT` | Consul port | 8500 |
| `JWT_SECRET` | JWT signing secret | (required) |

### Service URLs

Configure URLs for other microservices:

| Service | Environment Variable | Default |
|---------|---------------------|---------|
| Auth Service | `AUTH_SERVICE_URL` | http://auth-service:3001 |
| Project Service | `PROJECT_SERVICE_URL` | http://project-service:3002 |
| Risk Service | `RISK_SERVICE_URL` | http://risk-service:3003 |
| Model Service | `MODEL_SERVICE_URL` | http://model-service:3004 |
| Policy Service | `POLICY_SERVICE_URL` | http://policy-service:3005 |
| Evaluation Service | `EVALUATION_SERVICE_URL` | http://evaluation-service:8000 |
| Notification Service | `NOTIFICATION_SERVICE_URL` | http://notification-service:3007 |

## Scaling and Performance

### Horizontal Pod Autoscaler

The deployment includes an HPA configuration:

- **Min Replicas**: 2
- **Max Replicas**: 10
- **CPU Target**: 70%
- **Memory Target**: 80%

### Resource Limits

Each pod has the following resource configuration:

- **Requests**: 250m CPU, 512Mi memory
- **Limits**: 500m CPU, 1Gi memory

### Performance Tuning

For production environments, consider:

1. **Database Connection Pooling**: Configure appropriate pool sizes
2. **Caching**: Enable Redis caching for dashboard data
3. **Report Generation**: Use background jobs for large reports
4. **Event Processing**: Tune RabbitMQ consumer settings

## Monitoring and Observability

### Health Checks

- **Liveness Probe**: `/health` endpoint
- **Readiness Probe**: `/health` endpoint

### Metrics

- **Prometheus Metrics**: Available at `/metrics`
- **Custom Metrics**: Service-specific metrics for reports, dashboards, etc.

### Logging

- **Structured Logging**: JSON format with correlation IDs
- **Log Levels**: Configurable via environment variables
- **Log Aggregation**: Compatible with ELK stack or similar

### Distributed Tracing

- **Jaeger Integration**: Automatic trace propagation
- **Correlation IDs**: Request tracking across services

## Troubleshooting

### Common Issues

1. **Pod Not Starting**:
   ```bash
   kubectl describe pod <pod-name> -n verifywise-dev
   kubectl logs <pod-name> -n verifywise-dev
   ```

2. **Database Connection Issues**:
   - Verify database credentials in secrets
   - Check database connectivity from pod
   - Ensure database migrations have run

3. **Service Discovery Issues**:
   - Verify Consul is running and accessible
   - Check service registration logs
   - Validate service URLs in configuration

4. **Event Bus Connection Issues**:
   - Verify RabbitMQ is running
   - Check RabbitMQ credentials and URL
   - Monitor event subscription logs

### Debug Commands

```bash
# Get pod details
kubectl get pods -l app=reporting-service -n verifywise-dev -o wide

# Check pod logs
kubectl logs -l app=reporting-service -n verifywise-dev --tail=100

# Execute commands in pod
kubectl exec -it <pod-name> -n verifywise-dev -- /bin/sh

# Check service endpoints
kubectl get endpoints reporting-service -n verifywise-dev

# Test connectivity from another pod
kubectl run debug-pod --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- sh
```

### Performance Issues

1. **High Memory Usage**:
   - Check for memory leaks in report generation
   - Monitor PDF/DOCX generation processes
   - Adjust resource limits if needed

2. **Slow Response Times**:
   - Check database query performance
   - Monitor service-to-service call latencies
   - Enable caching for frequently accessed data

3. **Event Processing Delays**:
   - Monitor RabbitMQ queue lengths
   - Check event handler performance
   - Scale up replicas if needed

## Security Considerations

1. **Secrets Management**: Use Kubernetes secrets for sensitive data
2. **Network Policies**: Implement network segmentation
3. **RBAC**: Configure appropriate service account permissions
4. **Image Security**: Scan container images for vulnerabilities
5. **TLS**: Enable TLS for service-to-service communication

## Rollback Procedures

If deployment issues occur:

1. **Rollback to previous version**:
   ```bash
   kubectl rollout undo deployment/reporting-service -n verifywise-dev
   ```

2. **Check rollback status**:
   ```bash
   kubectl rollout status deployment/reporting-service -n verifywise-dev
   ```

3. **Verify service health** after rollback

## Production Deployment

For production environments:

1. **Use production namespace**: `verifywise-prod`
2. **Configure production secrets** with secure values
3. **Set appropriate resource limits** based on load testing
4. **Enable monitoring and alerting**
5. **Configure backup and disaster recovery**
6. **Implement proper CI/CD pipelines**

## Support

For deployment issues:

1. Check the troubleshooting section above
2. Review service logs and metrics
3. Consult the main project documentation
4. Contact the development team

## Scripts Reference

| Script | Purpose | Usage |
|--------|---------|-------|
| `build-and-push.sh` | Build and push Docker image | `./scripts/build-and-push.sh [version]` |
| `deploy-k8s.sh` | Deploy to Kubernetes | `./scripts/deploy-k8s.sh [context]` |
| `test-deployment.sh` | Test deployment | `./scripts/test-deployment.sh` |

All scripts are available in both Unix (`.sh`) and Windows (`.bat`) formats.