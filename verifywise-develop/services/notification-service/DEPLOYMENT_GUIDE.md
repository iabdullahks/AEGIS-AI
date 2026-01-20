# Notification Service Deployment Guide

This guide provides step-by-step instructions for deploying the Notification Service to Kubernetes.

## Prerequisites

Before deploying the Notification Service, ensure you have:

1. **Kubernetes Cluster**: A running Kubernetes cluster (Minikube, Kind, or cloud provider)
2. **kubectl**: Kubernetes CLI tool installed and configured
3. **Docker**: Docker installed for building images
4. **Container Registry**: Access to a container registry (Docker Hub, local registry, or cloud registry)
5. **Infrastructure Services**: The following services should be deployed:
   - PostgreSQL (for notification database)
   - Redis (for BullMQ job queue)
   - RabbitMQ (for event bus)
   - Consul (for service registry)
   - Config Service (optional, for centralized configuration)

## Deployment Steps

### Step 1: Build Docker Image

Build the Docker image for the Notification Service:

```bash
# Linux/Mac
./scripts/build-and-push.sh [version]

# Windows
scripts\build-and-push.bat [version]
```

**Options:**
- `version`: Image version tag (default: `latest`)
- Set `DOCKER_REGISTRY` environment variable to specify registry (default: `localhost:5000`)

**Example:**
```bash
# Build and push to local registry
export DOCKER_REGISTRY=localhost:5000
./scripts/build-and-push.sh v1.0.0

# Build and push to Docker Hub
export DOCKER_REGISTRY=myusername
./scripts/build-and-push.sh v1.0.0
```

### Step 2: Configure Secrets

Before deploying, update the secrets in `k8s/deployment.yaml`:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: notification-service-secrets
  namespace: verifywise-services
type: Opaque
stringData:
  DB_PASSWORD: "your-secure-password"
  SMTP_USER: "your-email@example.com"
  SMTP_PASSWORD: "your-email-password"
  SLACK_BOT_TOKEN: "xoxb-your-slack-token"
  RESEND_API_KEY: "re_your-resend-key"
  # ... other secrets
```

**Important:** Never commit real secrets to version control. Use Kubernetes secrets management or external secret managers (e.g., HashiCorp Vault, AWS Secrets Manager).

### Step 3: Deploy to Kubernetes

Deploy the service to your Kubernetes cluster:

```bash
# Linux/Mac
./scripts/deploy-k8s.sh [environment]

# Windows
scripts\deploy-k8s.bat [environment]
```

**Options:**
- `environment`: Deployment environment (default: `development`)

**What this does:**
1. Creates the `verifywise-services` namespace if it doesn't exist
2. Applies ConfigMap with service configuration
3. Applies Secret with sensitive credentials
4. Creates Deployment with 2 replicas
5. Creates Service for internal communication
6. Creates HorizontalPodAutoscaler for auto-scaling

### Step 4: Verify Deployment

Test the deployed service:

```bash
# Linux/Mac
./scripts/test-deployment.sh

# Windows
scripts\test-deployment.bat
```

**This script tests:**
- Pod readiness
- Health endpoint (`/health`)
- Ready endpoint (`/ready`)
- Metrics endpoint (`/metrics`)
- HPA configuration
- Service registry registration

### Step 5: Monitor Deployment

Monitor the service after deployment:

```bash
# View deployment status
kubectl get deployment notification-service -n verifywise-services

# View pods
kubectl get pods -n verifywise-services -l app=notification-service

# View logs
kubectl logs -n verifywise-services -l app=notification-service -f

# View service
kubectl get service notification-service -n verifywise-services

# View HPA status
kubectl get hpa notification-service-hpa -n verifywise-services
```

## Configuration

### Environment Variables

The service is configured through ConfigMap and Secret:

**ConfigMap (non-sensitive):**
- `NODE_ENV`: Environment (production, development)
- `PORT`: Service port (3003)
- `SERVICE_NAME`: Service identifier
- `LOG_LEVEL`: Logging level (info, debug, error)
- `ENABLE_METRICS`: Enable Prometheus metrics

**Secret (sensitive):**
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`: Database credentials
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`: Email configuration
- `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET`: Slack integration
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`: AWS SES credentials
- `RESEND_API_KEY`: Resend email service API key

### Resource Limits

Default resource configuration:

```yaml
resources:
  requests:
    memory: "256Mi"
    cpu: "250m"
  limits:
    memory: "512Mi"
    cpu: "500m"
```

Adjust based on your workload requirements.

### Auto-scaling

The HorizontalPodAutoscaler is configured with:

- **Min replicas**: 2
- **Max replicas**: 10
- **CPU target**: 70% utilization
- **Memory target**: 80% utilization

Scale behavior:
- **Scale up**: Fast (100% increase or 2 pods per 30s)
- **Scale down**: Gradual (50% decrease per 60s with 5min stabilization)

## Database Setup

The Notification Service requires a PostgreSQL database. Set it up before deployment:

```bash
# Create database
kubectl exec -it postgres-0 -n verifywise-services -- psql -U postgres -c "CREATE DATABASE notification_db;"

# Run migrations (from within a pod)
kubectl exec -it notification-service-xxx -n verifywise-services -- npm run migrate
```

Or use the database setup script:

```bash
# Linux/Mac
./scripts/setup-database.sh

# Windows
scripts\setup-database.bat
```

## Service Registry Integration

The Notification Service automatically registers with Consul on startup:

- **Service ID**: Pod name (e.g., `notification-service-abc123`)
- **Service Name**: `notification-service`
- **Health Check**: HTTP check on `/health` endpoint
- **Tags**: `version:v1`, `environment:production`

Verify registration:

```bash
# Port forward to Consul UI
kubectl port-forward -n verifywise-services service/consul-service 8500:8500

# Open browser to http://localhost:8500
```

## Event Bus Integration

The service subscribes to events from RabbitMQ:

- **Exchange**: `verifywise.events`
- **Queue**: `notification-service-queue`
- **Subscribed events**:
  - `user.registered`
  - `project.created`
  - `task.assigned`
  - `risk.escalated`
  - `assessment.completed`
  - `policy.published`
  - `evaluation.completed`

Verify event subscriptions:

```bash
# Port forward to RabbitMQ management UI
kubectl port-forward -n verifywise-services service/rabbitmq-service 15672:15672

# Open browser to http://localhost:15672 (guest/guest)
```

## Troubleshooting

### Pods Not Starting

Check pod status and logs:

```bash
kubectl get pods -n verifywise-services -l app=notification-service
kubectl describe pod notification-service-xxx -n verifywise-services
kubectl logs notification-service-xxx -n verifywise-services
```

Common issues:
- **ImagePullBackOff**: Image not found in registry
- **CrashLoopBackOff**: Application error on startup
- **Pending**: Insufficient cluster resources

### Database Connection Issues

Verify database connectivity:

```bash
# Check if PostgreSQL is running
kubectl get pods -n verifywise-services -l app=postgres

# Test connection from notification service pod
kubectl exec -it notification-service-xxx -n verifywise-services -- \
  psql -h postgres-service -U postgres -d notification_db -c "SELECT 1;"
```

### Service Registry Issues

Check Consul registration:

```bash
# View service logs for registration messages
kubectl logs -n verifywise-services -l app=notification-service | grep -i consul

# Check Consul service catalog
kubectl exec -it consul-0 -n verifywise-services -- consul catalog services
```

### Event Bus Issues

Check RabbitMQ connectivity:

```bash
# View service logs for RabbitMQ messages
kubectl logs -n verifywise-services -l app=notification-service | grep -i rabbitmq

# Check RabbitMQ queues
kubectl exec -it rabbitmq-0 -n verifywise-services -- rabbitmqctl list_queues
```

## Scaling

### Manual Scaling

Scale the deployment manually:

```bash
# Scale to 5 replicas
kubectl scale deployment notification-service -n verifywise-services --replicas=5

# Verify scaling
kubectl get pods -n verifywise-services -l app=notification-service
```

### Auto-scaling

The HPA automatically scales based on CPU and memory:

```bash
# View HPA status
kubectl get hpa notification-service-hpa -n verifywise-services

# Describe HPA for details
kubectl describe hpa notification-service-hpa -n verifywise-services
```

## Updating the Service

### Rolling Update

Update the service with zero downtime:

```bash
# Build new image version
./scripts/build-and-push.sh v1.1.0

# Update deployment image
kubectl set image deployment/notification-service \
  notification-service=localhost:5000/notification-service:v1.1.0 \
  -n verifywise-services

# Monitor rollout
kubectl rollout status deployment/notification-service -n verifywise-services
```

### Rollback

Rollback to previous version if needed:

```bash
# Rollback to previous version
kubectl rollout undo deployment/notification-service -n verifywise-services

# Rollback to specific revision
kubectl rollout undo deployment/notification-service -n verifywise-services --to-revision=2

# View rollout history
kubectl rollout history deployment/notification-service -n verifywise-services
```

## Monitoring

### Prometheus Metrics

The service exposes Prometheus metrics on port 9090:

```bash
# Port forward to metrics endpoint
kubectl port-forward -n verifywise-services service/notification-service 9090:9090

# View metrics
curl http://localhost:9090/metrics
```

### Grafana Dashboards

Import the notification service dashboard in Grafana:

1. Port forward to Grafana: `kubectl port-forward -n verifywise-services service/grafana 3000:3000`
2. Open http://localhost:3000
3. Import dashboard from `monitoring/grafana-dashboard.json`

### Logs

View structured logs:

```bash
# Tail logs
kubectl logs -n verifywise-services -l app=notification-service -f

# View logs from all pods
kubectl logs -n verifywise-services -l app=notification-service --all-containers=true

# View logs from specific pod
kubectl logs -n verifywise-services notification-service-xxx
```

## Cleanup

Remove the deployment:

```bash
# Delete all resources
kubectl delete -f k8s/deployment.yaml

# Or delete specific resources
kubectl delete deployment notification-service -n verifywise-services
kubectl delete service notification-service -n verifywise-services
kubectl delete hpa notification-service-hpa -n verifywise-services
kubectl delete configmap notification-service-config -n verifywise-services
kubectl delete secret notification-service-secrets -n verifywise-services
```

## Next Steps

After successful deployment:

1. **Update API Gateway**: Configure routing for notification service endpoints
2. **Test Notifications**: Send test emails, Slack messages, and webhooks
3. **Configure Automation Rules**: Set up automation rules for event-driven notifications
4. **Monitor Performance**: Set up alerts and dashboards
5. **Load Testing**: Test the service under load to validate auto-scaling

## Support

For issues or questions:
- Check the [Troubleshooting](#troubleshooting) section
- Review service logs
- Consult the main [README.md](README.md)
- Check the [Infrastructure Integration Guide](INFRASTRUCTURE_INTEGRATION.md)
