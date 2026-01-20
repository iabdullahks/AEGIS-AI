#!/bin/bash

# Test API Gateway deployment
# Usage: ./test-api-gateway.sh [dev|staging|prod]

set -e

ENVIRONMENT=${1:-dev}
NAMESPACE="verifywise-$ENVIRONMENT"

echo "Testing API Gateway in $ENVIRONMENT environment..."
echo ""

# Check if deployment exists
echo "1. Checking if API Gateway deployment exists..."
if kubectl get deployment api-gateway -n $NAMESPACE &> /dev/null; then
    echo "   ✓ Deployment exists"
else
    echo "   ✗ Deployment not found"
    exit 1
fi

# Check if service exists
echo "2. Checking if API Gateway service exists..."
if kubectl get service api-gateway -n $NAMESPACE &> /dev/null; then
    echo "   ✓ Service exists"
else
    echo "   ✗ Service not found"
    exit 1
fi

# Check if pods are running
echo "3. Checking if API Gateway pods are running..."
READY_PODS=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)
TOTAL_PODS=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[*].metadata.name}' | wc -w)

if [ $READY_PODS -gt 0 ]; then
    echo "   ✓ $READY_PODS/$TOTAL_PODS pods running"
else
    echo "   ✗ No pods running"
    kubectl get pods -n $NAMESPACE -l app=api-gateway
    exit 1
fi

# Check if ConfigMap exists
echo "4. Checking if API Gateway ConfigMap exists..."
if kubectl get configmap api-gateway-config -n $NAMESPACE &> /dev/null; then
    echo "   ✓ ConfigMap exists"
else
    echo "   ✗ ConfigMap not found"
    exit 1
fi

# Test health endpoint
echo "5. Testing health endpoint..."
POD_NAME=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')

if [ -z "$POD_NAME" ]; then
    echo "   ✗ No pod found to test"
    exit 1
fi

HEALTH_RESPONSE=$(kubectl exec -n $NAMESPACE $POD_NAME -- wget -q -O - http://localhost:80/health 2>/dev/null || echo "")

if [ "$HEALTH_RESPONSE" = "healthy" ]; then
    echo "   ✓ Health endpoint responding correctly"
else
    echo "   ✗ Health endpoint not responding correctly"
    echo "   Response: $HEALTH_RESPONSE"
    exit 1
fi


# Check NGINX configuration syntax
echo "6. Checking NGINX configuration syntax..."
CONFIG_CHECK=$(kubectl exec -n $NAMESPACE $POD_NAME -- nginx -t 2>&1 || echo "")

if echo "$CONFIG_CHECK" | grep -q "syntax is ok"; then
    echo "   ✓ NGINX configuration syntax is valid"
else
    echo "   ✗ NGINX configuration has errors"
    echo "$CONFIG_CHECK"
    exit 1
fi

# Check HPA
echo "7. Checking Horizontal Pod Autoscaler..."
if kubectl get hpa api-gateway-hpa -n $NAMESPACE &> /dev/null; then
    echo "   ✓ HPA exists"
    kubectl get hpa api-gateway-hpa -n $NAMESPACE
else
    echo "   ⚠ HPA not found (optional)"
fi

# Get service endpoint
echo ""
echo "8. Service endpoint information:"
EXTERNAL_IP=$(kubectl get service api-gateway -n $NAMESPACE -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "")

if [ -z "$EXTERNAL_IP" ]; then
    echo "   LoadBalancer IP not yet assigned"
    echo "   Use port-forward to access: kubectl port-forward -n $NAMESPACE service/api-gateway 8080:80"
else
    echo "   External IP: $EXTERNAL_IP"
    echo "   Test with: curl http://$EXTERNAL_IP/health"
fi

echo ""
echo "✓ All tests passed!"
echo ""
echo "API Gateway is deployed and healthy in $ENVIRONMENT environment"
