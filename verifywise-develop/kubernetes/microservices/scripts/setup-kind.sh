#!/bin/bash

# Setup Kind cluster for VerifyWise Microservices
# This script creates a local Kubernetes cluster using Kind (Kubernetes in Docker)

set -e

echo "=========================================="
echo "VerifyWise Kind Cluster Setup"
echo "=========================================="
echo ""

# Check if kind is installed
if ! command -v kind &> /dev/null; then
    echo "Error: kind is not installed"
    echo "Please install kind: https://kind.sigs.k8s.io/docs/user/quick-start/#installation"
    exit 1
fi

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed"
    echo "Please install kubectl: https://kubernetes.io/docs/tasks/tools/"
    exit 1
fi

# Check if docker is running
if ! docker info &> /dev/null; then
    echo "Error: Docker is not running"
    echo "Please start Docker and try again"
    exit 1
fi

# Configuration
CLUSTER_NAME="verifywise"
K8S_VERSION="v1.28.0"

echo "Cluster Configuration:"
echo "  Name: $CLUSTER_NAME"
echo "  Kubernetes Version: $K8S_VERSION"
echo ""

# Check if cluster already exists
if kind get clusters | grep -q "^${CLUSTER_NAME}$"; then
    echo "Cluster '$CLUSTER_NAME' already exists."
    read -p "Do you want to delete and recreate it? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Deleting existing cluster..."
        kind delete cluster --name $CLUSTER_NAME
    else
        echo "Using existing cluster."
        kubectl cluster-info --context kind-$CLUSTER_NAME
        exit 0
    fi
fi

# Create Kind cluster configuration
echo "Creating Kind cluster configuration..."
cat > /tmp/kind-config.yaml <<EOF
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
name: $CLUSTER_NAME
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
    hostPort: 80
    protocol: TCP
  - containerPort: 443
    hostPort: 443
    protocol: TCP
- role: worker
- role: worker
- role: worker
EOF

# Create Kind cluster
echo ""
echo "Creating Kind cluster..."
kind create cluster --config /tmp/kind-config.yaml --image kindest/node:$K8S_VERSION

# Wait for cluster to be ready
echo ""
echo "Waiting for cluster to be ready..."
kubectl wait --for=condition=Ready nodes --all --timeout=300s

# Install NGINX Ingress Controller
echo ""
echo "Installing NGINX Ingress Controller..."
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

# Wait for ingress controller to be ready
echo "Waiting for ingress controller to be ready..."
kubectl wait --namespace ingress-nginx \
  --for=condition=ready pod \
  --selector=app.kubernetes.io/component=controller \
  --timeout=300s

# Install Metrics Server
echo ""
echo "Installing Metrics Server..."
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# Patch metrics server for Kind (disable TLS verification)
kubectl patch deployment metrics-server -n kube-system --type='json' \
  -p='[{"op": "add", "path": "/spec/template/spec/containers/0/args/-", "value": "--kubelet-insecure-tls"}]'

# Set kubectl context
echo ""
echo "Setting kubectl context..."
kubectl config use-context kind-$CLUSTER_NAME

# Display cluster info
echo ""
echo "=========================================="
echo "Cluster Setup Complete!"
echo "=========================================="
echo ""
echo "Cluster Information:"
kubectl cluster-info --context kind-$CLUSTER_NAME
echo ""
echo "Kubernetes Version:"
kubectl version --short
echo ""
echo "Cluster Nodes:"
kubectl get nodes
echo ""
echo "=========================================="
echo "Next Steps:"
echo "=========================================="
echo ""
echo "1. Apply namespaces and RBAC:"
echo "   kubectl apply -f infrastructure/namespaces.yaml"
echo "   kubectl apply -f infrastructure/rbac.yaml"
echo ""
echo "2. Install infrastructure components:"
echo "   ./scripts/install-infrastructure.sh"
echo ""
echo "3. Access services via localhost:"
echo "   Services with Ingress will be available at http://localhost"
echo ""
echo "4. View cluster info:"
echo "   kubectl cluster-info --context kind-$CLUSTER_NAME"
echo ""
echo "5. Delete cluster when done:"
echo "   kind delete cluster --name $CLUSTER_NAME"
echo ""

# Cleanup
rm -f /tmp/kind-config.yaml
