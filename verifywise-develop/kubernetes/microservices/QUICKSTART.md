# Quick Start Guide

Get your VerifyWise microservices infrastructure up and running in minutes.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Docker** - [Install Docker](https://docs.docker.com/get-docker/)
- **kubectl** - [Install kubectl](https://kubernetes.io/docs/tasks/tools/)
- **Helm 3.x** - [Install Helm](https://helm.sh/docs/intro/install/)
- **Minikube** (for local) - [Install Minikube](https://minikube.sigs.k8s.io/docs/start/)
  OR
- **Kind** (for local) - [Install Kind](https://kind.sigs.k8s.io/docs/user/quick-start/#installation)

## Option 1: Local Setup with Minikube (Recommended for Development)

### Step 1: Create Cluster

```bash
cd verifywise-develop/kubernetes/microservices

# Create Minikube cluster
./scripts/setup-minikube.sh
```

This will:
- Create a Minikube cluster named "verifywise"
- Allocate 8GB RAM and 4 CPU cores
- Enable required addons (ingress, metrics-server, dashboard)
- Configure kubectl context

### Step 2: Apply Infrastructure Configuration

```bash
# Create namespaces (dev, staging, prod)
kubectl apply -f infrastructure/namespaces.yaml

# Configure RBAC (roles, service accounts)
kubectl apply -f infrastructure/rbac.yaml
```

### Step 3: Install Infrastructure Components

```bash
# Install RabbitMQ, Consul, Redis
./scripts/install-infrastructure.sh
```

This will install:
- **RabbitMQ** - Event bus for asynchronous communication
- **Consul** - Service registry and discovery
- **Redis** - Caching layer

### Step 4: Verify Installation

```bash
# Run verification script
./scripts/verify-setup.sh

# Check all pods are running
kubectl get pods -n verifywise-dev

# Check services
kubectl get svc -n verifywise-dev
```

### Step 5: Access Infrastructure Services

```bash
# Access RabbitMQ Management UI
kubectl port-forward -n verifywise-dev svc/rabbitmq 15672:15672
# Open: http://localhost:15672
# Username: admin
# Password: verifywise-rabbitmq-password

# Access Consul UI
kubectl port-forward -n verifywise-dev svc/consul-ui 8500:80
# Open: http://localhost:8500

# Access Kubernetes Dashboard
minikube dashboard -p verifywise
```

### Step 6: You're Ready!

Your infrastructure is now ready for microservices deployment. Proceed to Phase 2 in the tasks.md to deploy the Auth Service.

---

## Option 2: Local Setup with Kind

### Step 1: Create Cluster

```bash
cd verifywise-develop/kubernetes/microservices

# Create Kind cluster
./scripts/setup-kind.sh
```

This will:
- Create a Kind cluster with 1 control plane and 3 worker nodes
- Install NGINX Ingress Controller
- Install Metrics Server
- Configure kubectl context

### Step 2: Apply Infrastructure Configuration

```bash
# Create namespaces (dev, staging, prod)
kubectl apply -f infrastructure/namespaces.yaml

# Configure RBAC (roles, service accounts)
kubectl apply -f infrastructure/rbac.yaml
```

### Step 3: Install Infrastructure Components

```bash
# Install RabbitMQ, Consul, Redis
./scripts/install-infrastructure.sh
```

### Step 4: Verify Installation

```bash
# Run verification script
./scripts/verify-setup.sh

# Check all pods are running
kubectl get pods -n verifywise-dev
```

### Step 5: Access Infrastructure Services

```bash
# Access RabbitMQ Management UI
kubectl port-forward -n verifywise-dev svc/rabbitmq 15672:15672
# Open: http://localhost:15672

# Access Consul UI
kubectl port-forward -n verifywise-dev svc/consul-ui 8500:80
# Open: http://localhost:8500
```

---

## Option 3: Cloud Provider Setup

For production deployments on AWS EKS, Google GKE, or Azure AKS, see [CLOUD_SETUP.md](./CLOUD_SETUP.md).

---

## Common Commands

### Cluster Management

```bash
# Check cluster status
kubectl cluster-info
kubectl get nodes

# View all resources in dev namespace
kubectl get all -n verifywise-dev

# View logs for a pod
kubectl logs -n verifywise-dev <pod-name>

# Execute command in a pod
kubectl exec -it -n verifywise-dev <pod-name> -- /bin/bash
```

### Minikube Specific

```bash
# Start cluster
minikube start -p verifywise

# Stop cluster
minikube stop -p verifywise

# Delete cluster
minikube delete -p verifywise

# Get cluster IP
minikube ip -p verifywise

# Access dashboard
minikube dashboard -p verifywise

# SSH into node
minikube ssh -p verifywise
```

### Kind Specific

```bash
# List clusters
kind get clusters

# Delete cluster
kind delete cluster --name verifywise

# Load Docker image into cluster
kind load docker-image <image-name> --name verifywise
```

### Infrastructure Management

```bash
# Check Helm releases
helm list -n verifywise-dev

# Upgrade infrastructure component
helm upgrade rabbitmq bitnami/rabbitmq -n verifywise-dev

# Uninstall infrastructure component
helm uninstall rabbitmq -n verifywise-dev

# View persistent volumes
kubectl get pv
kubectl get pvc -n verifywise-dev
```

---

## Troubleshooting

### Pods Not Starting

```bash
# Check pod status
kubectl get pods -n verifywise-dev

# Describe pod for details
kubectl describe pod -n verifywise-dev <pod-name>

# Check events
kubectl get events -n verifywise-dev --sort-by='.lastTimestamp'
```

### Insufficient Resources

```bash
# Check node resources
kubectl top nodes

# Check pod resources
kubectl top pods -n verifywise-dev

# Increase Minikube resources
minikube delete -p verifywise
minikube start -p verifywise --memory=16384 --cpus=8
```

### Image Pull Errors

```bash
# Check image pull secrets
kubectl get secrets -n verifywise-dev

# Describe pod to see error details
kubectl describe pod -n verifywise-dev <pod-name>
```

### Service Not Accessible

```bash
# Check service endpoints
kubectl get endpoints -n verifywise-dev

# Test service connectivity
kubectl run -it --rm debug --image=busybox --restart=Never -- sh
# Inside the pod:
# wget -O- http://rabbitmq.verifywise-dev.svc.cluster.local:5672
```

---

## Cleanup

### Remove Infrastructure Components

```bash
# Run cleanup script
./scripts/cleanup.sh

# Or manually delete namespace
kubectl delete namespace verifywise-dev
```

### Delete Cluster

```bash
# Minikube
minikube delete -p verifywise

# Kind
kind delete cluster --name verifywise
```

---

## Next Steps

1. ✅ Infrastructure is set up
2. 📝 Review the [Architecture Design](../../.kiro/specs/microservices-architecture/design.md)
3. 🚀 Start implementing Phase 2: Extract Auth Service (see [tasks.md](../../.kiro/specs/microservices-architecture/tasks.md))
4. 📊 Set up monitoring and observability (Phase 1, Task 6)
5. 🔐 Configure secrets management for each environment

---

## Getting Help

- Check [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for common issues
- Review [Kubernetes Documentation](https://kubernetes.io/docs/)
- Check [Helm Documentation](https://helm.sh/docs/)
- Review the [Design Document](../../.kiro/specs/microservices-architecture/design.md)

---

## Resources

- [Kubernetes Cheat Sheet](https://kubernetes.io/docs/reference/kubectl/cheatsheet/)
- [Helm Cheat Sheet](https://helm.sh/docs/intro/cheatsheet/)
- [Minikube Documentation](https://minikube.sigs.k8s.io/docs/)
- [Kind Documentation](https://kind.sigs.k8s.io/docs/user/quick-start/)
