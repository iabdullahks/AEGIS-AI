#!/bin/bash

# Cleanup script for VerifyWise Microservices infrastructure
# This script removes all infrastructure components and optionally the cluster

set -e

echo "=========================================="
echo "VerifyWise Infrastructure Cleanup"
echo "=========================================="
echo ""

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed"
    exit 1
fi

# Configuration
NAMESPACE="verifywise-dev"

echo "This will remove all infrastructure components from namespace: $NAMESPACE"
read -p "Are you sure you want to continue? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Cleanup cancelled."
    exit 0
fi

echo ""
echo "Removing infrastructure components..."

# Check if helm is installed
if command -v helm &> /dev/null; then
    echo "Uninstalling Helm releases..."
    
    # List of Helm releases to uninstall
    RELEASES=("rabbitmq" "kafka" "consul" "redis")
    
    for release in "${RELEASES[@]}"; do
        if helm list -n $NAMESPACE | grep -q "^${release}"; then
            echo "  Uninstalling $release..."
            helm uninstall $release -n $NAMESPACE || true
        fi
    done
    echo "✓ Helm releases uninstalled"
else
    echo "Helm not found, skipping Helm cleanup"
fi

echo ""
echo "Deleting namespace resources..."
kubectl delete all --all -n $NAMESPACE || true
kubectl delete pvc --all -n $NAMESPACE || true
kubectl delete configmap --all -n $NAMESPACE || true
kubectl delete secret --all -n $NAMESPACE || true

echo ""
echo "=========================================="
echo "Cleanup Complete!"
echo "=========================================="
echo ""
echo "Namespace '$NAMESPACE' has been cleaned up."
echo ""
echo "To delete the entire namespace:"
echo "  kubectl delete namespace $NAMESPACE"
echo ""
echo "To delete the cluster:"
echo "  Minikube: minikube delete -p verifywise"
echo "  Kind: kind delete cluster --name verifywise"
echo ""
