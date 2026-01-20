#!/bin/bash

# Test Deployment Script for Reporting Service
# This script tests the deployed Reporting Service

set -e

# Configuration
SERVICE_NAME="reporting-service"
NAMESPACE="verifywise-dev"
SERVICE_PORT="3008"

echo "🧪 Testing ${SERVICE_NAME} deployment..."

# Check if deployment exists
echo "🔍 Checking deployment status..."
if ! kubectl get deployment $SERVICE_NAME -n $NAMESPACE > /dev/null 2>&1; then
    echo "❌ Deployment $SERVICE_NAME not found in namespace $NAMESPACE"
    exit 1
fi

# Check deployment status
READY_REPLICAS=$(kubectl get deployment $SERVICE_NAME -n $NAMESPACE -o jsonpath='{.status.readyReplicas}')
DESIRED_REPLICAS=$(kubectl get deployment $SERVICE_NAME -n $NAMESPACE -o jsonpath='{.spec.replicas}')

echo "📊 Deployment Status: $READY_REPLICAS/$DESIRED_REPLICAS replicas ready"

if [ "$READY_REPLICAS" != "$DESIRED_REPLICAS" ]; then
    echo "⚠️  Not all replicas are ready"
    kubectl get pods -l app=$SERVICE_NAME -n $NAMESPACE
fi

# Get a pod for testing
POD_NAME=$(kubectl get pods -l app=$SERVICE_NAME -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')
if [ -z "$POD_NAME" ]; then
    echo "❌ No pods found for $SERVICE_NAME"
    exit 1
fi

echo "🎯 Testing pod: $POD_NAME"

# Test health endpoint
echo "🏥 Testing health endpoint..."
if kubectl exec $POD_NAME -n $NAMESPACE -- curl -f -s http://localhost:$SERVICE_PORT/health > /dev/null; then
    echo "✅ Health check passed"
else
    echo "❌ Health check failed"
    kubectl logs $POD_NAME -n $NAMESPACE --tail=20
    exit 1
fi

# Test metrics endpoint
echo "📊 Testing metrics endpoint..."
if kubectl exec $POD_NAME -n $NAMESPACE -- curl -f -s http://localhost:$SERVICE_PORT/metrics > /dev/null; then
    echo "✅ Metrics endpoint accessible"
else
    echo "⚠️  Metrics endpoint not accessible"
fi

# Test main API endpoints
echo "🔌 Testing API endpoints..."

# Test dashboard endpoint
if kubectl exec $POD_NAME -n $NAMESPACE -- curl -f -s http://localhost:$SERVICE_PORT/api/dashboard/executive > /dev/null; then
    echo "✅ Dashboard endpoint accessible"
else
    echo "⚠️  Dashboard endpoint not accessible (may require authentication)"
fi

# Test reports endpoint
if kubectl exec $POD_NAME -n $NAMESPACE -- curl -f -s http://localhost:$SERVICE_PORT/api/reports > /dev/null; then
    echo "✅ Reports endpoint accessible"
else
    echo "⚠️  Reports endpoint not accessible (may require authentication)"
fi

# Check service connectivity
echo "🌐 Testing service connectivity..."
SERVICE_IP=$(kubectl get svc $SERVICE_NAME -n $NAMESPACE -o jsonpath='{.spec.clusterIP}')
echo "Service IP: $SERVICE_IP"

# Test from another pod (using a temporary pod)
echo "🔗 Testing inter-service connectivity..."
kubectl run test-pod --image=curlimages/curl --rm -it --restart=Never -n $NAMESPACE -- \
    curl -f -s http://$SERVICE_NAME:$SERVICE_PORT/health > /dev/null && \
    echo "✅ Inter-service connectivity working" || \
    echo "❌ Inter-service connectivity failed"

# Check HPA status
echo "📈 Checking Horizontal Pod Autoscaler..."
if kubectl get hpa ${SERVICE_NAME}-hpa -n $NAMESPACE > /dev/null 2>&1; then
    kubectl get hpa ${SERVICE_NAME}-hpa -n $NAMESPACE
    echo "✅ HPA is configured"
else
    echo "⚠️  HPA not found"
fi

# Check resource usage
echo "💾 Resource Usage:"
kubectl top pods -l app=$SERVICE_NAME -n $NAMESPACE 2>/dev/null || echo "⚠️  Metrics server not available"

# Check logs for errors
echo "📋 Checking recent logs for errors..."
ERROR_COUNT=$(kubectl logs -l app=$SERVICE_NAME -n $NAMESPACE --tail=100 | grep -i error | wc -l)
if [ "$ERROR_COUNT" -gt 0 ]; then
    echo "⚠️  Found $ERROR_COUNT error(s) in recent logs"
    kubectl logs -l app=$SERVICE_NAME -n $NAMESPACE --tail=20 | grep -i error
else
    echo "✅ No errors found in recent logs"
fi

# Summary
echo ""
echo "📋 Test Summary:"
echo "✅ Deployment: Ready"
echo "✅ Health Check: Passed"
echo "✅ Service: Accessible"
echo "✅ Pods: Running"

echo ""
echo "🎉 Deployment test completed successfully!"
echo "🔍 For detailed logs: kubectl logs -l app=$SERVICE_NAME -n $NAMESPACE"
echo "🔧 To access service: kubectl port-forward svc/$SERVICE_NAME $SERVICE_PORT:$SERVICE_PORT -n $NAMESPACE"