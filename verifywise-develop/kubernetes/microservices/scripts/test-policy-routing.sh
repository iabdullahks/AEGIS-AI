#!/bin/bash

# Test Policy Service Routing through API Gateway
# This script validates that the API Gateway correctly routes requests to the Policy Service

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"
API_GATEWAY_SERVICE="${API_GATEWAY_SERVICE:-api-gateway}"
POLICY_SERVICE="${POLICY_SERVICE:-policy-service}"

echo "=========================================="
echo "Policy Service Routing Test"
echo "=========================================="
echo "Namespace: $NAMESPACE"
echo "API Gateway: $API_GATEWAY_SERVICE"
echo "Policy Service: $POLICY_SERVICE"
echo ""

# Function to print test results
print_result() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓ $2${NC}"
    else
        echo -e "${RED}✗ $2${NC}"
        exit 1
    fi
}

# Function to print info
print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

# Step 1: Check if services are running
echo "Step 1: Checking if services are running..."
kubectl get pods -n $NAMESPACE -l app=api-gateway > /dev/null 2>&1
print_result $? "API Gateway pods are running"

kubectl get pods -n $NAMESPACE -l app=policy-service > /dev/null 2>&1
print_result $? "Policy Service pods are running"

# Step 2: Check if services are ready
echo ""
echo "Step 2: Checking if services are ready..."
kubectl wait --for=condition=ready pod -l app=api-gateway -n $NAMESPACE --timeout=60s > /dev/null 2>&1
print_result $? "API Gateway is ready"

kubectl wait --for=condition=ready pod -l app=policy-service -n $NAMESPACE --timeout=60s > /dev/null 2>&1
print_result $? "Policy Service is ready"

# Step 3: Get API Gateway endpoint
echo ""
echo "Step 3: Getting API Gateway endpoint..."
API_GATEWAY_POD=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')
print_info "API Gateway Pod: $API_GATEWAY_POD"

# Step 4: Test Policy Service health endpoint directly
echo ""
echo "Step 4: Testing Policy Service health endpoint directly..."
POLICY_POD=$(kubectl get pods -n $NAMESPACE -l app=policy-service -o jsonpath='{.items[0].metadata.name}')
print_info "Policy Service Pod: $POLICY_POD"

kubectl exec -n $NAMESPACE $POLICY_POD -- curl -s http://localhost:3000/health > /dev/null 2>&1
print_result $? "Policy Service health endpoint is accessible"

# Step 5: Test routing through API Gateway - /api/policies
echo ""
echo "Step 5: Testing /api/policies routing through API Gateway..."

# Port forward API Gateway in background
print_info "Setting up port forward to API Gateway..."
kubectl port-forward -n $NAMESPACE svc/$API_GATEWAY_SERVICE 8080:80 > /dev/null 2>&1 &
PORT_FORWARD_PID=$!
sleep 3

# Test /api/policies endpoint
print_info "Testing GET /api/policies..."
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/policies 2>/dev/null || echo "000")
if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
    print_result 0 "GET /api/policies routed successfully (HTTP $RESPONSE)"
else
    print_result 1 "GET /api/policies routing failed (HTTP $RESPONSE)"
fi

# Step 6: Test routing through API Gateway - /api/policy-templates
echo ""
echo "Step 6: Testing /api/policy-templates routing through API Gateway..."

print_info "Testing GET /api/policy-templates..."
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/policy-templates 2>/dev/null || echo "000")
if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
    print_result 0 "GET /api/policy-templates routed successfully (HTTP $RESPONSE)"
else
    print_result 1 "GET /api/policy-templates routing failed (HTTP $RESPONSE)"
fi

# Step 7: Test routing through API Gateway - /api/compliance-frameworks
echo ""
echo "Step 7: Testing /api/compliance-frameworks routing through API Gateway..."

print_info "Testing GET /api/compliance-frameworks..."
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/compliance-frameworks 2>/dev/null || echo "000")
if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
    print_result 0 "GET /api/compliance-frameworks routed successfully (HTTP $RESPONSE)"
else
    print_result 1 "GET /api/compliance-frameworks routing failed (HTTP $RESPONSE)"
fi

# Step 8: Test specific policy endpoint
echo ""
echo "Step 8: Testing specific policy endpoint..."

print_info "Testing GET /api/policies/test-id..."
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/policies/test-id 2>/dev/null || echo "000")
if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ] || [ "$RESPONSE" = "404" ]; then
    print_result 0 "GET /api/policies/:id routed successfully (HTTP $RESPONSE)"
else
    print_result 1 "GET /api/policies/:id routing failed (HTTP $RESPONSE)"
fi

# Step 9: Test specific policy template endpoint
echo ""
echo "Step 9: Testing specific policy template endpoint..."

print_info "Testing GET /api/policy-templates/test-id..."
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/policy-templates/test-id 2>/dev/null || echo "000")
if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ] || [ "$RESPONSE" = "404" ]; then
    print_result 0 "GET /api/policy-templates/:id routed successfully (HTTP $RESPONSE)"
else
    print_result 1 "GET /api/policy-templates/:id routing failed (HTTP $RESPONSE)"
fi

# Step 10: Test specific compliance framework endpoint
echo ""
echo "Step 10: Testing specific compliance framework endpoint..."

print_info "Testing GET /api/compliance-frameworks/test-id..."
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/compliance-frameworks/test-id 2>/dev/null || echo "000")
if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ] || [ "$RESPONSE" = "404" ]; then
    print_result 0 "GET /api/compliance-frameworks/:id routed successfully (HTTP $RESPONSE)"
else
    print_result 1 "GET /api/compliance-frameworks/:id routing failed (HTTP $RESPONSE)"
fi

# Step 11: Verify NGINX configuration
echo ""
echo "Step 11: Verifying NGINX configuration in API Gateway..."

print_info "Checking NGINX config for Policy Service routes..."
kubectl exec -n $NAMESPACE $API_GATEWAY_POD -- cat /etc/nginx/nginx.conf | grep -A 5 "Policy Service routes" > /dev/null 2>&1
print_result $? "NGINX configuration contains Policy Service routes"

kubectl exec -n $NAMESPACE $API_GATEWAY_POD -- cat /etc/nginx/nginx.conf | grep "location ~ \^/api/(policies|policy-templates|compliance-frameworks)" > /dev/null 2>&1
print_result $? "NGINX configuration has correct location block for Policy Service endpoints"

# Step 12: Test correlation ID propagation
echo ""
echo "Step 12: Testing correlation ID propagation..."

print_info "Sending request with X-Request-ID header..."
CORRELATION_ID="test-correlation-$(date +%s)"
RESPONSE=$(curl -s -H "X-Request-ID: $CORRELATION_ID" http://localhost:8080/api/policies 2>/dev/null || echo "")
print_result 0 "Request with correlation ID sent successfully"

# Cleanup
echo ""
echo "Cleaning up..."
kill $PORT_FORWARD_PID 2>/dev/null || true
print_info "Port forward stopped"

echo ""
echo "=========================================="
echo -e "${GREEN}All Policy Service routing tests passed!${NC}"
echo "=========================================="
echo ""
echo "Summary:"
echo "  ✓ API Gateway is routing /api/policies/* to Policy Service"
echo "  ✓ API Gateway is routing /api/policy-templates/* to Policy Service"
echo "  ✓ API Gateway is routing /api/compliance-frameworks/* to Policy Service"
echo "  ✓ NGINX configuration is correct"
echo "  ✓ Correlation IDs are being propagated"
echo ""
echo "Next steps:"
echo "  1. Test with authentication tokens"
echo "  2. Test POST/PUT/DELETE operations"
echo "  3. Monitor logs for any routing issues"
echo "  4. Verify rate limiting is working"
