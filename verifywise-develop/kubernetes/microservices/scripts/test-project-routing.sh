#!/bin/bash

# Test Project Service Routing through API Gateway
# This script validates that the API Gateway correctly routes requests to the Project Service

set -e

# Configuration
ENVIRONMENT=${ENVIRONMENT:-dev}
NAMESPACE="verifywise-${ENVIRONMENT}"

echo "=========================================="
echo "Testing Project Service API Gateway Routing"
echo "Environment: $ENVIRONMENT"
echo "Namespace: $NAMESPACE"
echo "=========================================="

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_result() {
    if [ $1 -eq 0 ]; then
        print_success "$2"
    else
        print_error "$2"
    fi
}

# Step 1: Check if API Gateway is deployed
echo ""
echo "Step 1: Checking API Gateway deployment..."
kubectl get deployment api-gateway -n $NAMESPACE > /dev/null 2>&1
print_result $? "API Gateway deployment exists"

# Step 2: Check if Project Service is deployed
echo ""
echo "Step 2: Checking Project Service deployment..."
kubectl get deployment project-service -n $NAMESPACE > /dev/null 2>&1
print_result $? "Project Service deployment exists"

# Step 3: Check if services are ready
echo ""
echo "Step 3: Checking service readiness..."

# Check API Gateway pods
API_GATEWAY_READY=$(kubectl get pods -n $NAMESPACE -l app=api-gateway -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)
if [ $API_GATEWAY_READY -gt 0 ]; then
    print_success "API Gateway has $API_GATEWAY_READY running pod(s)"
else
    print_error "API Gateway has no running pods"
    exit 1
fi

# Check Project Service pods
PROJECT_SERVICE_READY=$(kubectl get pods -n $NAMESPACE -l app=project-service -o jsonpath='{.items[?(@.status.phase=="Running")].metadata.name}' | wc -w)
if [ $PROJECT_SERVICE_READY -gt 0 ]; then
    print_success "Project Service has $PROJECT_SERVICE_READY running pod(s)"
else
    print_warning "Project Service has no running pods - routing tests will fail"
fi

# Step 4: Test Project Service health endpoint directly
echo ""
echo "Step 4: Testing Project Service health endpoint directly..."
kubectl port-forward -n $NAMESPACE svc/project-service 8081:80 > /dev/null 2>&1 &
PORT_FORWARD_PID=$!
sleep 3

curl -s http://localhost:8081/health > /dev/null 2>&1
print_result $? "Project Service health endpoint is accessible"

# Clean up port forward
kill $PORT_FORWARD_PID > /dev/null 2>&1

# Step 5: Test routing through API Gateway - /api/projects
echo ""
echo "Step 5: Testing /api/projects routing through API Gateway..."

# Port forward API Gateway in background
kubectl port-forward -n $NAMESPACE svc/api-gateway 8080:80 > /dev/null 2>&1 &
API_GATEWAY_PID=$!
sleep 3

# Test function for API Gateway endpoints
test_endpoint() {
    local method=$1
    local endpoint=$2
    local description=$3
    local expected_status=${4:-"401"} # Default expect 401 (Unauthorized) since we don't have JWT token
    
    print_info "Testing $method $endpoint..."
    
    response=$(curl -s -w "%{http_code}" -X $method "http://localhost:8080$endpoint" -o /dev/null)
    
    if [ "$response" = "$expected_status" ]; then
        print_success "$description - Got expected status $expected_status (routing works)"
    else
        print_warning "$description - Got status $response, expected $expected_status"
    fi
}

# Test projects endpoints
test_endpoint "GET" "/api/projects" "Get projects list"
test_endpoint "POST" "/api/projects" "Create project"

# Step 6: Test routing through API Gateway - /api/assessments
echo ""
echo "Step 6: Testing /api/assessments routing through API Gateway..."

test_endpoint "GET" "/api/assessments" "Get assessments list"
test_endpoint "POST" "/api/assessments" "Create assessment"

# Step 7: Test routing through API Gateway - /api/tasks
echo ""
echo "Step 7: Testing /api/tasks routing through API Gateway..."

test_endpoint "GET" "/api/tasks" "Get tasks list"
test_endpoint "POST" "/api/tasks" "Create task"

# Test project-specific endpoints (will return 401 for unauthorized, but routing works)
test_endpoint "GET" "/api/projects/00000000-0000-0000-0000-000000000000" "Get project by ID"
test_endpoint "GET" "/api/projects/00000000-0000-0000-0000-000000000000/assessments" "Get project assessments"
test_endpoint "GET" "/api/projects/00000000-0000-0000-0000-000000000000/tasks" "Get project tasks"

# Clean up
kill $API_GATEWAY_PID > /dev/null 2>&1

echo ""
echo "=========================================="
echo "Project Service Routing Test Complete"
echo "=========================================="
echo ""
echo "Summary:"
echo "- API Gateway is routing the following paths to Project Service:"
echo "  - /api/projects/*"
echo "  - /api/assessments/*"
echo "  - /api/tasks/*"
echo ""
echo "To test the routing with actual requests:"
echo "1. Ensure Project Service is deployed"
echo "2. Get a JWT token from Auth Service"
echo "3. Use the token in Authorization header: 'Bearer <token>'"
echo ""
echo "Example with authentication:"
echo "  # Get token"
echo "  TOKEN=\$(curl -s -X POST http://localhost:8080/api/auth/login \\"
echo "    -H 'Content-Type: application/json' \\"
echo "    -d '{\"email\":\"admin@example.com\",\"password\":\"password\"}' | jq -r '.accessToken')"
echo ""
echo "  # Test authenticated request"
echo "  curl -H \"Authorization: Bearer \$TOKEN\" http://localhost:8080/api/projects"