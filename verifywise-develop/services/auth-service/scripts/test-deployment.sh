#!/bin/bash

# Test Auth Service Deployment
# This script validates the Auth Service deployment in Kubernetes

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

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Testing Auth Service Deployment${NC}"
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
    exit 1
fi

echo -e "${YELLOW}Namespace: ${NAMESPACE}${NC}"
echo ""

# Test 1: Check if namespace exists
echo -e "${BLUE}Test 1: Checking namespace...${NC}"
if kubectl get namespace "$NAMESPACE" &> /dev/null; then
    echo -e "${GREEN}✓ Namespace exists${NC}"
else
    echo -e "${RED}✗ Namespace does not exist${NC}"
    exit 1
fi
echo ""

# Test 2: Check if deployment exists
echo -e "${BLUE}Test 2: Checking deployment...${NC}"
if kubectl get deployment "$SERVICE_NAME" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${GREEN}✓ Deployment exists${NC}"
    kubectl get deployment "$SERVICE_NAME" -n "$NAMESPACE"
else
    echo -e "${RED}✗ Deployment does not exist${NC}"
    exit 1
fi
echo ""

# Test 3: Check if pods are running
echo -e "${BLUE}Test 3: Checking pods...${NC}"
READY_PODS=$(kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME" --field-selector=status.phase=Running -o json | jq '.items | length')
TOTAL_PODS=$(kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME" -o json | jq '.items | length')

if [ "$READY_PODS" -gt 0 ]; then
    echo -e "${GREEN}✓ $READY_PODS/$TOTAL_PODS pods are running${NC}"
    kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME"
else
    echo -e "${RED}✗ No pods are running${NC}"
    kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME"
    exit 1
fi
echo ""

# Test 4: Check if service exists
echo -e "${BLUE}Test 4: Checking service...${NC}"
if kubectl get service "$SERVICE_NAME" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${GREEN}✓ Service exists${NC}"
    kubectl get service "$SERVICE_NAME" -n "$NAMESPACE"
else
    echo -e "${RED}✗ Service does not exist${NC}"
    exit 1
fi
echo ""

# Test 5: Check if HPA exists
echo -e "${BLUE}Test 5: Checking HPA...${NC}"
if kubectl get hpa "${SERVICE_NAME}-hpa" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${GREEN}✓ HPA exists${NC}"
    kubectl get hpa "${SERVICE_NAME}-hpa" -n "$NAMESPACE"
else
    echo -e "${RED}✗ HPA does not exist${NC}"
    exit 1
fi
echo ""

# Test 6: Check if ConfigMap exists
echo -e "${BLUE}Test 6: Checking ConfigMap...${NC}"
if kubectl get configmap "${SERVICE_NAME}-config" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${GREEN}✓ ConfigMap exists${NC}"
else
    echo -e "${RED}✗ ConfigMap does not exist${NC}"
    exit 1
fi
echo ""

# Test 7: Check if Secret exists
echo -e "${BLUE}Test 7: Checking Secret...${NC}"
if kubectl get secret "${SERVICE_NAME}-secrets" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${GREEN}✓ Secret exists${NC}"
else
    echo -e "${RED}✗ Secret does not exist${NC}"
    exit 1
fi
echo ""

# Test 8: Check pod health
echo -e "${BLUE}Test 8: Checking pod health...${NC}"
POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME" -o jsonpath='{.items[0].metadata.name}')
if [ -n "$POD_NAME" ]; then
    echo "Testing pod: $POD_NAME"
    
    # Check if pod is ready
    POD_READY=$(kubectl get pod "$POD_NAME" -n "$NAMESPACE" -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}')
    if [ "$POD_READY" = "True" ]; then
        echo -e "${GREEN}✓ Pod is ready${NC}"
    else
        echo -e "${YELLOW}⚠ Pod is not ready yet${NC}"
    fi
    
    # Test health endpoint
    echo "Testing health endpoint..."
    if kubectl exec -n "$NAMESPACE" "$POD_NAME" -- wget -q -O- http://localhost:3001/health &> /dev/null; then
        echo -e "${GREEN}✓ Health endpoint is responding${NC}"
    else
        echo -e "${YELLOW}⚠ Health endpoint is not responding yet${NC}"
    fi
else
    echo -e "${RED}✗ No pods found${NC}"
    exit 1
fi
echo ""

# Test 9: Check service endpoints
echo -e "${BLUE}Test 9: Checking service endpoints...${NC}"
ENDPOINTS=$(kubectl get endpoints "$SERVICE_NAME" -n "$NAMESPACE" -o jsonpath='{.subsets[*].addresses[*].ip}' | wc -w)
if [ "$ENDPOINTS" -gt 0 ]; then
    echo -e "${GREEN}✓ Service has $ENDPOINTS endpoint(s)${NC}"
    kubectl get endpoints "$SERVICE_NAME" -n "$NAMESPACE"
else
    echo -e "${RED}✗ Service has no endpoints${NC}"
    exit 1
fi
echo ""

# Test 10: Check recent events
echo -e "${BLUE}Test 10: Checking recent events...${NC}"
ERRORS=$(kubectl get events -n "$NAMESPACE" --field-selector involvedObject.name="$SERVICE_NAME" --sort-by='.lastTimestamp' | grep -i error | wc -l)
if [ "$ERRORS" -eq 0 ]; then
    echo -e "${GREEN}✓ No error events found${NC}"
else
    echo -e "${YELLOW}⚠ Found $ERRORS error event(s)${NC}"
    kubectl get events -n "$NAMESPACE" --field-selector involvedObject.name="$SERVICE_NAME" --sort-by='.lastTimestamp' | grep -i error
fi
echo ""

# Summary
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Test Summary${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${GREEN}All tests passed!${NC}"
echo ""
echo "Deployment Details:"
echo "  Namespace: $NAMESPACE"
echo "  Service: $SERVICE_NAME"
echo "  Pods Running: $READY_PODS/$TOTAL_PODS"
echo "  Service Endpoints: $ENDPOINTS"
echo ""
echo "Next steps:"
echo "  1. View logs: kubectl logs -f deployment/$SERVICE_NAME -n $NAMESPACE"
echo "  2. Port forward: kubectl port-forward service/$SERVICE_NAME 3001:3001 -n $NAMESPACE"
echo "  3. Test API: curl http://localhost:3001/health"
echo ""
