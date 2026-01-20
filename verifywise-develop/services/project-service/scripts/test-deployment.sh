#!/bin/bash

# Test Deployment Script for Project Service
# This script tests the deployed Project Service in Kubernetes

set -e

# Configuration
SERVICE_NAME="project-service"
NAMESPACE="verifywise"
SERVICE_PORT="3003"

echo "Testing ${SERVICE_NAME} deployment in Kubernetes..."

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed or not in PATH"
    exit 1
fi

# Check if deployment exists
echo "Checking deployment status..."
if ! kubectl get deployment $SERVICE_NAME -n $NAMESPACE &> /dev/null; then
    echo "Error: Deployment $SERVICE_NAME not found in namespace $NAMESPACE"
    exit 1
fi

# Check deployment status
READY_REPLICAS=$(kubectl get deployment $SERVICE_NAME -n $NAMESPACE -o jsonpath='{.status.readyReplicas}')
DESIRED_REPLICAS=$(kubectl get deployment $SERVICE_NAME -n $NAMESPACE -o jsonpath='{.spec.replicas}')

echo "Deployment status: $READY_REPLICAS/$DESIRED_REPLICAS replicas ready"

if [ "$READY_REPLICAS" != "$DESIRED_REPLICAS" ]; then
    echo "Warning: Not all replicas are ready"
    kubectl get pods -l app=$SERVICE_NAME -n $NAMESPACE
fi

# Test service connectivity
echo "Testing service connectivity..."
SERVICE_IP=$(kubectl get service $SERVICE_NAME -n $NAMESPACE -o jsonpath='{.spec.clusterIP}')
echo "Service IP: $SERVICE_IP"

# Port forward to test the service
echo "Setting up port forward to test the service..."
kubectl port-forward service/$SERVICE_NAME $SERVICE_PORT:$SERVICE_PORT -n $NAMESPACE &
PORT_FORWARD_PID=$!

# Wait for port forward to be ready
sleep 5

# Test health endpoint
echo "Testing health endpoint..."
if curl -f http://localhost:$SERVICE_PORT/health > /dev/null 2>&1; then
    echo "✓ Health endpoint is responding"
    HEALTH_RESPONSE=$(curl -s http://localhost:$SERVICE_PORT/health)
    echo "Health response: $HEALTH_RESPONSE"
else
    echo "✗ Health endpoint is not responding"
    HEALTH_TEST_FAILED=true
fi

# Test metrics endpoint
echo "Testing metrics endpoint..."
if curl -f http://localhost:$SERVICE_PORT/metrics > /dev/null 2>&1; then
    echo "✓ Metrics endpoint is responding"
else
    echo "✗ Metrics endpoint is not responding"
    METRICS_TEST_FAILED=true
fi

# Test API endpoints
echo "Testing API endpoints..."
if curl -f http://localhost:$SERVICE_PORT/api/projects > /dev/null 2>&1; then
    echo "✓ Projects API endpoint is responding"
else
    echo "✗ Projects API endpoint is not responding"
    API_TEST_FAILED=true
fi

# Clean up port forward
kill $PORT_FORWARD_PID 2>/dev/null || true

# Check HPA status
echo "Checking HPA status..."
if kubectl get hpa $SERVICE_NAME-hpa -n $NAMESPACE &> /dev/null; then
    kubectl get hpa $SERVICE_NAME-hpa -n $NAMESPACE
    echo "✓ HPA is configured"
else
    echo "✗ HPA is not configured"
    HPA_TEST_FAILED=true
fi

# Summary
echo ""
echo "=== Test Summary ==="
if [ -z "$HEALTH_TEST_FAILED" ] && [ -z "$METRICS_TEST_FAILED" ] && [ -z "$API_TEST_FAILED" ] && [ -z "$HPA_TEST_FAILED" ]; then
    echo "✓ All tests passed - Project Service is deployed and working correctly"
    exit 0
else
    echo "✗ Some tests failed - Please check the deployment"
    exit 1
fi