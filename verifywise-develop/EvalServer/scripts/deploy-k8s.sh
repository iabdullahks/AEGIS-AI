#!/bin/bash

# Deploy Evaluation Service to Kubernetes
# This script deploys the Evaluation Service to a Kubernetes cluster

set -e

# Configuration
SERVICE_NAME="evaluation-service"
NAMESPACE="verifywise-services"
MANIFEST_DIR="$(dirname "$0")/../k8s"

echo "=========================================="
echo "Deploying Evaluation Service to Kubernetes"
echo "=========================================="
echo "Service: ${SERVICE_NAME}"
echo "Namespace: ${NAMESPACE}"
echo "=========================================="

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo "✗ kubectl not found. Please install kubectl first."
    exit 1
fi

# Check if cluster is accessible
if ! kubectl cluster-info &> /dev/null; then
    echo "✗ Cannot connect to Kubernetes cluster"
    echo "  Please ensure your cluster is running and kubectl is configured"
    exit 1
fi

echo "✓ Connected to Kubernetes cluster"

# Create namespace if it doesn't exist
echo "Creating namespace if needed..."
kubectl create namespace ${NAMESPACE} --dry-run=client -o yaml | kubectl apply -f -

# Apply Kubernetes manifests
echo "Applying Kubernetes manifests..."
kubectl apply -f ${MANIFEST_DIR}/deployment.yaml

echo "✓ Manifests applied successfully"

# Wait for deployment to be ready
echo "Waiting for deployment to be ready..."
kubectl rollout status deployment/${SERVICE_NAME} -n ${NAMESPACE} --timeout=5m

echo "✓ Deployment is ready"

# Get deployment status
echo ""
echo "=========================================="
echo "Deployment Status"
echo "=========================================="
kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE}
echo ""
kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}
echo ""
kubectl get svc ${SERVICE_NAME} -n ${NAMESPACE}
echo ""
kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE}

echo ""
echo "=========================================="
echo "Deployment Complete!"
echo "=========================================="
echo "Service: ${SERVICE_NAME}"
echo "Namespace: ${NAMESPACE}"
echo ""
echo "Useful commands:"
echo "  View logs: kubectl logs -f deployment/${SERVICE_NAME} -n ${NAMESPACE}"
echo "  View pods: kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}"
echo "  Describe service: kubectl describe svc ${SERVICE_NAME} -n ${NAMESPACE}"
echo "  Port forward: kubectl port-forward svc/${SERVICE_NAME} 8000:8000 -n ${NAMESPACE}"
echo "=========================================="
