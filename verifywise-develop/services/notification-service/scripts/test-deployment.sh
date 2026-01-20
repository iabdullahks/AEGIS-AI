#!/bin/bash

# Test Notification Service Deployment
# This script tests the deployed notification service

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

echo -e "${GREEN}Testing ${SERVICE_NAME} deployment...${NC}"

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}kubectl is not installed or not in PATH${NC}"
    exit 1
fi

# Check if service is deployed
echo -e "${YELLOW}Checking if service is deployed...${NC}"
if ! kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo -e "${RED}Service is not deployed${NC}"
    exit 1
fi

echo -e "${GREEN}Service is deployed${NC}"

# Check pod status
echo -e "${YELLOW}Checking pod status...${NC}"
READY_PODS=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} -o jsonpath='{.items[*].status.conditions[?(@.type=="Ready")].status}' | grep -o "True" | wc -l)
TOTAL_PODS=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} --no-headers | wc -l)

echo "Ready pods: ${READY_PODS}/${TOTAL_PODS}"

if [ ${READY_PODS} -eq 0 ]; then
    echo -e "${RED}No pods are ready${NC}"
    kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}
    exit 1
fi

echo -e "${GREEN}Pods are ready${NC}"

# Get service endpoint
SERVICE_IP=$(kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.clusterIP}')
SERVICE_PORT=$(kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.ports[0].port}')

echo "Service endpoint: http://${SERVICE_IP}:${SERVICE_PORT}"

# Port forward for testing
echo -e "${YELLOW}Setting up port forward for testing...${NC}"
kubectl port-forward -n ${NAMESPACE} service/${SERVICE_NAME} 3003:3003 &
PORT_FORWARD_PID=$!

# Wait for port forward to be ready
sleep 3

# Test health endpoint
echo -e "${YELLOW}Testing health endpoint...${NC}"
HEALTH_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3003/health || echo "000")

if [ "${HEALTH_RESPONSE}" = "200" ]; then
    echo -e "${GREEN}Health check passed (HTTP ${HEALTH_RESPONSE})${NC}"
else
    echo -e "${RED}Health check failed (HTTP ${HEALTH_RESPONSE})${NC}"
    kill ${PORT_FORWARD_PID} 2>/dev/null || true
    exit 1
fi

# Test ready endpoint
echo -e "${YELLOW}Testing ready endpoint...${NC}"
READY_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3003/ready || echo "000")

if [ "${READY_RESPONSE}" = "200" ]; then
    echo -e "${GREEN}Ready check passed (HTTP ${READY_RESPONSE})${NC}"
else
    echo -e "${RED}Ready check failed (HTTP ${READY_RESPONSE})${NC}"
    kill ${PORT_FORWARD_PID} 2>/dev/null || true
    exit 1
fi

# Test metrics endpoint
echo -e "${YELLOW}Testing metrics endpoint...${NC}"
METRICS_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3003/metrics || echo "000")

if [ "${METRICS_RESPONSE}" = "200" ]; then
    echo -e "${GREEN}Metrics endpoint accessible (HTTP ${METRICS_RESPONSE})${NC}"
else
    echo -e "${YELLOW}Metrics endpoint not accessible (HTTP ${METRICS_RESPONSE})${NC}"
fi

# Clean up port forward
kill ${PORT_FORWARD_PID} 2>/dev/null || true

# Check HPA status
echo -e "${YELLOW}Checking HPA status...${NC}"
if kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE} &> /dev/null; then
    kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE}
    echo -e "${GREEN}HPA is configured${NC}"
else
    echo -e "${YELLOW}HPA not found${NC}"
fi

# Check service registry registration
echo -e "${YELLOW}Checking service registry registration...${NC}"
POD_NAME=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} -o jsonpath='{.items[0].metadata.name}')
kubectl logs -n ${NAMESPACE} ${POD_NAME} --tail=50 | grep -i "registered\|consul" || echo "No registration logs found"

echo ""
echo -e "${GREEN}All tests passed!${NC}"
echo ""
echo "Deployment summary:"
echo "  Namespace: ${NAMESPACE}"
echo "  Service: ${SERVICE_NAME}"
echo "  Ready pods: ${READY_PODS}/${TOTAL_PODS}"
echo "  Endpoint: http://${SERVICE_IP}:${SERVICE_PORT}"
echo ""
echo "Next steps:"
echo "  1. Update API Gateway routing to include notification service endpoints"
echo "  2. Verify event subscriptions are working"
echo "  3. Test notification delivery (email, Slack, webhooks)"
echo "  4. Monitor service metrics and logs"
