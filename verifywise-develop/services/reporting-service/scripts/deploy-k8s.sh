#!/bin/bash

# Kubernetes Deployment Script for Reporting Service
# This script deploys the Reporting Service to Kubernetes

set -e

# Configuration
SERVICE_NAME="reporting-service"
NAMESPACE="verifywise-dev"
CONTEXT=${1:-""}

echo "🚀 Deploying ${SERVICE_NAME} to Kubernetes..."

# Navigate to service directory
cd "$(dirname "$0")/.."

# Set kubectl context if provided
if [ ! -z "$CONTEXT" ]; then
    echo "🔧 Setting kubectl context to: $CONTEXT"
    kubectl config use-context $CONTEXT
fi

# Create namespace if it doesn't exist
echo "📁 Ensuring namespace exists..."
kubectl create namespace $NAMESPACE --dry-run=client -o yaml | kubectl apply -f -

# Apply Kubernetes manifests
echo "📋 Applying Kubernetes manifests..."
kubectl apply -f k8s/deployment.yaml -n $NAMESPACE

# Wait for deployment to be ready
echo "⏳ Waiting for deployment to be ready..."
kubectl rollout status deployment/$SERVICE_NAME -n $NAMESPACE --timeout=300s

# Get deployment status
echo "📊 Deployment Status:"
kubectl get deployment $SERVICE_NAME -n $NAMESPACE
kubectl get pods -l app=$SERVICE_NAME -n $NAMESPACE
kubectl get svc $SERVICE_NAME -n $NAMESPACE

# Get HPA status
echo "📈 Horizontal Pod Autoscaler Status:"
kubectl get hpa ${SERVICE_NAME}-hpa -n $NAMESPACE

# Show service endpoints
echo "🌐 Service Endpoints:"
kubectl get endpoints $SERVICE_NAME -n $NAMESPACE

# Test health endpoint
echo "🏥 Testing health endpoint..."
POD_NAME=$(kubectl get pods -l app=$SERVICE_NAME -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')
if [ ! -z "$POD_NAME" ]; then
    echo "Testing health check on pod: $POD_NAME"
    kubectl exec $POD_NAME -n $NAMESPACE -- curl -f http://localhost:3008/health || echo "Health check failed"
fi

echo "✅ Deployment completed successfully!"
echo "🔍 To check logs, run: kubectl logs -l app=$SERVICE_NAME -n $NAMESPACE"
echo "🔧 To port-forward, run: kubectl port-forward svc/$SERVICE_NAME 3008:3008 -n $NAMESPACE"