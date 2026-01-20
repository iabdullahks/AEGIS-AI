#!/bin/bash

# Test Model Service Kubernetes deployment
# Usage: ./scripts/test-deployment.sh [namespace]

set -e

# Configuration
NAMESPACE="${1:-verifywise}"
SERVICE_NAME="model-service"
TIMEOUT=300  # 5 minutes

echo "=========================================="
echo "Testing Model Service Deployment"
echo "=========================================="
echo "Namespace: ${NAMESPACE}"
echo "Service: ${SERVICE_NAME}"
echo "=========================================="

# Check if namespace exists
echo "Checking namespace..."
if ! kubectl get namespace ${NAMESPACE} &> /dev/null; then
    echo "Error: Namespace ${NAMESPACE} does not exist"
    exit 1
fi

# Check deployment exists
echo "Checking deployment..."
if ! kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo "Error: Deployment ${SERVICE_NAME} not found in namespace ${NAMESPACE}"
    exit 1
fi

# Check deployment status
echo "Checking deployment status..."
READY_REPLICAS=$(kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.status.readyReplicas}')
DESIRED_REPLICAS=$(kubectl get deployment ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.replicas}')

echo "Ready replicas: ${READY_REPLICAS}/${DESIRED_REPLICAS}"

if [ "${READY_REPLICAS}" != "${DESIRED_REPLICAS}" ]; then
    echo "Warning: Not all replicas are ready"
fi

# Check pods
echo ""
echo "Checking pods..."
kubectl get pods -l app=${SERVICE_NAME} -n ${NAMESPACE}

# Check if any pods are running
RUNNING_PODS=$(kubectl get pods -l app=${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)

if [ ${RUNNING_PODS} -eq 0 ]; then
    echo "Error: No running pods found"
    exit 1
fi

echo "Running pods: ${RUNNING_PODS}"

# Check service
echo ""
echo "Checking service..."
if ! kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} &> /dev/null; then
    echo "Error: Service ${SERVICE_NAME} not found"
    exit 1
fi

kubectl get service ${SERVICE_NAME} -n ${NAMESPACE}

# Get service endpoint
SERVICE_IP=$(kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.clusterIP}')
SERVICE_PORT=$(kubectl get service ${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.spec.ports[0].port}')

echo ""
echo "Service endpoint: ${SERVICE_IP}:${SERVICE_PORT}"

# Test health endpoints
echo ""
echo "Testing health endpoints..."

# Get a pod name
POD_NAME=$(kubectl get pods -l app=${SERVICE_NAME} -n ${NAMESPACE} -o jsonpath='{.items[0].metadata.name}')

if [ -z "${POD_NAME}" ]; then
    echo "Error: No pods found"
    exit 1
fi

echo "Using pod: ${POD_NAME}"

# Test liveness endpoint
echo "Testing liveness endpoint..."
if kubectl exec ${POD_NAME} -n ${NAMESPACE} -- wget -q -O- http://localhost:3003/api/health/live &> /dev/null; then
    echo "✓ Liveness check passed"
else
    echo "✗ Liveness check failed"
    exit 1
fi

# Test readiness endpoint
echo "Testing readiness endpoint..."
if kubectl exec ${POD_NAME} -n ${NAMESPACE} -- wget -q -O- http://localhost:3003/api/health/ready &> /dev/null; then
    echo "✓ Readiness check passed"
else
    echo "✗ Readiness check failed"
    exit 1
fi

# Test general health endpoint
echo "Testing general health endpoint..."
HEALTH_RESPONSE=$(kubectl exec ${POD_NAME} -n ${NAMESPACE} -- wget -q -O- http://localhost:3003/api/health)
echo "Health response: ${HEALTH_RESPONSE}"

# Check HPA
echo ""
echo "Checking HorizontalPodAutoscaler..."
if kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE} &> /dev/null; then
    kubectl get hpa ${SERVICE_NAME}-hpa -n ${NAMESPACE}
else
    echo "Warning: HPA not found"
fi

# Check logs for errors
echo ""
echo "Checking recent logs for errors..."
kubectl logs ${POD_NAME} -n ${NAMESPACE} --tail=50 | grep -i error || echo "No errors found in recent logs"

# Check events
echo ""
echo "Checking recent events..."
kubectl get events -n ${NAMESPACE} --field-selector involvedObject.name=${SERVICE_NAME} --sort-by='.lastTimestamp' | tail -10

echo ""
echo "=========================================="
echo "Deployment Test Summary"
echo "=========================================="
echo "✓ Namespace exists"
echo "✓ Deployment exists"
echo "✓ Pods are running (${RUNNING_PODS})"
echo "✓ Service exists"
echo "✓ Health checks passed"
echo "=========================================="
echo "Model Service deployment is healthy!"
echo "=========================================="
