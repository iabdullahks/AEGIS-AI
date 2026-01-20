#!/bin/bash

# Test script for Evaluation Service API Gateway routing
# This script validates that the API Gateway correctly routes requests to the Evaluation Service

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"
API_GATEWAY_SERVICE="api-gateway"
EVALUATION_SERVICE="evaluation-service"

echo "=========================================="
echo "Evaluation Service Routing Test"
echo "=========================================="
echo "Namespace: $NAMESPACE"
echo ""

# Function to print test results
print_result() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓ $2${NC}"
    else
        echo -e "${RED}✗ $2${NC}"
        return 1
    fi
}

# Function to print info
print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

# Check if namespace exists
print_info "Checking if namespace exists..."
if ! kubectl get namespace "$NAMESPACE" &> /dev/null; then
    echo -e "${RED}Error: Namespace $NAMESPACE does not exist${NC}"
    exit 1
fi
print_result 0 "Namespace $NAMESPACE exists"

# Check if API Gateway is running
print_info "Checking API Gateway deployment..."
if ! kubectl get deployment "$API_GATEWAY_SERVICE" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${RED}Error: API Gateway deployment not found${NC}"
    exit 1
fi

GATEWAY_READY=$(kubectl get deployment "$API_GATEWAY_SERVICE" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}')
GATEWAY_DESIRED=$(kubectl get deployment "$API_GATEWAY_SERVICE" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}')

if [ "$GATEWAY_READY" != "$GATEWAY_DESIRED" ]; then
    echo -e "${RED}Error: API Gateway is not ready ($GATEWAY_READY/$GATEWAY_DESIRED)${NC}"
    exit 1
fi
print_result 0 "API Gateway is running ($GATEWAY_READY/$GATEWAY_DESIRED pods)"

# Check if Evaluation Service is running
print_info "Checking Evaluation Service deployment..."
if ! kubectl get deployment "$EVALUATION_SERVICE" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${YELLOW}Warning: Evaluation Service deployment not found${NC}"
    echo -e "${YELLOW}This is expected if the service hasn't been deployed yet${NC}"
else
    EVAL_READY=$(kubectl get deployment "$EVALUATION_SERVICE" -n "$NAMESPACE" -o jsonpath='{.status.readyReplicas}')
    EVAL_DESIRED=$(kubectl get deployment "$EVALUATION_SERVICE" -n "$NAMESPACE" -o jsonpath='{.spec.replicas}')
    
    if [ "$EVAL_READY" != "$EVAL_DESIRED" ]; then
        echo -e "${YELLOW}Warning: Evaluation Service is not ready ($EVAL_READY/$EVAL_DESIRED)${NC}"
    else
        print_result 0 "Evaluation Service is running ($EVAL_READY/$EVAL_DESIRED pods)"
    fi
fi

# Check if Evaluation Service exists
print_info "Checking Evaluation Service..."
if ! kubectl get service "$EVALUATION_SERVICE" -n "$NAMESPACE" &> /dev/null; then
    echo -e "${YELLOW}Warning: Evaluation Service not found${NC}"
    echo -e "${YELLOW}This is expected if the service hasn't been deployed yet${NC}"
else
    print_result 0 "Evaluation Service exists"
fi

# Check API Gateway ConfigMap
print_info "Checking API Gateway ConfigMap..."
if ! kubectl get configmap api-gateway-config -n "$NAMESPACE" &> /dev/null; then
    echo -e "${RED}Error: API Gateway ConfigMap not found${NC}"
    exit 1
fi
print_result 0 "API Gateway ConfigMap exists"

# Verify routing configuration in ConfigMap
print_info "Verifying Evaluation Service routing configuration..."
CONFIG=$(kubectl get configmap api-gateway-config -n "$NAMESPACE" -o jsonpath='{.data.nginx\.conf}')

# Check for evaluations route
if echo "$CONFIG" | grep -q "location.*evaluations"; then
    print_result 0 "Evaluations route configured"
else
    print_result 1 "Evaluations route NOT configured"
    exit 1
fi

# Check for test-suites route
if echo "$CONFIG" | grep -q "test-suites"; then
    print_result 0 "Test-suites route configured"
else
    print_result 1 "Test-suites route NOT configured"
    exit 1
fi

# Check for benchmarks route
if echo "$CONFIG" | grep -q "benchmarks"; then
    print_result 0 "Benchmarks route configured"
else
    print_result 1 "Benchmarks route NOT configured"
    exit 1
fi

# Check for evaluation_service upstream
if echo "$CONFIG" | grep -q "upstream evaluation_service"; then
    print_result 0 "Evaluation Service upstream configured"
else
    print_result 1 "Evaluation Service upstream NOT configured"
    exit 1
fi

# Check for proxy_pass to evaluation_service
if echo "$CONFIG" | grep -q "proxy_pass.*evaluation_service"; then
    print_result 0 "Proxy pass to Evaluation Service configured"
else
    print_result 1 "Proxy pass to Evaluation Service NOT configured"
    exit 1
fi

# Get API Gateway service endpoint
print_info "Getting API Gateway endpoint..."
GATEWAY_TYPE=$(kubectl get service "$API_GATEWAY_SERVICE" -n "$NAMESPACE" -o jsonpath='{.spec.type}')

if [ "$GATEWAY_TYPE" == "LoadBalancer" ]; then
    GATEWAY_IP=$(kubectl get service "$API_GATEWAY_SERVICE" -n "$NAMESPACE" -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    if [ -z "$GATEWAY_IP" ]; then
        GATEWAY_IP=$(kubectl get service "$API_GATEWAY_SERVICE" -n "$NAMESPACE" -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
    fi
    
    if [ -z "$GATEWAY_IP" ]; then
        echo -e "${YELLOW}Warning: LoadBalancer IP not yet assigned${NC}"
        GATEWAY_IP="<pending>"
    fi
elif [ "$GATEWAY_TYPE" == "NodePort" ]; then
    NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="ExternalIP")].address}')
    if [ -z "$NODE_IP" ]; then
        NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')
    fi
    NODE_PORT=$(kubectl get service "$API_GATEWAY_SERVICE" -n "$NAMESPACE" -o jsonpath='{.spec.ports[0].nodePort}')
    GATEWAY_IP="$NODE_IP:$NODE_PORT"
else
    GATEWAY_IP="<ClusterIP - use port-forward>"
fi

echo ""
echo "API Gateway endpoint: $GATEWAY_IP"

# Test health endpoint
if [ "$GATEWAY_IP" != "<pending>" ] && [ "$GATEWAY_IP" != "<ClusterIP - use port-forward>" ]; then
    print_info "Testing API Gateway health endpoint..."
    
    if curl -s -f "http://$GATEWAY_IP/health" > /dev/null 2>&1; then
        print_result 0 "API Gateway health check passed"
    else
        print_result 1 "API Gateway health check failed"
    fi
else
    echo -e "${YELLOW}Skipping health check - endpoint not accessible${NC}"
    echo -e "${YELLOW}Use port-forward to test: kubectl port-forward -n $NAMESPACE svc/$API_GATEWAY_SERVICE 8080:80${NC}"
fi

# Summary
echo ""
echo "=========================================="
echo "Test Summary"
echo "=========================================="
echo "✓ API Gateway is configured with Evaluation Service routing"
echo "✓ Routes configured:"
echo "  - /api/evaluations/*"
echo "  - /api/test-suites/*"
echo "  - /api/benchmarks/*"
echo ""
echo "To test the routing with actual requests:"
echo "1. Ensure Evaluation Service is deployed"
echo "2. Get a JWT token from Auth Service"
echo "3. Make requests to the evaluation endpoints"
echo ""
echo "Example:"
echo "  # Port forward API Gateway"
echo "  kubectl port-forward -n $NAMESPACE svc/$API_GATEWAY_SERVICE 8080:80"
echo ""
echo "  # Get token (in another terminal)"
echo "  TOKEN=\$(curl -X POST http://localhost:8080/api/auth/login \\"
echo "    -H 'Content-Type: application/json' \\"
echo "    -d '{\"email\":\"user@example.com\",\"password\":\"password\"}' \\"
echo "    | jq -r '.accessToken')"
echo ""
echo "  # Test evaluations endpoint"
echo "  curl -X GET http://localhost:8080/api/evaluations \\"
echo "    -H \"Authorization: Bearer \$TOKEN\""
echo ""
echo "=========================================="
echo -e "${GREEN}All routing configuration tests passed!${NC}"
echo "=========================================="
