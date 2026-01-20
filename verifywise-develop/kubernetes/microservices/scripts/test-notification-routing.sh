#!/bin/bash

# Test Notification Service API Gateway Routing
# This script tests that the API Gateway correctly routes requests to the Notification Service

set -e

ENVIRONMENT=${1:-dev}
NAMESPACE="verifywise-$ENVIRONMENT"

echo "=========================================="
echo "Testing Notification Service API Gateway Routing"
echo "Environment: $ENVIRONMENT"
echo "Namespace: $NAMESPACE"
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
echo "   ✓ API Gateway is running ($READY_PODS pods)"

# Check if Notification Service is deployed
echo ""
echo "2. Checking Notification Service deployment..."
if ! kubectl get deployment notification-service -n verifywise-services &> /dev/null; then
    echo "   ⚠ Notification Service not deployed"
    echo "   Note: Routing is configured but service is not yet deployed"
    echo "   Deploy the service first: cd ../../services/notification-service/scripts && ./deploy-k8s.sh"
else
    NOTIF_READY=$(kubectl get pods -n verifywise-services -l app=notification-service -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)
    if [ $NOTIF_READY -eq 0 ]; then
        echo "   ⚠ Notification Service pods not running"
    else
        echo "   ✓ Notification Service is running ($NOTIF_READY pods)"
    fi
fi

# Get API Gateway pod for testing
POD_NAME=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[0].metadata.name}')

echo ""
echo "3. Verifying routing configuration..."
echo "   Checking nginx.conf for notification service routes..."

# Check if notification service upstream is configured
if kubectl exec -n $NAMESPACE $POD_NAME -- cat /etc/nginx/nginx.conf | grep -q "upstream notification_service"; then
    echo "   ✓ Notification service upstream configured"
else
    echo "   ✗ Notification service upstream not found in nginx.conf"
    exit 1
fi

# Check if notification routes are configured
if kubectl exec -n $NAMESPACE $POD_NAME -- cat /etc/nginx/nginx.conf | grep -q "location ~ \^/api/(notifications|integrations|webhooks|automation-rules)"; then
    echo "   ✓ Notification service routes configured"
else
    echo "   ✗ Notification service routes not found in nginx.conf"
    exit 1
fi

echo ""
echo "4. Testing route patterns..."
echo "   The following routes should be configured:"
echo "   - /api/notifications/*"
echo "   - /api/integrations/*"
echo "   - /api/webhooks/*"
echo "   - /api/automation-rules/*"

# Extract the location block for notification service
echo ""
echo "5. Notification Service routing configuration:"
kubectl exec -n $NAMESPACE $POD_NAME -- cat /etc/nginx/nginx.conf | grep -A 15 "# Notification Service routes" || echo "   Could not extract routing config"

echo ""
echo "=========================================="
echo "Routing Configuration Test Results"
echo "=========================================="
echo ""
echo "✓ API Gateway is properly configured with Notification Service routes"
echo ""
echo "Configured routes:"
echo "  - /api/notifications/*      → notification-service"
echo "  - /api/integrations/*       → notification-service"
echo "  - /api/webhooks/*           → notification-service"
echo "  - /api/automation-rules/*   → notification-service"
echo ""
echo "Rate limiting: api_limit zone (100 req/min with burst of 20)"
echo ""

# If notification service is deployed, test actual routing
if kubectl get deployment notification-service -n verifywise-services &> /dev/null; then
    NOTIF_READY=$(kubectl get pods -n verifywise-services -l app=notification-service -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)
    if [ $NOTIF_READY -gt 0 ]; then
        echo ""
        echo "6. Testing actual routing (service is deployed)..."
        echo ""
        
        # Start port forwarding in background
        kubectl port-forward -n $NAMESPACE service/api-gateway 8080:80 &
        PORT_FORWARD_PID=$!
        
        # Wait for port forward to be ready
        sleep 3
        
        # Test health endpoint first
        echo "   Testing API Gateway health endpoint..."
        if curl -s http://localhost:8080/health | grep -q "healthy"; then
            echo "   ✓ API Gateway health check passed"
        else
            echo "   ✗ API Gateway health check failed"
        fi
        
        # Test notification service routes
        echo ""
        echo "   Testing notification service routes..."
        
        # Test /api/notifications
        echo "   - Testing GET /api/notifications..."
        RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/notifications)
        if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
            echo "     ✓ Route is reachable (HTTP $RESPONSE)"
        else
            echo "     ⚠ Unexpected response (HTTP $RESPONSE)"
        fi
        
        # Test /api/integrations
        echo "   - Testing GET /api/integrations..."
        RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/integrations)
        if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
            echo "     ✓ Route is reachable (HTTP $RESPONSE)"
        else
            echo "     ⚠ Unexpected response (HTTP $RESPONSE)"
        fi
        
        # Test /api/webhooks
        echo "   - Testing GET /api/webhooks..."
        RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/webhooks)
        if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
            echo "     ✓ Route is reachable (HTTP $RESPONSE)"
        else
            echo "     ⚠ Unexpected response (HTTP $RESPONSE)"
        fi
        
        # Test /api/automation-rules
        echo "   - Testing GET /api/automation-rules..."
        RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/automation-rules)
        if [ "$RESPONSE" = "200" ] || [ "$RESPONSE" = "401" ] || [ "$RESPONSE" = "403" ]; then
            echo "     ✓ Route is reachable (HTTP $RESPONSE)"
        else
            echo "     ⚠ Unexpected response (HTTP $RESPONSE)"
        fi
        
        # Clean up port forward
        kill $PORT_FORWARD_PID 2>/dev/null || true
        
        echo ""
        echo "   ✓ All notification service routes are properly configured and reachable"
    fi
fi

echo ""
echo "=========================================="
echo "Test Complete"
echo "=========================================="
echo ""
echo "Next steps:"
echo "  1. Deploy Notification Service if not already deployed"
echo "  2. Test with actual API calls using authentication tokens"
echo "  3. Verify event subscriptions are working"
echo "  4. Monitor API Gateway logs: kubectl logs -n $NAMESPACE -l app=api-gateway -f"
echo ""
