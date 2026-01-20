#!/bin/bash

# Validate Auth Service - Task 18 Checkpoint
# This script performs comprehensive validation of the Auth Service

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
SERVICE_NAME="auth-service"
NAMESPACE="${NAMESPACE:-verifywise-services}"
SERVICE_PORT="${SERVICE_PORT:-3001}"
BASE_URL="http://localhost:${SERVICE_PORT}"

# Test results tracking
TESTS_PASSED=0
TESTS_FAILED=0
TESTS_TOTAL=0

# Function to print test header
print_test_header() {
    echo ""
    echo -e "${CYAN}========================================${NC}"
    echo -e "${CYAN}$1${NC}"
    echo -e "${CYAN}========================================${NC}"
    echo ""
}

# Function to print test result
print_test_result() {
    TESTS_TOTAL=$((TESTS_TOTAL + 1))
    if [ "$1" = "pass" ]; then
        echo -e "${GREEN}✓ $2${NC}"
        TESTS_PASSED=$((TESTS_PASSED + 1))
    else
        echo -e "${RED}✗ $2${NC}"
        TESTS_FAILED=$((TESTS_FAILED + 1))
        if [ -n "$3" ]; then
            echo -e "${RED}  Error: $3${NC}"
        fi
    fi
}

# Function to check if service is accessible
check_service_accessible() {
    if curl -s -f "$BASE_URL/health" > /dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Function to wait for service
wait_for_service() {
    echo -e "${YELLOW}Waiting for service to be ready...${NC}"
    local max_attempts=30
    local attempt=0
    
    while [ $attempt -lt $max_attempts ]; do
        if check_service_accessible; then
            echo -e "${GREEN}Service is ready!${NC}"
            return 0
        fi
        attempt=$((attempt + 1))
        echo -n "."
        sleep 2
    done
    
    echo ""
    echo -e "${RED}Service did not become ready in time${NC}"
    return 1
}

# Main validation
print_test_header "Auth Service Validation - Task 18 Checkpoint"

echo -e "${BLUE}Configuration:${NC}"
echo "  Service: $SERVICE_NAME"
echo "  Namespace: $NAMESPACE"
echo "  Base URL: $BASE_URL"
echo ""

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

# Check if curl is available
if ! command -v curl &> /dev/null; then
    echo -e "${RED}Error: curl is not installed${NC}"
    exit 1
fi

# Check if jq is available
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}Warning: jq is not installed. Some tests may be limited.${NC}"
    JQ_AVAILABLE=false
else
    JQ_AVAILABLE=true
fi

# ============================================
# Test 1: Service Health and Deployment
# ============================================
print_test_header "Test 1: Service Health and Deployment"

# Check if deployment exists
if kubectl get deployment "$SERVICE_NAME" -n "$NAMESPACE" &> /dev/null; then
    print_test_result "pass" "Deployment exists"
    
    # Check pod status
    READY_PODS=$(kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME" --field-selector=status.phase=Running -o json | jq '.items | length' 2>/dev/null || echo "0")
    if [ "$READY_PODS" -gt 0 ]; then
        print_test_result "pass" "Pods are running ($READY_PODS pod(s))"
    else
        print_test_result "fail" "No pods are running"
    fi
else
    print_test_result "fail" "Deployment does not exist"
fi

# Check if service exists
if kubectl get service "$SERVICE_NAME" -n "$NAMESPACE" &> /dev/null; then
    print_test_result "pass" "Kubernetes service exists"
else
    print_test_result "fail" "Kubernetes service does not exist"
fi

# Set up port forwarding
echo ""
echo -e "${YELLOW}Setting up port forwarding...${NC}"
kubectl port-forward -n "$NAMESPACE" service/"$SERVICE_NAME" "$SERVICE_PORT:3001" > /dev/null 2>&1 &
PORT_FORWARD_PID=$!

# Ensure port forward is killed on exit
trap "kill $PORT_FORWARD_PID 2>/dev/null || true" EXIT

# Wait for port forward to be ready
sleep 3

# Wait for service to be accessible
if wait_for_service; then
    print_test_result "pass" "Service is accessible via port forward"
else
    print_test_result "fail" "Service is not accessible"
    echo -e "${RED}Cannot continue with API tests${NC}"
    exit 1
fi

# ============================================
# Test 2: Health Check Endpoints
# ============================================
print_test_header "Test 2: Health Check Endpoints"

# Test /health endpoint
HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_URL/health" 2>/dev/null || echo "000")
HEALTH_CODE=$(echo "$HEALTH_RESPONSE" | tail -n1)
HEALTH_BODY=$(echo "$HEALTH_RESPONSE" | head -n-1)

if [ "$HEALTH_CODE" = "200" ]; then
    print_test_result "pass" "Health endpoint returns 200 OK"
    if [ "$JQ_AVAILABLE" = true ]; then
        STATUS=$(echo "$HEALTH_BODY" | jq -r '.status' 2>/dev/null || echo "unknown")
        if [ "$STATUS" = "ok" ] || [ "$STATUS" = "healthy" ]; then
            print_test_result "pass" "Health status is healthy"
        else
            print_test_result "fail" "Health status is not healthy: $STATUS"
        fi
    fi
else
    print_test_result "fail" "Health endpoint failed (HTTP $HEALTH_CODE)"
fi

# Test /ready endpoint
READY_RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_URL/ready" 2>/dev/null || echo "000")
READY_CODE=$(echo "$READY_RESPONSE" | tail -n1)

if [ "$READY_CODE" = "200" ]; then
    print_test_result "pass" "Readiness endpoint returns 200 OK"
else
    print_test_result "fail" "Readiness endpoint failed (HTTP $READY_CODE)"
fi

# ============================================
# Test 3: User Registration Flow
# ============================================
print_test_header "Test 3: User Registration Flow"

# Generate unique test user
TIMESTAMP=$(date +%s)
TEST_EMAIL="test-user-${TIMESTAMP}@example.com"
TEST_PASSWORD="TestPassword123!"
TEST_FIRSTNAME="Test"
TEST_LASTNAME="User"

echo -e "${BLUE}Registering test user: $TEST_EMAIL${NC}"

REGISTER_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/register" \
    -H "Content-Type: application/json" \
    -d "{
        \"email\": \"$TEST_EMAIL\",
        \"password\": \"$TEST_PASSWORD\",
        \"firstName\": \"$TEST_FIRSTNAME\",
        \"lastName\": \"$TEST_LASTNAME\"
    }" 2>/dev/null || echo "000")

REGISTER_CODE=$(echo "$REGISTER_RESPONSE" | tail -n1)
REGISTER_BODY=$(echo "$REGISTER_RESPONSE" | head -n-1)

if [ "$REGISTER_CODE" = "201" ] || [ "$REGISTER_CODE" = "200" ]; then
    print_test_result "pass" "User registration successful (HTTP $REGISTER_CODE)"
    
    if [ "$JQ_AVAILABLE" = true ]; then
        USER_ID=$(echo "$REGISTER_BODY" | jq -r '.user.id // .id // empty' 2>/dev/null)
        if [ -n "$USER_ID" ]; then
            print_test_result "pass" "User ID returned: $USER_ID"
        fi
        
        # Check if token is returned
        ACCESS_TOKEN=$(echo "$REGISTER_BODY" | jq -r '.accessToken // .token // empty' 2>/dev/null)
        if [ -n "$ACCESS_TOKEN" ]; then
            print_test_result "pass" "Access token returned on registration"
        fi
    fi
else
    print_test_result "fail" "User registration failed (HTTP $REGISTER_CODE)" "$REGISTER_BODY"
fi

# ============================================
# Test 4: Login Flow with JWT Tokens
# ============================================
print_test_header "Test 4: Login Flow with JWT Tokens"

echo -e "${BLUE}Logging in with: $TEST_EMAIL${NC}"

LOGIN_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{
        \"email\": \"$TEST_EMAIL\",
        \"password\": \"$TEST_PASSWORD\"
    }" 2>/dev/null || echo "000")

LOGIN_CODE=$(echo "$LOGIN_RESPONSE" | tail -n1)
LOGIN_BODY=$(echo "$LOGIN_RESPONSE" | head -n-1)

if [ "$LOGIN_CODE" = "200" ]; then
    print_test_result "pass" "Login successful (HTTP 200)"
    
    if [ "$JQ_AVAILABLE" = true ]; then
        ACCESS_TOKEN=$(echo "$LOGIN_BODY" | jq -r '.accessToken // .token // empty' 2>/dev/null)
        REFRESH_TOKEN=$(echo "$LOGIN_BODY" | jq -r '.refreshToken // empty' 2>/dev/null)
        
        if [ -n "$ACCESS_TOKEN" ]; then
            print_test_result "pass" "Access token returned"
            
            # Validate JWT token format (should have 3 parts separated by dots)
            TOKEN_PARTS=$(echo "$ACCESS_TOKEN" | tr '.' '\n' | wc -l)
            if [ "$TOKEN_PARTS" -eq 3 ]; then
                print_test_result "pass" "JWT token has valid format"
            else
                print_test_result "fail" "JWT token has invalid format"
            fi
        else
            print_test_result "fail" "No access token returned"
        fi
        
        if [ -n "$REFRESH_TOKEN" ]; then
            print_test_result "pass" "Refresh token returned"
        fi
    fi
else
    print_test_result "fail" "Login failed (HTTP $LOGIN_CODE)" "$LOGIN_BODY"
fi

# Test authenticated request
if [ -n "$ACCESS_TOKEN" ]; then
    echo ""
    echo -e "${BLUE}Testing authenticated request...${NC}"
    
    AUTH_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/users" \
        -H "Authorization: Bearer $ACCESS_TOKEN" 2>/dev/null || echo "000")
    
    AUTH_CODE=$(echo "$AUTH_RESPONSE" | tail -n1)
    
    if [ "$AUTH_CODE" = "200" ]; then
        print_test_result "pass" "Authenticated request successful"
    else
        print_test_result "fail" "Authenticated request failed (HTTP $AUTH_CODE)"
    fi
fi

# Test token refresh
if [ -n "$REFRESH_TOKEN" ]; then
    echo ""
    echo -e "${BLUE}Testing token refresh...${NC}"
    
    REFRESH_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/refresh" \
        -H "Content-Type: application/json" \
        -d "{\"refreshToken\": \"$REFRESH_TOKEN\"}" 2>/dev/null || echo "000")
    
    REFRESH_CODE=$(echo "$REFRESH_RESPONSE" | tail -n1)
    
    if [ "$REFRESH_CODE" = "200" ]; then
        print_test_result "pass" "Token refresh successful"
    else
        print_test_result "fail" "Token refresh failed (HTTP $REFRESH_CODE)"
    fi
fi

# ============================================
# Test 5: OAuth2 Flows
# ============================================
print_test_header "Test 5: OAuth2 Flows"

echo -e "${YELLOW}Note: OAuth2 flows require valid credentials and cannot be fully automated${NC}"
echo -e "${YELLOW}Testing OAuth2 endpoint availability...${NC}"
echo ""

# Test Google OAuth2 endpoint
GOOGLE_OAUTH_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/oauth/google" \
    -H "Content-Type: application/json" \
    -d "{\"code\": \"test-code\"}" 2>/dev/null || echo "000")

GOOGLE_OAUTH_CODE=$(echo "$GOOGLE_OAUTH_RESPONSE" | tail -n1)

if [ "$GOOGLE_OAUTH_CODE" = "400" ] || [ "$GOOGLE_OAUTH_CODE" = "401" ]; then
    print_test_result "pass" "Google OAuth2 endpoint is available (returns expected error for invalid code)"
elif [ "$GOOGLE_OAUTH_CODE" = "404" ]; then
    print_test_result "fail" "Google OAuth2 endpoint not found"
else
    print_test_result "pass" "Google OAuth2 endpoint is available (HTTP $GOOGLE_OAUTH_CODE)"
fi

# Test Microsoft OAuth2 endpoint
MS_OAUTH_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/oauth/microsoft" \
    -H "Content-Type: application/json" \
    -d "{\"code\": \"test-code\"}" 2>/dev/null || echo "000")

MS_OAUTH_CODE=$(echo "$MS_OAUTH_RESPONSE" | tail -n1)

if [ "$MS_OAUTH_CODE" = "400" ] || [ "$MS_OAUTH_CODE" = "401" ]; then
    print_test_result "pass" "Microsoft OAuth2 endpoint is available (returns expected error for invalid code)"
elif [ "$MS_OAUTH_CODE" = "404" ]; then
    print_test_result "fail" "Microsoft OAuth2 endpoint not found"
else
    print_test_result "pass" "Microsoft OAuth2 endpoint is available (HTTP $MS_OAUTH_CODE)"
fi

# ============================================
# Test 6: Role Assignment and Permissions
# ============================================
print_test_header "Test 6: Role Assignment and Permissions"

if [ -n "$USER_ID" ] && [ -n "$ACCESS_TOKEN" ]; then
    echo -e "${BLUE}Testing role management for user: $USER_ID${NC}"
    
    # Get user roles
    ROLES_RESPONSE=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/api/users/$USER_ID/roles" \
        -H "Authorization: Bearer $ACCESS_TOKEN" 2>/dev/null || echo "000")
    
    ROLES_CODE=$(echo "$ROLES_RESPONSE" | tail -n1)
    
    if [ "$ROLES_CODE" = "200" ]; then
        print_test_result "pass" "Get user roles endpoint works"
    else
        print_test_result "fail" "Get user roles failed (HTTP $ROLES_CODE)"
    fi
    
    # Test role assignment endpoint (may fail due to permissions)
    ASSIGN_ROLE_RESPONSE=$(curl -s -w "\n%{http_code}" -X PUT "$BASE_URL/api/users/$USER_ID/roles" \
        -H "Authorization: Bearer $ACCESS_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"roles\": [\"user\"]}" 2>/dev/null || echo "000")
    
    ASSIGN_ROLE_CODE=$(echo "$ASSIGN_ROLE_RESPONSE" | tail -n1)
    
    if [ "$ASSIGN_ROLE_CODE" = "200" ] || [ "$ASSIGN_ROLE_CODE" = "403" ]; then
        print_test_result "pass" "Role assignment endpoint is available"
    else
        print_test_result "fail" "Role assignment endpoint failed (HTTP $ASSIGN_ROLE_CODE)"
    fi
else
    print_test_result "fail" "Cannot test role management (missing user ID or token)"
fi

# ============================================
# Test 7: Event Publishing
# ============================================
print_test_header "Test 7: Event Publishing"

echo -e "${YELLOW}Checking if event bus integration is configured...${NC}"

# Check if RabbitMQ is accessible from the pod
POD_NAME=$(kubectl get pods -n "$NAMESPACE" -l app="$SERVICE_NAME" -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$POD_NAME" ]; then
    print_test_result "pass" "Found auth service pod: $POD_NAME"
    
    # Check environment variables for event bus configuration
    EVENT_BUS_ENABLED=$(kubectl exec -n "$NAMESPACE" "$POD_NAME" -- printenv EVENT_BUS_ENABLED 2>/dev/null || echo "false")
    
    if [ "$EVENT_BUS_ENABLED" = "true" ]; then
        print_test_result "pass" "Event bus integration is enabled"
        
        # Check if RabbitMQ host is configured
        RABBITMQ_HOST=$(kubectl exec -n "$NAMESPACE" "$POD_NAME" -- printenv RABBITMQ_HOST 2>/dev/null || echo "")
        if [ -n "$RABBITMQ_HOST" ]; then
            print_test_result "pass" "RabbitMQ host is configured: $RABBITMQ_HOST"
        else
            print_test_result "fail" "RabbitMQ host is not configured"
        fi
    else
        print_test_result "fail" "Event bus integration is not enabled"
    fi
    
    # Check logs for event publishing
    echo ""
    echo -e "${BLUE}Checking logs for event publishing...${NC}"
    EVENT_LOGS=$(kubectl logs -n "$NAMESPACE" "$POD_NAME" --tail=100 2>/dev/null | grep -i "event\|published\|rabbitmq" | head -5 || echo "")
    
    if [ -n "$EVENT_LOGS" ]; then
        print_test_result "pass" "Found event-related log entries"
        echo -e "${CYAN}Recent event logs:${NC}"
        echo "$EVENT_LOGS"
    else
        echo -e "${YELLOW}No event-related logs found (may be normal if no events were published recently)${NC}"
    fi
else
    print_test_result "fail" "Cannot find auth service pod"
fi

# ============================================
# Test 8: Service Health and Metrics
# ============================================
print_test_header "Test 8: Service Health and Metrics"

# Check if metrics endpoint exists
METRICS_RESPONSE=$(curl -s -w "\n%{http_code}" "$BASE_URL/metrics" 2>/dev/null || echo "000")
METRICS_CODE=$(echo "$METRICS_RESPONSE" | tail -n1)

if [ "$METRICS_CODE" = "200" ]; then
    print_test_result "pass" "Metrics endpoint is available"
    
    # Check for Prometheus metrics format
    METRICS_BODY=$(echo "$METRICS_RESPONSE" | head -n-1)
    if echo "$METRICS_BODY" | grep -q "# HELP\|# TYPE"; then
        print_test_result "pass" "Metrics are in Prometheus format"
    fi
else
    echo -e "${YELLOW}Metrics endpoint not available (HTTP $METRICS_CODE) - this is optional${NC}"
fi

# Check resource usage
if [ -n "$POD_NAME" ]; then
    echo ""
    echo -e "${BLUE}Checking resource usage...${NC}"
    
    RESOURCE_USAGE=$(kubectl top pod "$POD_NAME" -n "$NAMESPACE" 2>/dev/null || echo "")
    if [ -n "$RESOURCE_USAGE" ]; then
        print_test_result "pass" "Resource metrics available"
        echo "$RESOURCE_USAGE"
    else
        echo -e "${YELLOW}Resource metrics not available (metrics-server may not be installed)${NC}"
    fi
fi

# Check service registry integration
echo ""
echo -e "${BLUE}Checking service registry integration...${NC}"

if [ -n "$POD_NAME" ]; then
    SERVICE_REGISTRY_ENABLED=$(kubectl exec -n "$NAMESPACE" "$POD_NAME" -- printenv SERVICE_REGISTRY_ENABLED 2>/dev/null || echo "false")
    
    if [ "$SERVICE_REGISTRY_ENABLED" = "true" ]; then
        print_test_result "pass" "Service registry integration is enabled"
        
        # Check if Consul is accessible
        CONSUL_HOST=$(kubectl exec -n "$NAMESPACE" "$POD_NAME" -- printenv CONSUL_HOST 2>/dev/null || echo "")
        if [ -n "$CONSUL_HOST" ]; then
            print_test_result "pass" "Consul host is configured: $CONSUL_HOST"
        fi
    else
        echo -e "${YELLOW}Service registry integration is not enabled${NC}"
    fi
fi

# ============================================
# Test Summary
# ============================================
print_test_header "Test Summary"

echo -e "${BLUE}Total Tests: $TESTS_TOTAL${NC}"
echo -e "${GREEN}Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Failed: $TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ All tests passed!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo -e "${GREEN}Auth Service is ready for Phase 3!${NC}"
    echo ""
    exit 0
else
    echo -e "${RED}========================================${NC}"
    echo -e "${RED}✗ Some tests failed${NC}"
    echo -e "${RED}========================================${NC}"
    echo ""
    echo -e "${YELLOW}Please review the failed tests above${NC}"
    echo ""
    exit 1
fi
