#!/bin/bash

# Checkpoint Validation Script for Evaluation Service (Linux/Mac)
# Task 31: Validate Evaluation Service

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-services}"
SERVICE_NAME="evaluation-service"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Evaluation Service - Checkpoint Validation${NC}"
echo -e "${BLUE}Task 31: Validate Evaluation Service${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}✗ kubectl is not installed${NC}"
    exit 1
fi

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}✗ Python 3 is not installed${NC}"
    exit 1
fi

# Install required Python packages
echo -e "${YELLOW}Installing required Python packages...${NC}"
pip3 install -q requests pika colorama 2>/dev/null || {
    echo -e "${YELLOW}Note: Some packages may already be installed${NC}"
}

# Check if cluster is accessible
echo -e "${YELLOW}Checking Kubernetes cluster connectivity...${NC}"
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}✗ Cannot connect to Kubernetes cluster${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Kubernetes cluster is accessible${NC}"

# Check if namespace exists
echo -e "${YELLOW}Checking namespace: ${NAMESPACE}${NC}"
if ! kubectl get namespace ${NAMESPACE} &> /dev/null; then
    echo -e "${RED}✗ Namespace ${NAMESPACE} does not exist${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Namespace ${NAMESPACE} exists${NC}"

# Check if service is deployed
echo -e "${YELLOW}Checking if ${SERVICE_NAME} is deployed...${NC}"
if ! kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo -e "${RED}✗ ${SERVICE_NAME} deployment not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ ${SERVICE_NAME} deployment exists${NC}"

# Check pod status
echo -e "${YELLOW}Checking pod status...${NC}"
POD_STATUS=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} -o jsonpath='{.items[0].status.phase}' 2>/dev/null || echo "NotFound")
if [ "$POD_STATUS" != "Running" ]; then
    echo -e "${RED}✗ ${SERVICE_NAME} pod is not running (status: ${POD_STATUS})${NC}"
    echo -e "${YELLOW}Pod details:${NC}"
    kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}
    exit 1
fi
echo -e "${GREEN}✓ ${SERVICE_NAME} pod is running${NC}"

# Get pod name
POD_NAME=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} -o jsonpath='{.items[0].metadata.name}')
echo -e "${BLUE}Pod name: ${POD_NAME}${NC}"

# Check if RabbitMQ is accessible
echo -e "${YELLOW}Checking RabbitMQ connectivity...${NC}"
RABBITMQ_HOST=$(kubectl get svc rabbitmq-service -n ${NAMESPACE} -o jsonpath='{.spec.clusterIP}' 2>/dev/null || echo "")
if [ -z "$RABBITMQ_HOST" ]; then
    echo -e "${YELLOW}⚠ RabbitMQ service not found in cluster${NC}"
    echo -e "${YELLOW}Using localhost for RabbitMQ${NC}"
    RABBITMQ_URL="amqp://guest:guest@localhost:5672/"
else
    RABBITMQ_URL="amqp://guest:guest@${RABBITMQ_HOST}:5672/"
    echo -e "${GREEN}✓ RabbitMQ service found: ${RABBITMQ_HOST}${NC}"
fi

# Port forward the service for testing
echo -e "${YELLOW}Setting up port forwarding...${NC}"
kubectl port-forward -n ${NAMESPACE} svc/${SERVICE_NAME} 8000:8000 &
PORT_FORWARD_PID=$!

# Wait for port forward to be ready
sleep 3

# Cleanup function
cleanup() {
    echo -e "${YELLOW}Cleaning up port forwarding...${NC}"
    kill $PORT_FORWARD_PID 2>/dev/null || true
}
trap cleanup EXIT

# Run Python validation script
echo -e "${YELLOW}Running comprehensive validation tests...${NC}"
echo ""

export EVALUATION_SERVICE_URL="http://localhost:8000"
export API_GATEWAY_URL="http://localhost:8080"
export RABBITMQ_URL="${RABBITMQ_URL}"

python3 "${SCRIPT_DIR}/validate-checkpoint.py"
VALIDATION_RESULT=$?

# Check recent logs for errors
echo ""
echo -e "${YELLOW}Checking recent logs for errors...${NC}"
ERROR_COUNT=$(kubectl logs -n ${NAMESPACE} ${POD_NAME} --tail=100 | grep -i "error" | wc -l)
if [ $ERROR_COUNT -gt 0 ]; then
    echo -e "${YELLOW}⚠ Found ${ERROR_COUNT} error messages in recent logs${NC}"
    echo -e "${YELLOW}Recent errors:${NC}"
    kubectl logs -n ${NAMESPACE} ${POD_NAME} --tail=100 | grep -i "error" | tail -5
else
    echo -e "${GREEN}✓ No errors found in recent logs${NC}"
fi

# Display resource usage
echo ""
echo -e "${YELLOW}Resource usage:${NC}"
kubectl top pod ${POD_NAME} -n ${NAMESPACE} 2>/dev/null || echo -e "${YELLOW}⚠ Metrics server not available${NC}"

# Display HPA status
echo ""
echo -e "${YELLOW}Horizontal Pod Autoscaler status:${NC}"
kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE} 2>/dev/null || echo -e "${YELLOW}⚠ HPA not found${NC}"

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Validation Complete${NC}"
echo -e "${BLUE}========================================${NC}"

exit $VALIDATION_RESULT
