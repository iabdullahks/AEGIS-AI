#!/bin/bash

# Deploy Auth Service to Kubernetes
# This script deploys the Auth Service to a Kubernetes cluster

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SERVICE_NAME="auth-service"
NAMESPACE="${NAMESPACE:-verifywise-services}"
ENVIRONMENT="${ENVIRONMENT:-development}"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deploying Auth Service to Kubernetes${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

# Check if kubectl can connect to cluster
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}Error: Cannot connect to Kubernetes cluster${NC}"
    echo "Please ensure your kubeconfig is properly configured"
    exit 1
fi

# Navigate to service directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_DIR="$(dirname "$SCRIPT_DIR")"
K8S_DIR="${SERVICE_DIR}/k8s"

echo -e "${YELLOW}Service Directory: ${SERVICE_DIR}${NC}"
echo -e "${YELLOW}Kubernetes Manifests: ${K8S_DIR}${NC}"
echo -e "${YELLOW}Namespace: ${NAMESPACE}${NC}"
echo -e "${YELLOW}Environment: ${ENVIRONMENT}${NC}"
echo ""

# Check if manifests exist
if [ ! -d "$K8S_DIR" ]; then
    echo -e "${RED}Error: Kubernetes manifests directory not found${NC}"
    exit 1
fi

# Create namespace if it doesn't exist
echo -e "${GREEN}Step 1: Creating namespace (if not exists)...${NC}"
kubectl create namespace "$NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -
echo -e "${GREEN}✓ Namespace ready${NC}"
echo ""

# Apply ConfigMap and Secrets
echo -e "${GREEN}Step 2: Applying ConfigMap and Secrets...${NC}"
kubectl apply -f "${K8S_DIR}/deployment.yaml" --namespace="$NAMESPACE"
echo -e "${GREEN}✓ ConfigMap and Secrets applied${NC}"
echo ""

# Deploy the service
echo -e "${GREEN}Step 3: Deploying Auth Service...${NC}"
kubectl apply -f "${K8S_DIR}/deployment.yaml" --namespace="$NAMESPACE"
echo -e "${GREEN}✓ Deployment applied${NC}"
echo ""

# Wait for deployment to be ready
echo -e "${GREEN}Step 4: Waiting for deployment to be ready...${NC}"
kubectl rollout status deployment/${SERVICE_NAME} --namespace="$NAMESPACE" --timeout=300s

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Deployment is ready${NC}"
else
    echo -e "${RED}✗ Deployment failed or timed out${NC}"
    echo ""
    echo "Checking pod status:"
    kubectl get pods -n "$NAMESPACE" -l app=${SERVICE_NAME}
    echo ""
    echo "Recent events:"
    kubectl get events -n "$NAMESPACE" --sort-by='.lastTimestamp' | tail -10
    exit 1
fi

echo ""

# Display deployment information
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

echo -e "${BLUE}Deployment Status:${NC}"
kubectl get deployment ${SERVICE_NAME} -n "$NAMESPACE"
echo ""

echo -e "${BLUE}Pods:${NC}"
kubectl get pods -n "$NAMESPACE" -l app=${SERVICE_NAME}
echo ""

echo -e "${BLUE}Service:${NC}"
kubectl get service ${SERVICE_NAME} -n "$NAMESPACE"
echo ""

echo -e "${BLUE}HPA:${NC}"
kubectl get hpa ${SERVICE_NAME}-hpa -n "$NAMESPACE"
echo ""

# Get service endpoint
SERVICE_IP=$(kubectl get service ${SERVICE_NAME} -n "$NAMESPACE" -o jsonpath='{.spec.clusterIP}')
SERVICE_PORT=$(kubectl get service ${SERVICE_NAME} -n "$NAMESPACE" -o jsonpath='{.spec.ports[0].port}')

echo -e "${GREEN}Service Endpoint:${NC} http://${SERVICE_IP}:${SERVICE_PORT}"
echo ""

echo "Useful commands:"
echo "  View logs:        kubectl logs -f deployment/${SERVICE_NAME} -n ${NAMESPACE}"
echo "  Describe pods:    kubectl describe pods -l app=${SERVICE_NAME} -n ${NAMESPACE}"
echo "  Scale deployment: kubectl scale deployment/${SERVICE_NAME} --replicas=3 -n ${NAMESPACE}"
echo "  Delete service:   kubectl delete -f ${K8S_DIR}/deployment.yaml -n ${NAMESPACE}"
echo ""

# Test health endpoint
echo -e "${YELLOW}Testing health endpoint...${NC}"
POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app=${SERVICE_NAME} -o jsonpath='{.items[0].metadata.name}')
if [ -n "$POD_NAME" ]; then
    echo "Pod: $POD_NAME"
    kubectl exec -n "$NAMESPACE" "$POD_NAME" -- wget -q -O- http://localhost:3001/health || echo "Health check not yet available"
fi

echo ""
echo -e "${GREEN}Deployment successful!${NC}"
