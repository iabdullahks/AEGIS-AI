#!/bin/bash

# Kubernetes Deployment Script for Project Service
# This script deploys the Project Service to Kubernetes

set -e

# Configuration
SERVICE_NAME="project-service"
NAMESPACE="verifywise"
DEPLOYMENT_FILE="k8s/deployment.yaml"

echo "Deploying ${SERVICE_NAME} to Kubernetes..."

# Navigate to service directory
cd "$(dirname "$0")/.."

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed or not in PATH"
    exit 1
fi

# Check if deployment file exists
if [ ! -f "$DEPLOYMENT_FILE" ]; then
    echo "Error: Deployment file $DEPLOYMENT_FILE not found"
    exit 1
fi

# Create namespace if it doesn't exist
echo "Creating namespace if it doesn't exist..."
kubectl create namespace $NAMESPACE --dry-run=client -o yaml | kubectl apply -f -

# Apply the deployment
echo "Applying Kubernetes manifests..."
kubectl apply -f $DEPLOYMENT_FILE

# Wait for deployment to be ready
echo "Waiting for deployment to be ready..."
kubectl wait --for=condition=available --timeout=300s deployment/$SERVICE_NAME -n $NAMESPACE

# Get deployment status
echo "Deployment status:"
kubectl get deployment $SERVICE_NAME -n $NAMESPACE
kubectl get pods -l app=$SERVICE_NAME -n $NAMESPACE
kubectl get service $SERVICE_NAME -n $NAMESPACE
kubectl get hpa $SERVICE_NAME-hpa -n $NAMESPACE

echo "Successfully deployed ${SERVICE_NAME} to Kubernetes"
echo "Service is available at: http://project-service.${NAMESPACE}.svc.cluster.local:3003"