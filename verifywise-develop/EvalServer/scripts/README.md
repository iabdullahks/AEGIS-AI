# Evaluation Service - Scripts

This directory contains scripts for building, deploying, and testing the Evaluation Service.

## Available Scripts

### Build Scripts

#### `build-and-push.sh` (Linux/Mac)
Builds the Docker image and optionally pushes it to a container registry.

**Usage:**
```bash
./build-and-push.sh [version]
```

**Options:**
- `version`: Optional version tag (default: `latest`)

**Environment Variables:**
- `DOCKER_REGISTRY`: Docker registry URL (default: `localhost:5000`)

**Examples:**
```bash
# Build with default version
./build-and-push.sh

# Build with specific version
./build-and-push.sh v1.0.0

# Build and push to remote registry
export DOCKER_REGISTRY=myregistry.azurecr.io
./build-and-push.sh v1.0.0
```

#### `build-and-push.bat` (Windows)
Windows version of the build script.

**Usage:**
```cmd
build-and-push.bat [version]
```

### Deployment Scripts

#### `deploy-k8s.sh` (Linux/Mac)
Deploys the Evaluation Service to Kubernetes.

**Usage:**
```bash
./deploy-k8s.sh
```

**What it does:**
1. Validates kubectl installation and cluster connectivity
2. Creates namespace if it doesn't exist
3. Applies Kubernetes manifests
4. Waits for deployment to be ready
5. Displays deployment status

**Prerequisites:**
- kubectl installed and configured
- Kubernetes cluster running
- Docker image built and available

#### `deploy-k8s.bat` (Windows)
Windows version of the deployment script.

**Usage:**
```cmd
deploy-k8s.bat
```

### Testing Scripts

#### `test-deployment.sh` (Linux/Mac)
Tests the deployed Evaluation Service.

**Usage:**
```bash
./test-deployment.sh
```

**What it tests:**
- Pod status and availability
- Health endpoint (`/health`)
- Readiness endpoint (`/ready`)
- Metrics endpoint (`/metrics`)
- Root endpoint (`/`)
- HPA status
- Recent logs

**Prerequisites:**
- Service deployed to Kubernetes
- kubectl configured

#### `test-deployment.bat` (Windows)
Windows version of the testing script.

**Usage:**
```cmd
test-deployment.bat
```

### Validation Scripts

#### `validate-microservice.sh` (Linux/Mac)
Validates the microservice refactoring (from Task 26).

**Usage:**
```bash
./validate-microservice.sh
```

**What it validates:**
- Service registry integration
- Configuration service integration
- Health check endpoints
- Distributed tracing
- Structured logging
- Metrics collection

#### `validate-microservice.bat` (Windows)
Windows version of the validation script.

**Usage:**
```cmd
validate-microservice.bat
```

### Event Testing Scripts

#### `test-event-publishing.py`
Tests event publishing functionality (from Task 27).

**Usage:**
```bash
python test-event-publishing.py
```

**What it tests:**
- Connection to RabbitMQ
- Event publishing
- Event schema validation

**Prerequisites:**
- Python 3.12+
- RabbitMQ running
- Environment variables configured

#### `test-event-subscriptions.py`
Tests event subscription functionality (from Task 28).

**Usage:**
```bash
python test-event-subscriptions.py
```

**What it tests:**
- Connection to RabbitMQ
- Event subscription
- Event handling
- Automatic evaluation triggering

**Prerequisites:**
- Python 3.12+
- RabbitMQ running
- Environment variables configured

## Quick Start

Deploy the Evaluation Service in 3 steps:

```bash
# 1. Build Docker image
./build-and-push.sh

# 2. Deploy to Kubernetes
./deploy-k8s.sh

# 3. Validate deployment
./test-deployment.sh
```

## Script Permissions

On Linux/Mac, ensure scripts are executable:

```bash
chmod +x *.sh
```

## Environment Variables

### Build Scripts

| Variable | Description | Default |
|----------|-------------|---------|
| `DOCKER_REGISTRY` | Docker registry URL | `localhost:5000` |

### Deployment Scripts

No environment variables required. Uses kubectl context.

### Testing Scripts

No environment variables required. Uses kubectl context.

### Event Testing Scripts

| Variable | Description | Default |
|----------|-------------|---------|
| `RABBITMQ_URL` | RabbitMQ connection URL | `amqp://localhost:5672` |
| `RABBITMQ_EXCHANGE` | RabbitMQ exchange name | `verifywise.events` |
| `RABBITMQ_QUEUE` | RabbitMQ queue name | `evaluation-service-queue` |

## Troubleshooting

### Build Issues

**Problem:** Docker build fails
```bash
# Check Docker is running
docker info

# Check Dockerfile syntax
docker build --no-cache -f ../Dockerfile ../..
```

**Problem:** Cannot push to registry
```bash
# Login to registry
docker login $DOCKER_REGISTRY

# Check registry is accessible
curl -v $DOCKER_REGISTRY/v2/
```

### Deployment Issues

**Problem:** kubectl not found
```bash
# Install kubectl
# See: https://kubernetes.io/docs/tasks/tools/

# Verify installation
kubectl version --client
```

**Problem:** Cannot connect to cluster
```bash
# Check cluster info
kubectl cluster-info

# Check current context
kubectl config current-context

# List available contexts
kubectl config get-contexts
```

**Problem:** Deployment fails
```bash
# Check pod status
kubectl get pods -n verifywise-services -l app=evaluation-service

# View pod logs
kubectl logs -f deployment/evaluation-service -n verifywise-services

# Describe pod
kubectl describe pod <pod-name> -n verifywise-services
```

### Testing Issues

**Problem:** Health check fails
```bash
# Check if pods are running
kubectl get pods -n verifywise-services -l app=evaluation-service

# Check pod logs
kubectl logs <pod-name> -n verifywise-services

# Test health endpoint manually
kubectl exec <pod-name> -n verifywise-services -- curl http://localhost:8000/health
```

**Problem:** Service not accessible
```bash
# Check service exists
kubectl get svc evaluation-service -n verifywise-services

# Port forward to service
kubectl port-forward svc/evaluation-service 8000:8000 -n verifywise-services

# Test locally
curl http://localhost:8000/health
```

## Additional Resources

- **Deployment Guide:** `../DEPLOYMENT_GUIDE.md`
- **Quick Reference:** `../KUBERNETES_QUICK_REFERENCE.md`
- **Implementation Summary:** `../TASK_29_IMPLEMENTATION_SUMMARY.md`
- **Microservice Refactoring:** `../MICROSERVICE_REFACTORING.md`
- **Event Publishing:** `../EVENT_PUBLISHING_QUICK_REFERENCE.md`
- **Event Subscriptions:** `../EVENT_SUBSCRIPTIONS_QUICK_REFERENCE.md`

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review the deployment guide
3. Check pod logs: `kubectl logs -f deployment/evaluation-service -n verifywise-services`
4. Check pod events: `kubectl describe pod <pod-name> -n verifywise-services`
