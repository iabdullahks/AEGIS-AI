#!/bin/bash

# Run API Gateway Integration Tests
# Usage: ./run-tests.sh [dev|staging|prod] [test-pattern]

set -e

ENVIRONMENT=${1:-dev}
TEST_PATTERN=${2:-""}
NAMESPACE="verifywise-$ENVIRONMENT"

echo "=========================================="
echo "API Gateway Integration Tests"
echo "Environment: $ENVIRONMENT"
echo "=========================================="
echo ""

# Check if API Gateway is deployed
echo "1. Checking API Gateway deployment..."
if ! kubectl get deployment api-gateway -n $NAMESPACE &> /dev/null; then
    echo "   ✗ API Gateway not deployed in $NAMESPACE"
    echo "   Please deploy the API Gateway first:"
    echo "   cd ../scripts && ./deploy-api-gateway.sh $ENVIRONMENT"
    exit 1
fi

READY_PODS=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)
if [ $READY_PODS -eq 0 ]; then
    echo "   ✗ No API Gateway pods are running"
    kubectl get pods -n $NAMESPACE -l app=api-gateway
    exit 1
fi

echo "   ✓ API Gateway is deployed and running ($READY_PODS pods)"
echo ""

# Check if dependencies are installed
echo "2. Checking test dependencies..."
if [ ! -d "node_modules" ]; then
    echo "   Installing dependencies..."
    npm install
else
    echo "   ✓ Dependencies already installed"
fi
echo ""

# Setup port forwarding
echo "3. Setting up port forwarding..."
PORT=8080

# Kill any existing port-forward on this port
lsof -ti:$PORT | xargs kill -9 2>/dev/null || true

# Start port forwarding in background
kubectl port-forward -n $NAMESPACE service/api-gateway $PORT:80 &
PORT_FORWARD_PID=$!

# Wait for port-forward to be ready
echo "   Waiting for port-forward to be ready..."
sleep 3

# Check if port-forward is working
if ! curl -s http://localhost:$PORT/health > /dev/null 2>&1; then
    echo "   ✗ Port-forward failed to start"
    kill $PORT_FORWARD_PID 2>/dev/null || true
    exit 1
fi

echo "   ✓ Port-forward active on localhost:$PORT"
echo ""

# Cleanup function
cleanup() {
    echo ""
    echo "Cleaning up..."
    kill $PORT_FORWARD_PID 2>/dev/null || true
    echo "✓ Port-forward stopped"
}

# Register cleanup on exit
trap cleanup EXIT

# Run tests
echo "4. Running integration tests..."
echo ""

export GATEWAY_URL="http://localhost:$PORT"

if [ -z "$TEST_PATTERN" ]; then
    npm test
else
    npm test -- --testNamePattern="$TEST_PATTERN"
fi

echo ""
echo "=========================================="
echo "✓ Tests completed successfully!"
echo "=========================================="
