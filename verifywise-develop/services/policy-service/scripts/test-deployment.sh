#!/bin/bash

# Test Policy Service Kubernetes deployment
# Usage: ./scripts/test-deployment.sh

set -e

NAMESPACE="verifywise"
SERVICE_NAME="policy-service"

echo "=========================================="
echo "Testing Policy Service Deployment"
echo "=========================================="

# Check if namespace exists
echo "Checking namespace..."
if ! kubectl get namespace ${NAMESPACE} &> /dev/null; then
    echo "❌ Namespace ${NAMESPACE} does not exist"
    exit 1
fi
echo "✅ Namespace exists"

# Check deployment
echo ""
echo "Checking deployment..."
if ! kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo "❌ Deployment ${SERVICE_NAME} does not exist"
    exit 1
fi

DESIRED=$(kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.replicas}')
READY=$(kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.status.readyReplicas}')

if [ "${READY}" != "${DESIRED}" ]; then
    echo "❌ Deployment not ready: ${READY}/${DESIRED} replicas"
    exit 1
fi
echo "✅ Deployment ready: ${READY}/${DESIRED} replicas"

# Check service
echo ""
echo "Checking service..."
if ! kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo "❌ Service ${SERVICE_NAME} does not exist"
    exit 1
fi
echo "✅ Service exists"

# Check HPA
echo ""
echo "Checking HPA..."
if ! kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE} &> /dev/null; then
    echo "❌ HPA ${SERVICE_NAME}-hpa does not exist"
    exit 1
fi
echo "✅ HPA exists"

# Check pods
echo ""
echo "Checking pods..."
PODS=$(kubectl get pods -l app=${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.items[*].metadata.name}')
if [ -z "${PODS}" ]; then
    echo "❌ No pods found"
    exit 1
fi

for POD in ${PODS}; do
    STATUS=$(kubectl get pod ${POD} -n ${NAMESPACE} -o jsonpath='{.status.phase}')
    if [ "${STATUS}" != "Running" ]; then
        echo "❌ Pod ${POD} is not running: ${STATUS}"
        exit 1
    fi
    echo "✅ Pod ${POD} is running"
done

# Test health endpoint
echo ""
echo "Testing health endpoint..."
POD=$(echo ${PODS} | awk '{print $1}')
if kubectl exec ${POD} -n ${NAMESPACE} -- wget -q -O- http://localhost:3000/health &> /dev/null; then
    echo "✅ Health endpoint responding"
else
    echo "❌ Health endpoint not responding"
    exit 1
fi

# Check logs for errors
echo ""
echo "Checking logs for errors..."
ERRORS=$(kubectl logs -l app=${SERVICE_NAME} -n ${NAMESPACE} --tail=100 | grep -i "error" | wc -l)
if [ ${ERRORS} -gt 0 ]; then
    echo "⚠️  Found ${ERRORS} error messages in logs"
    echo "Recent errors:"
    kubectl logs -l app=${SERVICE_NAME} -n ${NAMESPACE} --tail=100 | grep -i "error" | tail -5
else
    echo "✅ No errors in recent logs"
fi

# Display resource usage
echo ""
echo "=========================================="
echo "Resource Usage:"
kubectl top pods -l app=${SERVICE_NAME} -n ${NAMESPACE} 2>/dev/null || echo "Metrics not available (metrics-server may not be installed)"

echo ""
echo "=========================================="
echo "✅ All deployment tests passed!"
echo "=========================================="
