#!/bin/bash

# Deploy Notification Service to Kubernetes
# This script deploys the notification service to a Kubernetes cluster

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SERVICE_NAME="notification-service"
NAMESPACE="verifywise-services"
ENVIRONMENT="${1:-development}"

echo -e "${GREEN}Deploying ${SERVICE_NAME} to Kubernetes...${NC}"
echo "Environment: ${ENVIRONMENT}"
echo "Namespace: ${NAMESPACE}"

# Navigate to service directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_DIR="$(dirname "$SCRIPT_DIR")"
cd "$SERVICE_DIR"

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}kubectl is not installed or not in PATH${NC}"
    exit 1
fi

# Check if cluster is accessible
echo -e "${YELLOW}Checking Kubernetes cluster connection...${NC}"
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}Cannot connect to Kubernetes cluster${NC}"
    echo "Please ensure your kubeconfig is set up correctly"
    exit 1
fi

echo -e "${GREEN}Connected to Kubernetes cluster${NC}"

# Create namespace if it doesn't exist
echo -e "${YELLOW}Ensuring namespace exists...${NC}"
kubectl create namespace ${NAMESPACE} --dry-run=client -o yaml | kubectl apply -f -

# Apply Kubernetes manifests
echo -e "${YELLOW}Applying Kubernetes manifests...${NC}"
kubectl apply -f k8s/deployment.yaml

if [ $? -ne 0 ]; then
    echo -e "${RED}Failed to apply Kubernetes manifests${NC}"
    exit 1
fi

echo -e "${GREEN}Kubernetes manifests applied successfully${NC}"

# Wait for deployment to be ready
echo -e "${YELLOW}Waiting for deployment to be ready...${NC}"
kubectl rollout status deployment/${SERVICE_NAME} -n ${NAMESPACE} --timeout=5m

if [ $? -ne 0 ]; then
    echo -e "${RED}Deployment failed to become ready${NC}"
    echo -e "${YELLOW}Checking pod status:${NC}"
    kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}
    echo -e "${YELLOW}Checking pod logs:${NC}"
    kubectl logs -n ${NAMESPACE} -l app=${SERVICE_NAME} --tail=50
    exit 1
fi

echo -e "${GREEN}Deployment is ready!${NC}"

# Display deployment information
echo ""
echo -e "${BLUE}Deployment Information:${NC}"
echo "-----------------------------------"
kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE}
echo ""
echo -e "${BLUE}Pods:${NC}"
kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}
echo ""
echo -e "${BLUE}Service:${NC}"
kubectl get service ${SERVICE_NAME} -n ${NAMESPACE}
echo ""
echo -e "${BLUE}HPA:${NC}"
kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE}
echo ""

# Get service endpoint
SERVICE_IP=$(kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.clusterIP}')
SERVICE_PORT=$(kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.ports[0].port}')

echo -e "${GREEN}Deployment complete!${NC}"
echo ""
echo "Service endpoint: http://${SERVICE_IP}:${SERVICE_PORT}"
echo ""
echo "Useful commands:"
echo "  View logs:    kubectl logs -n ${NAMESPACE} -l app=${SERVICE_NAME} -f"
echo "  View pods:    kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}"
echo "  Describe:     kubectl describe deployment ${SERVICE_NAME} -n ${NAMESPACE}"
echo "  Scale:        kubectl scale deployment ${SERVICE_NAME} -n ${NAMESPACE} --replicas=3"
echo "  Delete:       kubectl delete -f k8s/deployment.yaml"
