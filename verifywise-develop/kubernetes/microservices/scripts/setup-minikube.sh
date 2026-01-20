#!/bin/bash

# Setup Minikube cluster for VerifyWise Microservices
# This script creates a local Kubernetes cluster using Minikube

set -e

echo "=========================================="
echo "VerifyWise Minikube Cluster Setup"
echo "=========================================="
echo ""

# Check if minikube is installed
if ! command -v minikube &> /dev/null; then
    echo "Error: minikube is not installed"
    echo "Please install minikube: https://minikube.sigs.k8s.io/docs/start/"
    exit 1
fi

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed"
    echo "Please install kubectl: https://kubernetes.io/docs/tasks/tools/"
    exit 1
fi

# Configuration
CLUSTER_NAME="verifywise"
MEMORY="8192"  # 8GB RAM
CPUS="4"       # 4 CPU cores
DRIVER="docker" # Use docker driver (can be changed to virtualbox, hyperkit, etc.)
K8S_VERSION="v1.28.0"

echo "Cluster Configuration:"
echo "  Name: $CLUSTER_NAME"
echo "  Memory: ${MEMORY}MB"
echo "  CPUs: $CPUS"
echo "  Driver: $DRIVER"
echo "  Kubernetes Version: $K8S_VERSION"
echo ""

# Check if cluster already exists
if minikube status -p $CLUSTER_NAME &> /dev/null; then
    echo "Cluster '$CLUSTER_NAME' already exists."
    read -p "Do you want to delete and recreate it? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Deleting existing cluster..."
        minikube delete -p $CLUSTER_NAME
    else
        echo "Using existing cluster."
        minikube start -p $CLUSTER_NAME
        kubectl config use-context $CLUSTER_NAME
        echo ""
        echo "Cluster is ready!"
        minikube status -p $CLUSTER_NAME
        exit 0
    fi
fi

# Start Minikube cluster
echo "Starting Minikube cluster..."
minikube start \
    --profile=$CLUSTER_NAME \
    --memory=$MEMORY \
    --cpus=$CPUS \
    --driver=$DRIVER \
    --kubernetes-version=$K8S_VERSION \
    --addons=ingress,metrics-server,dashboard

# Wait for cluster to be ready
echo ""
echo "Waiting for cluster to be ready..."
kubectl wait --for=condition=Ready nodes --all --timeout=300s

# Enable required addons
echo ""
echo "Enabling Minikube addons..."
minikube addons enable ingress -p $CLUSTER_NAME
minikube addons enable metrics-server -p $CLUSTER_NAME
minikube addons enable dashboard -p $CLUSTER_NAME
minikube addons enable storage-provisioner -p $CLUSTER_NAME

# Set kubectl context
echo ""
echo "Setting kubectl context..."
kubectl config use-context $CLUSTER_NAME

# Display cluster info
echo ""
echo "=========================================="
echo "Cluster Setup Complete!"
echo "=========================================="
echo ""
echo "Cluster Information:"
minikube status -p $CLUSTER_NAME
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
echo "3. Access Minikube dashboard:"
echo "   minikube dashboard -p $CLUSTER_NAME"
echo ""
echo "4. Get cluster IP:"
echo "   minikube ip -p $CLUSTER_NAME"
echo ""
echo "5. Stop cluster when done:"
echo "   minikube stop -p $CLUSTER_NAME"
echo ""
echo "6. Delete cluster:"
echo "   minikube delete -p $CLUSTER_NAME"
echo ""
