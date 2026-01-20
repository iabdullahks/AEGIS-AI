#!/bin/bash

# Test Evaluation Service Deployment
# This script tests the deployed Evaluation Service in Kubernetes

set -e

# Configuration
SERVICE_NAME="evaluation-service"
NAMESPACE="verifywise-services"
SERVICE_PORT="8000"

echo "=========================================="
echo "Testing Evaluation Service Deployment"
echo "=========================================="
echo "Service: ${SERVICE_NAME}"
echo "Namespace: ${NAMESPACE}"
echo "=========================================="

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo "✗ kubectl not found"
    exit 1
fi

# Check if service exists
echo "Checking if service exists..."
if ! kubectl get svc ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo "✗ Service not found in namespace ${NAMESPACE}"
    exit 1
fi

echo "✓ Service exists"

# Check if pods are running
echo "Checking pod status..."
POD_COUNT=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} --field-selector=status.phase=Running -o json | jq '.items | length')

if [ "$POD_COUNT" -eq 0 ]; then
    echo "✗ No running pods found"
    kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME}
    exit 1
fi

echo "✓ Found ${POD_COUNT} running pod(s)"

# Get a pod name
POD_NAME=$(kubectl get pods -n ${NAMESPACE} -l app=${SERVICE_NAME} --field-selector=status.phase=Running -o jsonpath='{.items[0].metadata.name}')
echo "Testing pod: ${POD_NAME}"

# Test health endpoint
echo ""
echo "Testing health endpoint..."
HEALTH_RESPONSE=$(kubectl exec ${POD_NAME} -n ${NAMESPACE} -- curl -s http://localhost:${SERVICE_PORT}/health || echo "FAILED")

if [[ "$HEALTH_RESPONSE" == *"FAILED"* ]]; then
    echo "✗ Health check failed"
    exit 1
fi

echo "✓ Health check passed"
echo "Response: ${HEALTH_RESPONSE}"

# Test ready endpoint
echo ""
echo "Testing ready endpoint..."
READY_RESPONSE=$(kubectl exec ${POD_NAME} -n ${NAMESPACE} -- curl -s http://localhost:${SERVICE_PORT}/ready || echo "FAILED")

if [[ "$READY_RESPONSE" == *"FAILED"* ]]; then
    echo "✗ Ready check failed"
    exit 1
fi

echo "✓ Ready check passed"
echo "Response: ${READY_RESPONSE}"

# Test metrics endpoint
echo ""
echo "Testing metrics endpoint..."
METRICS_RESPONSE=$(kubectl exec ${POD_NAME} -n ${NAMESPACE} -- curl -s http://localhost:${SERVICE_PORT}/metrics || echo "FAILED")

if [[ "$METRICS_RESPONSE" == *"FAILED"* ]]; then
    echo "⚠ Metrics endpoint not responding (this may be expected)"
else
    echo "✓ Metrics endpoint responding"
fi

# Test root endpoint
echo ""
echo "Testing root endpoint..."
ROOT_RESPONSE=$(kubectl exec ${POD_NAME} -n ${NAMESPACE} -- curl -s http://localhost:${SERVICE_PORT}/ || echo "FAILED")

if [[ "$ROOT_RESPONSE" == *"FAILED"* ]]; then
    echo "✗ Root endpoint failed"
    exit 1
fi

echo "✓ Root endpoint passed"
echo "Response: ${ROOT_RESPONSE}"

# Check HPA status
echo ""
echo "Checking HPA status..."
kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE}

# Display recent logs
echo ""
echo "Recent logs from ${POD_NAME}:"
echo "=========================================="
kubectl logs ${POD_NAME} -n ${NAMESPACE} --tail=20

echo ""
echo "=========================================="
echo "All Tests Passed!"
echo "=========================================="
echo "Service: ${SERVICE_NAME}"
echo "Namespace: ${NAMESPACE}"
echo "Running Pods: ${POD_COUNT}"
echo ""
echo "To access the service locally:"
echo "  kubectl port-forward svc/${SERVICE_NAME} ${SERVICE_PORT}:${SERVICE_PORT} -n ${NAMESPACE}"
echo "  Then visit: http://localhost:${SERVICE_PORT}"
echo "=========================================="
