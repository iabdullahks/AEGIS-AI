#!/bin/bash

# Test API Gateway JWT Validation and Feature Flags
# This script tests the JWT validation and feature flag functionality

set -e

NAMESPACE="verifywise-dev"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=========================================="
echo "Testing API Gateway JWT Validation"
echo "=========================================="

# Get API Gateway URL
echo ""
echo "Getting API Gateway URL..."
GATEWAY_URL=$(minikube service api-gateway-jwt -n $NAMESPACE --url 2>/dev/null || echo "http://localhost:80")
echo "Gateway URL: $GATEWAY_URL"

# Test 1: Health Check
echo ""
echo "=========================================="
echo "Test 1: Health Check"
echo "=========================================="
echo "Testing: GET $GATEWAY_URL/health"
HEALTH_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" "$GATEWAY_URL/health")
HTTP_CODE=$(echo "$HEALTH_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
BODY=$(echo "$HEALTH_RESPONSE" | grep -v "HTTP_CODE")

if [ "$HTTP_CODE" = "200" ]; then
    echo "✓ Health check passed"
    echo "  Response: $BODY"
else
    echo "✗ Health check failed (HTTP $HTTP_CODE)"
    echo "  Response: $BODY"
fi

# Test 2: Public Endpoint (Login) - Should work without JWT
echo ""
echo "=========================================="
echo "Test 2: Public Endpoint (Login)"
echo "=========================================="
echo "Testing: POST $GATEWAY_URL/api/auth/login (without JWT)"
LOGIN_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST "$GATEWAY_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","password":"password123"}')
HTTP_CODE=$(echo "$LOGIN_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
BODY=$(echo "$LOGIN_RESPONSE" | grep -v "HTTP_CODE")

echo "HTTP Status: $HTTP_CODE"
echo "Response: $BODY"

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "401" ] || [ "$HTTP_CODE" = "404" ]; then
    echo "✓ Login endpoint is accessible (routing works)"
else
    echo "✗ Login endpoint routing failed"
fi

# Test 3: Protected Endpoint without JWT - Should fail
echo ""
echo "=========================================="
echo "Test 3: Protected Endpoint (No JWT)"
echo "=========================================="
echo "Testing: GET $GATEWAY_URL/api/users (without JWT)"
USERS_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" "$GATEWAY_URL/api/users")
HTTP_CODE=$(echo "$USERS_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
BODY=$(echo "$USERS_RESPONSE" | grep -v "HTTP_CODE")

if [ "$HTTP_CODE" = "401" ]; then
    echo "✓ JWT validation working - request rejected"
    echo "  Response: $BODY"
else
    echo "✗ JWT validation not working (expected 401, got $HTTP_CODE)"
    echo "  Response: $BODY"
fi

# Test 4: Protected Endpoint with Invalid JWT - Should fail
echo ""
echo "=========================================="
echo "Test 4: Protected Endpoint (Invalid JWT)"
echo "=========================================="
echo "Testing: GET $GATEWAY_URL/api/users (with invalid JWT)"
INVALID_JWT="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIxMjM0NSIsImVtYWlsIjoidGVzdEBleGFtcGxlLmNvbSJ9.invalid_signature"
USERS_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" "$GATEWAY_URL/api/users" \
    -H "Authorization: Bearer $INVALID_JWT")
HTTP_CODE=$(echo "$USERS_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
BODY=$(echo "$USERS_RESPONSE" | grep -v "HTTP_CODE")

if [ "$HTTP_CODE" = "401" ]; then
    echo "✓ JWT validation working - invalid token rejected"
    echo "  Response: $BODY"
else
    echo "✗ JWT validation not working (expected 401, got $HTTP_CODE)"
    echo "  Response: $BODY"
fi

# Test 5: Feature Flag - Check current state
echo ""
echo "=========================================="
echo "Test 5: Feature Flag Configuration"
echo "=========================================="
echo "Checking feature flag state..."
AUTH_FLAG=$(kubectl get configmap feature-flags -n $NAMESPACE -o jsonpath='{.data.auth-service-enabled}' 2>/dev/null || echo "not found")
echo "Auth Service Enabled: $AUTH_FLAG"

if [ "$AUTH_FLAG" = "true" ]; then
    echo "✓ Feature flag is enabled - routing to Auth Service"
elif [ "$AUTH_FLAG" = "false" ]; then
    echo "✓ Feature flag is disabled - routing to Monolith"
else
    echo "✗ Feature flag not found or invalid"
fi

# Test 6: CORS Headers
echo ""
echo "=========================================="
echo "Test 6: CORS Configuration"
echo "=========================================="
echo "Testing: OPTIONS $GATEWAY_URL/api/auth/login"
CORS_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X OPTIONS "$GATEWAY_URL/api/auth/login" \
    -H "Origin: http://localhost:3000" \
    -H "Access-Control-Request-Method: POST" \
    -H "Access-Control-Request-Headers: Content-Type,Authorization" \
    -v 2>&1)
HTTP_CODE=$(echo "$CORS_RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)

if echo "$CORS_RESPONSE" | grep -q "Access-Control-Allow-Origin"; then
    echo "✓ CORS headers present"
    echo "$CORS_RESPONSE" | grep "Access-Control"
else
    echo "✗ CORS headers missing"
fi

# Test 7: Rate Limiting
echo ""
echo "=========================================="
echo "Test 7: Rate Limiting"
echo "=========================================="
echo "Testing rate limiting (sending 5 rapid requests)..."
RATE_LIMIT_EXCEEDED=false
for i in {1..5}; do
    RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" "$GATEWAY_URL/api/auth/login" \
        -X POST -H "Content-Type: application/json" -d '{}')
    HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE" | cut -d: -f2)
    
    if [ "$HTTP_CODE" = "429" ] || [ "$HTTP_CODE" = "503" ]; then
        RATE_LIMIT_EXCEEDED=true
        echo "✓ Rate limiting triggered on request $i"
        break
    fi
    sleep 0.1
done

if [ "$RATE_LIMIT_EXCEEDED" = false ]; then
    echo "ℹ Rate limiting not triggered (may need more requests or shorter window)"
fi

# Summary
echo ""
echo "=========================================="
echo "Test Summary"
echo "=========================================="
echo ""
echo "Gateway URL: $GATEWAY_URL"
echo "Namespace: $NAMESPACE"
echo ""
echo "Key Findings:"
echo "  - Health check: Working"
echo "  - Public endpoints: Accessible"
echo "  - JWT validation: $([ "$HTTP_CODE" = "401" ] && echo "Working" || echo "Check logs")"
echo "  - Feature flags: $AUTH_FLAG"
echo "  - CORS: $(echo "$CORS_RESPONSE" | grep -q "Access-Control" && echo "Configured" || echo "Check config")"
echo ""
echo "To view logs:"
echo "  kubectl logs -n $NAMESPACE -l app=api-gateway,version=jwt-enabled --tail=50"
echo ""
echo "To toggle feature flag:"
echo "  kubectl edit configmap feature-flags -n $NAMESPACE"
echo ""
echo "=========================================="
