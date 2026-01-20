# VerifyWise Microservices Deployment Guide

## Table of Contents
- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Infrastructure Deployment](#infrastructure-deployment)
- [Service Deployment](#service-deployment)
- [Configuration Management](#configuration-management)
- [Database Setup](#database-setup)
- [Monitoring Setup](#monitoring-setup)
- [Security Configuration](#security-configuration)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

## Overview

This guide provides comprehensive instructions for deploying the VerifyWise microservices architecture across different environments (development, staging, production).

### Deployment Architecture
```
┌─────────────────────────────────────┐
│            Load Balancer            │
├─────────────────────────────────────┤
│              Ingress                │
├─────────────────────────────────────┤
│            API Gateway              │
├─────────────────────────────────────┤
│           Microservices             │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │Auth │ │Proj │ │Risk │ │Model│   │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
├─────────────────────────────────────┤
│          Infrastructure             │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │Consul│ │RMQ │ │Prom │ │Jaeger│  │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
├─────────────────────────────────────┤
│            Databases                │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │PG-1 │ │PG-2 │ │PG-3 │ │PG-4 │   │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
└─────────────────────────────────────┘
```

## Prerequisites

### Required Tools
```bash
# Kubernetes CLI
kubectl version --client

# Helm package manager
helm version

# Docker
docker --version

# Git
git --version

# Node.js (for local development)
node --version
npm --version

# Python (for Evaluation Service)
python --version
pip --version
```

### Kubernetes Cluster Requirements
- **Kubernetes Version**: 1.24+
- **Nodes**: Minimum 3 nodes (production)
- **CPU**: 8 cores total minimum
- **Memory**: 16GB total minimum
- **Storage**: 100GB persistent storage
- **Network**: CNI plugin (Calico, Flannel, or Weave)

### Cloud Provider Setup

#### AWS EKS
```bash
# Install eksctl
curl --silent --location "https://github.com/weaveworks/eksctl/releases/latest/download/eksctl_$(uname -s)_amd64.tar.gz" | tar xz -C /tmp
sudo mv /tmp/eksctl /usr/local/bin

# Create EKS cluster
eksctl create cluster \
  --name verifywise-cluster \
  --version 1.24 \
  --region us-west-2 \
  --nodegroup-name standard-workers \
  --node-type t3.medium \
  --nodes 3 \
  --nodes-min 1 \
  --nodes-max 4 \
  --managed
```

#### Google GKE
```bash
# Install gcloud CLI
curl https://sdk.cloud.google.com | bash
exec -l $SHELL

# Create GKE cluster
gcloud container clusters create verifywise-cluster \
  --zone us-central1-a \
  --num-nodes 3 \
  --machine-type n1-standard-2 \
  --enable-autoscaling \
  --min-nodes 1 \
  --max-nodes 5
```

#### Azure AKS
```bash
# Install Azure CLI
curl -sL https://aka.ms/InstallAzureCLIDeb | sudo bash

# Create AKS cluster
az aks create \
  --resource-group verifywise-rg \
  --name verifywise-cluster \
  --node-count 3 \
  --node-vm-size Standard_D2s_v3 \
  --enable-addons monitoring \
  --generate-ssh-keys
```

## Environment Setup

### Development Environment (Local)

#### Option 1: Kind (Kubernetes in Docker)
```bash
# Install Kind
go install sigs.k8s.io/kind@v0.17.0

# Create cluster
cat <<EOF | kind create cluster --config=-
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
name: verifywise-dev
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - |
    kind: InitConfiguration
    nodeRegistration:
      kubeletExtraArgs:
        node-labels: "ingress-ready=true"
  extraPortMappings:
  - containerPort: 80
    hostPort: 8080
    protocol: TCP
  - containerPort: 443
    hostPort: 8443
    protocol: TCP
- role: worker
- role: worker
EOF
```

#### Option 2: Minikube
```bash
# Install Minikube
curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube

# Start Minikube
minikube start --cpus=4 --memory=8192 --disk-size=50g
minikube addons enable ingress
```

### Environment Configuration

#### Create Namespaces
```bash
kubectl create namespace verifywise-dev
kubectl create namespace verifywise-staging
kubectl create namespace verifywise-prod
kubectl create namespace verifywise-monitoring
kubectl create namespace verifywise-infrastructure
```

#### Set Default Namespace
```bash
kubectl config set-context --current --namespace=verifywise-dev
```

## Infrastructure Deployment

### 1. Deploy Service Registry (Consul)

```bash
# Add Consul Helm repository
helm repo add hashicorp https://helm.releases.hashicorp.com
helm repo update

# Deploy Consul
helm install consul hashicorp/consul \
  --namespace verifywise-infrastructure \
  --set global.name=consul \
  --set server.replicas=3 \
  --set ui.enabled=true \
  --set connectInject.enabled=true
```

### 2. Deploy Event Bus (RabbitMQ)

```bash
# Add Bitnami Helm repository
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update

# Deploy RabbitMQ
helm install rabbitmq bitnami/rabbitmq \
  --namespace verifywise-infrastructure \
  --set auth.username=admin \
  --set auth.password=secure-password \
  --set persistence.enabled=true \
  --set persistence.size=10Gi
```

### 3. Deploy Configuration Service

```bash
# Deploy Spring Cloud Config Server
kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: config-service
  namespace: verifywise-infrastructure
spec:
  replicas: 2
  selector:
    matchLabels:
      app: config-service
  template:
    metadata:
      labels:
        app: config-service
    spec:
      containers:
      - name: config-service
        image: springcloud/configserver:latest
        ports:
        - containerPort: 8888
        env:
        - name: SPRING_CLOUD_CONFIG_SERVER_GIT_URI
          value: "https://github.com/verifywise/config-repo"
---
apiVersion: v1
kind: Service
metadata:
  name: config-service
  namespace: verifywise-infrastructure
spec:
  selector:
    app: config-service
  ports:
  - port: 8888
    targetPort: 8888
EOF
```

### 4. Deploy API Gateway (Kong)

```bash
# Add Kong Helm repository
helm repo add kong https://charts.konghq.com
helm repo update

# Deploy Kong
helm install kong kong/kong \
  --namespace verifywise-infrastructure \
  --set ingressController.enabled=true \
  --set admin.enabled=true \
  --set admin.http.enabled=true
```

## Service Deployment

### Database Setup

#### PostgreSQL for Services
```bash
# Deploy PostgreSQL instances for each service
for service in auth project risk model policy evaluation notification reporting; do
  helm install postgresql-${service} bitnami/postgresql \
    --namespace verifywise-${ENV} \
    --set auth.postgresPassword=secure-password \
    --set auth.database=${service}_db \
    --set persistence.enabled=true \
    --set persistence.size=20Gi
done
```

### Service Deployment Scripts

#### 1. Auth Service
```bash
# Build and push Docker image
docker build -t verifywise/auth-service:latest ./services/auth-service
docker push verifywise/auth-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/auth-service/k8s/deployment.yaml
```

#### 2. Project Service
```bash
# Build and push Docker image
docker build -t verifywise/project-service:latest ./services/project-service
docker push verifywise/project-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/project-service/k8s/deployment.yaml
```

#### 3. Risk Service
```bash
# Build and push Docker image
docker build -t verifywise/risk-service:latest ./services/risk-service
docker push verifywise/risk-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/risk-service/k8s/deployment.yaml
```

#### 4. Model Service
```bash
# Build and push Docker image
docker build -t verifywise/model-service:latest ./services/model-service
docker push verifywise/model-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/model-service/k8s/deployment.yaml
```

#### 5. Policy Service
```bash
# Build and push Docker image
docker build -t verifywise/policy-service:latest ./services/policy-service
docker push verifywise/policy-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/policy-service/k8s/deployment.yaml
```

#### 6. Evaluation Service
```bash
# Build and push Docker image
docker build -t verifywise/evaluation-service:latest ./EvalServer
docker push verifywise/evaluation-service:latest

# Deploy to Kubernetes
kubectl apply -f ./EvalServer/k8s/deployment.yaml
```

#### 7. Notification Service
```bash
# Build and push Docker image
docker build -t verifywise/notification-service:latest ./services/notification-service
docker push verifywise/notification-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/notification-service/k8s/deployment.yaml
```

#### 8. Reporting Service
```bash
# Build and push Docker image
docker build -t verifywise/reporting-service:latest ./services/reporting-service
docker push verifywise/reporting-service:latest

# Deploy to Kubernetes
kubectl apply -f ./services/reporting-service/k8s/deployment.yaml
```

### Automated Deployment Script

```bash
#!/bin/bash
# deploy-all-services.sh

set -e

ENVIRONMENT=${1:-dev}
NAMESPACE="verifywise-${ENVIRONMENT}"

echo "Deploying VerifyWise microservices to ${ENVIRONMENT} environment..."

# Deploy infrastructure services
echo "Deploying infrastructure services..."
./scripts/deploy-infrastructure.sh ${ENVIRONMENT}

# Wait for infrastructure to be ready
echo "Waiting for infrastructure services to be ready..."
kubectl wait --for=condition=ready pod -l app=consul --timeout=300s -n verifywise-infrastructure
kubectl wait --for=condition=ready pod -l app.kubernetes.io/name=rabbitmq --timeout=300s -n verifywise-infrastructure

# Deploy databases
echo "Deploying databases..."
./scripts/deploy-databases.sh ${ENVIRONMENT}

# Deploy microservices
services=("auth" "project" "risk" "model" "policy" "evaluation" "notification" "reporting")

for service in "${services[@]}"; do
  echo "Deploying ${service} service..."
  
  # Build and push image
  docker build -t verifywise/${service}-service:${ENVIRONMENT} ./services/${service}-service
  docker push verifywise/${service}-service:${ENVIRONMENT}
  
  # Deploy to Kubernetes
  envsubst < ./services/${service}-service/k8s/deployment.yaml | kubectl apply -f -
  
  # Wait for deployment to be ready
  kubectl wait --for=condition=available deployment/${service}-service --timeout=300s -n ${NAMESPACE}
done

echo "All services deployed successfully!"

# Run health checks
echo "Running health checks..."
./scripts/health-check.sh ${ENVIRONMENT}
```

## Configuration Management

### Environment-Specific Configurations

#### Development Configuration
```yaml
# config/dev/application.yml
server:
  port: 3000

database:
  host: postgresql-dev
  port: 5432
  ssl: false

rabbitmq:
  host: rabbitmq-dev
  port: 5672

consul:
  host: consul-dev
  port: 8500

logging:
  level: debug

features:
  auth_service_enabled: true
  feature_flags_enabled: true
```

#### Staging Configuration
```yaml
# config/staging/application.yml
server:
  port: 3000

database:
  host: postgresql-staging
  port: 5432
  ssl: true

rabbitmq:
  host: rabbitmq-staging
  port: 5672

consul:
  host: consul-staging
  port: 8500

logging:
  level: info

features:
  auth_service_enabled: true
  feature_flags_enabled: true
```

#### Production Configuration
```yaml
# config/prod/application.yml
server:
  port: 3000

database:
  host: postgresql-prod
  port: 5432
  ssl: true
  pool_size: 20

rabbitmq:
  host: rabbitmq-prod
  port: 5672
  cluster: true

consul:
  host: consul-prod
  port: 8500

logging:
  level: warn

features:
  auth_service_enabled: true
  feature_flags_enabled: false
```

### Secrets Management

#### Create Kubernetes Secrets
```bash
# Database secrets
kubectl create secret generic database-secrets \
  --from-literal=postgres-password=secure-password \
  --from-literal=postgres-user=verifywise \
  --namespace verifywise-${ENV}

# JWT secrets
kubectl create secret generic jwt-secrets \
  --from-literal=jwt-secret=your-jwt-secret-key \
  --from-literal=jwt-refresh-secret=your-refresh-secret-key \
  --namespace verifywise-${ENV}

# OAuth secrets
kubectl create secret generic oauth-secrets \
  --from-literal=google-client-id=your-google-client-id \
  --from-literal=google-client-secret=your-google-client-secret \
  --from-literal=microsoft-client-id=your-microsoft-client-id \
  --from-literal=microsoft-client-secret=your-microsoft-client-secret \
  --namespace verifywise-${ENV}

# Email provider secrets
kubectl create secret generic email-secrets \
  --from-literal=smtp-password=your-smtp-password \
  --from-literal=ses-access-key=your-ses-access-key \
  --from-literal=ses-secret-key=your-ses-secret-key \
  --namespace verifywise-${ENV}
```

## Monitoring Setup

### Deploy Prometheus and Grafana

```bash
# Add Prometheus Helm repository
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

# Deploy Prometheus
helm install prometheus prometheus-community/kube-prometheus-stack \
  --namespace verifywise-monitoring \
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false \
  --set grafana.adminPassword=admin-password
```

### Deploy Jaeger for Distributed Tracing

```bash
# Add Jaeger Helm repository
helm repo add jaegertracing https://jaegertracing.github.io/helm-charts
helm repo update

# Deploy Jaeger
helm install jaeger jaegertracing/jaeger \
  --namespace verifywise-monitoring \
  --set provisionDataStore.cassandra=false \
  --set storage.type=memory
```

### Deploy Loki for Logging

```bash
# Add Grafana Helm repository
helm repo add grafana https://grafana.github.io/helm-charts
helm repo update

# Deploy Loki
helm install loki grafana/loki-stack \
  --namespace verifywise-monitoring \
  --set grafana.enabled=false \
  --set prometheus.enabled=false
```

## Security Configuration

### Network Policies

```yaml
# network-policy.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: microservices-network-policy
  namespace: verifywise-prod
spec:
  podSelector: {}
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: verifywise-infrastructure
    - namespaceSelector:
        matchLabels:
          name: verifywise-prod
  egress:
  - to:
    - namespaceSelector:
        matchLabels:
          name: verifywise-infrastructure
  - to:
    - namespaceSelector:
        matchLabels:
          name: verifywise-prod
  - to: []
    ports:
    - protocol: TCP
      port: 53
    - protocol: UDP
      port: 53
```

### RBAC Configuration

```yaml
# rbac.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: verifywise-service-account
  namespace: verifywise-prod
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: verifywise-prod
  name: verifywise-role
rules:
- apiGroups: [""]
  resources: ["pods", "services", "configmaps", "secrets"]
  verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: verifywise-role-binding
  namespace: verifywise-prod
subjects:
- kind: ServiceAccount
  name: verifywise-service-account
  namespace: verifywise-prod
roleRef:
  kind: Role
  name: verifywise-role
  apiGroup: rbac.authorization.k8s.io
```

## Production Deployment

### Pre-Production Checklist

- [ ] All services pass health checks
- [ ] Database migrations completed
- [ ] Secrets properly configured
- [ ] Monitoring and alerting configured
- [ ] Backup and disaster recovery tested
- [ ] Security scanning completed
- [ ] Load testing completed
- [ ] Documentation updated

### Blue-Green Deployment Strategy

```bash
#!/bin/bash
# blue-green-deploy.sh

ENVIRONMENT="prod"
CURRENT_COLOR=$(kubectl get service api-gateway -o jsonpath='{.spec.selector.color}' -n verifywise-${ENVIRONMENT})
NEW_COLOR="blue"

if [ "$CURRENT_COLOR" = "blue" ]; then
  NEW_COLOR="green"
fi

echo "Current deployment: $CURRENT_COLOR"
echo "New deployment: $NEW_COLOR"

# Deploy new version
for service in auth project risk model policy evaluation notification reporting; do
  echo "Deploying ${service} service (${NEW_COLOR})..."
  
  # Update deployment with new color label
  kubectl patch deployment ${service}-service \
    -p '{"spec":{"template":{"metadata":{"labels":{"color":"'${NEW_COLOR}'"}}}}}' \
    -n verifywise-${ENVIRONMENT}
  
  # Wait for rollout
  kubectl rollout status deployment/${service}-service -n verifywise-${ENVIRONMENT}
done

# Run smoke tests
echo "Running smoke tests..."
./scripts/smoke-tests.sh ${NEW_COLOR}

if [ $? -eq 0 ]; then
  echo "Smoke tests passed. Switching traffic to ${NEW_COLOR}..."
  
  # Switch traffic
  kubectl patch service api-gateway \
    -p '{"spec":{"selector":{"color":"'${NEW_COLOR}'"}}}' \
    -n verifywise-${ENVIRONMENT}
  
  echo "Traffic switched to ${NEW_COLOR}. Monitoring for 5 minutes..."
  sleep 300
  
  # Check metrics
  ./scripts/check-metrics.sh
  
  if [ $? -eq 0 ]; then
    echo "Deployment successful. Cleaning up ${CURRENT_COLOR} deployment..."
    # Clean up old deployment
    kubectl delete deployment -l color=${CURRENT_COLOR} -n verifywise-${ENVIRONMENT}
  else
    echo "Metrics check failed. Rolling back..."
    kubectl patch service api-gateway \
      -p '{"spec":{"selector":{"color":"'${CURRENT_COLOR}'"}}}' \
      -n verifywise-${ENVIRONMENT}
  fi
else
  echo "Smoke tests failed. Cleaning up ${NEW_COLOR} deployment..."
  kubectl delete deployment -l color=${NEW_COLOR} -n verifywise-${ENVIRONMENT}
  exit 1
fi
```

### Canary Deployment Strategy

```bash
#!/bin/bash
# canary-deploy.sh

ENVIRONMENT="prod"
CANARY_PERCENTAGE=${1:-10}

echo "Starting canary deployment with ${CANARY_PERCENTAGE}% traffic..."

# Deploy canary version
for service in auth project risk model policy evaluation notification reporting; do
  echo "Deploying ${service} service (canary)..."
  
  # Create canary deployment
  kubectl apply -f - <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${service}-service-canary
  namespace: verifywise-${ENVIRONMENT}
spec:
  replicas: 1
  selector:
    matchLabels:
      app: ${service}-service
      version: canary
  template:
    metadata:
      labels:
        app: ${service}-service
        version: canary
    spec:
      containers:
      - name: ${service}-service
        image: verifywise/${service}-service:canary
        ports:
        - containerPort: 3000
EOF
  
  # Wait for deployment
  kubectl rollout status deployment/${service}-service-canary -n verifywise-${ENVIRONMENT}
done

# Configure traffic splitting (using Istio or similar)
echo "Configuring traffic splitting..."
kubectl apply -f - <<EOF
apiVersion: networking.istio.io/v1alpha3
kind: VirtualService
metadata:
  name: api-gateway-vs
  namespace: verifywise-${ENVIRONMENT}
spec:
  http:
  - match:
    - headers:
        canary:
          exact: "true"
    route:
    - destination:
        host: api-gateway
        subset: canary
  - route:
    - destination:
        host: api-gateway
        subset: stable
      weight: $((100 - CANARY_PERCENTAGE))
    - destination:
        host: api-gateway
        subset: canary
      weight: ${CANARY_PERCENTAGE}
EOF

echo "Canary deployment configured. Monitoring metrics..."

# Monitor for 30 minutes
for i in {1..30}; do
  echo "Monitoring minute $i/30..."
  ./scripts/check-canary-metrics.sh
  
  if [ $? -ne 0 ]; then
    echo "Canary metrics failed. Rolling back..."
    kubectl delete deployment -l version=canary -n verifywise-${ENVIRONMENT}
    exit 1
  fi
  
  sleep 60
done

echo "Canary deployment successful. Promoting to stable..."

# Promote canary to stable
for service in auth project risk model policy evaluation notification reporting; do
  kubectl patch deployment ${service}-service \
    --type='merge' \
    -p='{"spec":{"template":{"spec":{"containers":[{"name":"'${service}'-service","image":"verifywise/'${service}'-service:canary"}]}}}}' \
    -n verifywise-${ENVIRONMENT}
  
  kubectl rollout status deployment/${service}-service -n verifywise-${ENVIRONMENT}
done

# Clean up canary deployments
kubectl delete deployment -l version=canary -n verifywise-${ENVIRONMENT}

echo "Canary deployment promoted successfully!"
```

## Troubleshooting

### Common Issues and Solutions

#### 1. Service Discovery Issues
```bash
# Check Consul health
kubectl exec -it consul-0 -n verifywise-infrastructure -- consul members

# Check service registration
kubectl exec -it consul-0 -n verifywise-infrastructure -- consul catalog services

# Debug DNS resolution
kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup consul.verifywise-infrastructure.svc.cluster.local
```

#### 2. Database Connection Issues
```bash
# Check PostgreSQL pods
kubectl get pods -l app.kubernetes.io/name=postgresql -n verifywise-dev

# Check database connectivity
kubectl exec -it postgresql-auth-0 -n verifywise-dev -- psql -U postgres -d auth_db -c "SELECT 1;"

# Check database logs
kubectl logs postgresql-auth-0 -n verifywise-dev
```

#### 3. Event Bus Issues
```bash
# Check RabbitMQ status
kubectl exec -it rabbitmq-0 -n verifywise-infrastructure -- rabbitmqctl status

# Check queues
kubectl exec -it rabbitmq-0 -n verifywise-infrastructure -- rabbitmqctl list_queues

# Check exchanges
kubectl exec -it rabbitmq-0 -n verifywise-infrastructure -- rabbitmqctl list_exchanges
```

#### 4. API Gateway Issues
```bash
# Check Kong status
kubectl get pods -l app=kong -n verifywise-infrastructure

# Check Kong configuration
kubectl exec -it kong-kong-xxx -n verifywise-infrastructure -- kong config

# Check routes
curl -X GET http://kong-admin:8001/routes
```

### Debugging Commands

```bash
# Check all pods status
kubectl get pods --all-namespaces

# Check service endpoints
kubectl get endpoints -n verifywise-dev

# Check ingress
kubectl get ingress -n verifywise-dev

# Check logs for a service
kubectl logs -f deployment/auth-service -n verifywise-dev

# Check events
kubectl get events --sort-by=.metadata.creationTimestamp -n verifywise-dev

# Port forward for debugging
kubectl port-forward service/auth-service 3001:3000 -n verifywise-dev

# Execute into a pod
kubectl exec -it deployment/auth-service -n verifywise-dev -- /bin/bash

# Check resource usage
kubectl top pods -n verifywise-dev
kubectl top nodes
```

### Health Check Script

```bash
#!/bin/bash
# health-check.sh

ENVIRONMENT=${1:-dev}
NAMESPACE="verifywise-${ENVIRONMENT}"

echo "Running health checks for ${ENVIRONMENT} environment..."

services=("auth" "project" "risk" "model" "policy" "evaluation" "notification" "reporting")
failed_services=()

for service in "${services[@]}"; do
  echo "Checking ${service} service..."
  
  # Check if deployment is ready
  if kubectl get deployment ${service}-service -n ${NAMESPACE} &> /dev/null; then
    ready=$(kubectl get deployment ${service}-service -n ${NAMESPACE} -o jsonpath='{.status.readyReplicas}')
    desired=$(kubectl get deployment ${service}-service -n ${NAMESPACE} -o jsonpath='{.spec.replicas}')
    
    if [ "$ready" = "$desired" ] && [ "$ready" != "0" ]; then
      echo "✓ ${service} service is healthy (${ready}/${desired} replicas ready)"
      
      # Check health endpoint
      pod=$(kubectl get pods -l app=${service}-service -n ${NAMESPACE} -o jsonpath='{.items[0].metadata.name}')
      if kubectl exec ${pod} -n ${NAMESPACE} -- curl -f http://localhost:3000/health &> /dev/null; then
        echo "✓ ${service} service health endpoint is responding"
      else
        echo "✗ ${service} service health endpoint is not responding"
        failed_services+=("${service}")
      fi
    else
      echo "✗ ${service} service is not ready (${ready}/${desired} replicas ready)"
      failed_services+=("${service}")
    fi
  else
    echo "✗ ${service} service deployment not found"
    failed_services+=("${service}")
  fi
  
  echo ""
done

# Check infrastructure services
echo "Checking infrastructure services..."

# Check Consul
if kubectl get pods -l app=consul -n verifywise-infrastructure | grep -q Running; then
  echo "✓ Consul is running"
else
  echo "✗ Consul is not running"
  failed_services+=("consul")
fi

# Check RabbitMQ
if kubectl get pods -l app.kubernetes.io/name=rabbitmq -n verifywise-infrastructure | grep -q Running; then
  echo "✓ RabbitMQ is running"
else
  echo "✗ RabbitMQ is not running"
  failed_services+=("rabbitmq")
fi

# Check API Gateway
if kubectl get pods -l app=kong -n verifywise-infrastructure | grep -q Running; then
  echo "✓ API Gateway (Kong) is running"
else
  echo "✗ API Gateway (Kong) is not running"
  failed_services+=("kong")
fi

echo ""
echo "Health check summary:"
if [ ${#failed_services[@]} -eq 0 ]; then
  echo "✓ All services are healthy!"
  exit 0
else
  echo "✗ Failed services: ${failed_services[*]}"
  exit 1
fi
```

### Log Aggregation

```bash
# View logs from all services
kubectl logs -l app=auth-service -n verifywise-dev --tail=100 -f

# View logs with specific label
kubectl logs -l tier=microservice -n verifywise-dev --tail=100 -f

# Export logs for analysis
kubectl logs deployment/auth-service -n verifywise-dev --since=1h > auth-service-logs.txt
```

## Backup and Disaster Recovery

### Database Backup

```bash
#!/bin/bash
# backup-databases.sh

ENVIRONMENT=${1:-prod}
BACKUP_DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/${ENVIRONMENT}/${BACKUP_DATE}"

mkdir -p ${BACKUP_DIR}

services=("auth" "project" "risk" "model" "policy" "evaluation" "notification" "reporting")

for service in "${services[@]}"; do
  echo "Backing up ${service} database..."
  
  kubectl exec postgresql-${service}-0 -n verifywise-${ENVIRONMENT} -- \
    pg_dump -U postgres ${service}_db > ${BACKUP_DIR}/${service}_db_backup.sql
  
  if [ $? -eq 0 ]; then
    echo "✓ ${service} database backup completed"
  else
    echo "✗ ${service} database backup failed"
  fi
done

# Compress backups
tar -czf ${BACKUP_DIR}.tar.gz ${BACKUP_DIR}
rm -rf ${BACKUP_DIR}

echo "All database backups completed and compressed to ${BACKUP_DIR}.tar.gz"
```

### Disaster Recovery Plan

1. **Backup Strategy**
   - Daily automated database backups
   - Configuration backups stored in Git
   - Container images stored in registry
   - Persistent volume snapshots

2. **Recovery Procedures**
   - Restore from latest backup
   - Redeploy infrastructure
   - Restore service configurations
   - Validate system functionality

3. **RTO/RPO Targets**
   - Recovery Time Objective (RTO): 4 hours
   - Recovery Point Objective (RPO): 1 hour

## Performance Optimization

### Resource Limits and Requests

```yaml
# Example resource configuration
resources:
  requests:
    memory: "256Mi"
    cpu: "250m"
  limits:
    memory: "512Mi"
    cpu: "500m"
```

### Horizontal Pod Autoscaling

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: auth-service-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: auth-service
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

## Maintenance

### Rolling Updates

```bash
# Update service image
kubectl set image deployment/auth-service auth-service=verifywise/auth-service:v2.0.0 -n verifywise-prod

# Check rollout status
kubectl rollout status deployment/auth-service -n verifywise-prod

# Rollback if needed
kubectl rollout undo deployment/auth-service -n verifywise-prod
```

### Scaling Services

```bash
# Scale up
kubectl scale deployment auth-service --replicas=5 -n verifywise-prod

# Scale down
kubectl scale deployment auth-service --replicas=2 -n verifywise-prod
```

This comprehensive deployment guide provides all the necessary information to deploy and maintain the VerifyWise microservices architecture across different environments.