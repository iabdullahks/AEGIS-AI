#!/bin/bash

# Deploy Risk Service to Kubernetes
# Usage: ./scripts/deploy-k8s.sh [environment]

set -e

ENVIRONMENT="${1:-development}"
NAMESPACE="verifywise"

echo "=========================================="
echo "Deploying Risk Service to Kubernetes"
echo "=========================================="
echo "Environment: ${ENVIRONMENT}"
echo "Namespace: ${NAMESPACE}"
echo "=========================================="

# Create namespace if it doesn't exist
echo "Creating namespace..."
kubectl create namespace ${NAMESPACE} --dry-run=client -o yaml | kubectl apply -f -

# Apply Kubernetes manifests
echo "Applying Kubernetes manifests..."
kubectl apply -f k8s/deployment.yaml -n ${NAMESPACE}

# Wait for deployment to be ready
echo "Waiting for deployment to be ready..."
kubectl rollout status deployment/risk-service -n ${NAMESPACE} --timeout=5m

# Get deployment status
echo "=========================================="
echo "Deployment Status:"
kubectl get deployment risk-service -n ${NAMESPACE}
echo ""
echo "Pods:"
kubectl get pods -l app=risk-service -n ${NAMESPACE}
echo ""
echo "Service:"
kubectl get service risk-service -n ${NAMESPACE}
echo ""
echo "HPA:"
kubectl get hpa risk-service-hpa -n ${NAMESPACE}
echo "=========================================="

echo "Risk Service deployed successfully!"
