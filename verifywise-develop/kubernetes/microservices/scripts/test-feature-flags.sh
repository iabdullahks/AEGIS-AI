#!/bin/bash

# Feature Flag Testing Script
# This script tests both code paths (Auth Service enabled and disabled)
# Requirements: 10.4

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"
API_GATEWAY_URL="${API_GATEWAY_URL:-http://localhost:80}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Test results
TESTS_PASSED=0
TESTS_FAILED=0
TESTS_TOTAL=0

# Function to print colored output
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

# Function to run a test
run_test() {
    local test_name=$1
    local test_command=$2
    
    TESTS_TOTAL=$((TESTS_TOTAL + 1))
    print_info "Running test: $test_name"
    
    if eval "$test_command"; then
        TESTS_PASSED=$((TESTS_PASSED + 1))
        print_success "✓ $test_name"
        return 0
    else
        TESTS_FAILED=$((TESTS_FAILED + 1))
        print_error "✗ $test_name"
        return 1
    fi
}

# Function to test API endpoint
test_endpoint() {
    local method=$1
    local endpoint=$2
    local expected_status=$3
    local data=$4
    local token=$5
    
    local curl_cmd="curl -s -w '\n%{http_code}' -X $method"
    
    if [ -n "$data" ]; then
        curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
    fi
    
    if [ -n "$token" ]; then
        curl_cmd="$curl_cmd -H 'Authorization: Bearer $token'"
    fi
    
    curl_cmd="$curl_cmd $API_GATEWAY_URL$endpoint"
    
    local response=$(eval "$curl_cmd")
    local status_code=$(echo "$response" | tail -n1)
    
    if [ "$status_code" = "$expected_status" ]; then
        return 0
    else
        print_error "Expected status $expected_status, got $status_code"
        return 1
    fi
}

# Function to test health endpoint
test_health() {
    print_info "Testing API Gateway health endpoint..."
    test_endpoint "GET" "/health" "200"
}

# Function to test registration
test_registration() {
    local email="test-$(date +%s)@example.com"
    local data="{\"email\":\"$email\",\"password\":\"TestPassword123!\",\"firstName\":\"Test\",\"lastName\":\"User\"}"
    
    print_info "Testing user registration..."
    local response=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d "$data" \
        "$API_GATEWAY_URL/api/auth/register")
    
    if echo "$response" | grep -q "user"; then
        print_success "Registration successful"
        echo "$email"
        return 0
    else
        print_error "Registration failed: $response"
        return 1
    fi
}

# Function to test login
test_login() {
    local email=$1
    local password=${2:-"TestPassword123!"}
    
    print_info "Testing user login..."
    local response=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d "{\"email\":\"$email\",\"password\":\"$password\"}" \
        "$API_GATEWAY_URL/api/auth/login")
    
    if echo "$response" | grep -q "accessToken"; then
        print_success "Login successful"
        echo "$response" | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4
        return 0
    else
        print_error "Login failed: $response"
        return 1
    fi
}

# Function to test protected endpoint
test_protected_endpoint() {
    local token=$1
    
    print_info "Testing protected endpoint with valid token..."
    local response=$(curl -s -w "\n%{http_code}" \
        -H "Authorization: Bearer $token" \
        "$API_GATEWAY_URL/api/users")
    
    local status_code=$(echo "$response" | tail -n1)
    
    if [ "$status_code" = "200" ] || [ "$status_code" = "403" ]; then
        print_success "Protected endpoint accessible with token"
        return 0
    else
        print_error "Protected endpoint test failed with status: $status_code"
        return 1
    fi
}

# Function to test unauthorized access
test_unauthorized_access() {
    print_info "Testing protected endpoint without token..."
    local response=$(curl -s -w "\n%{http_code}" \
        "$API_GATEWAY_URL/api/users")
    
    local status_code=$(echo "$response" | tail -n1)
    
    if [ "$status_code" = "401" ]; then
        print_success "Unauthorized access properly blocked"
        return 0
    else
        print_error "Expected 401, got $status_code"
        return 1
    fi
}

# Function to run full test suite
run_test_suite() {
    local mode=$1
    
    echo ""
    echo "=========================================="
    echo "Running Test Suite: $mode"
    echo "=========================================="
    echo ""
    
    # Test 1: Health check
    run_test "Health Check" "test_health"
    
    # Test 2: Registration
    local test_email=$(test_registration)
    if [ $? -eq 0 ]; then
        TESTS_PASSED=$((TESTS_PASSED + 1))
    else
        TESTS_FAILED=$((TESTS_FAILED + 1))
        return 1
    fi
    TESTS_TOTAL=$((TESTS_TOTAL + 1))
    
    # Test 3: Login
    local access_token=$(test_login "$test_email")
    if [ $? -eq 0 ]; then
        TESTS_PASSED=$((TESTS_PASSED + 1))
    else
        TESTS_FAILED=$((TESTS_FAILED + 1))
        return 1
    fi
    TESTS_TOTAL=$((TESTS_TOTAL + 1))
    
    # Test 4: Protected endpoint with token
    run_test "Protected Endpoint (with token)" "test_protected_endpoint '$access_token'"
    
    # Test 5: Protected endpoint without token
    run_test "Protected Endpoint (without token)" "test_unauthorized_access"
    
    echo ""
}

# Function to print test summary
print_summary() {
    echo ""
    echo "=========================================="
    echo "Test Summary"
    echo "=========================================="
    echo "Total Tests: $TESTS_TOTAL"
    echo -e "Passed: ${GREEN}$TESTS_PASSED${NC}"
    echo -e "Failed: ${RED}$TESTS_FAILED${NC}"
    echo "=========================================="
    echo ""
    
    if [ $TESTS_FAILED -eq 0 ]; then
        print_success "All tests passed! ✓"
        return 0
    else
        print_error "Some tests failed! ✗"
        return 1
    fi
}

# Main script
main() {
    print_info "Feature Flag Testing Script"
    print_info "API Gateway URL: $API_GATEWAY_URL"
    print_info "Namespace: $NAMESPACE"
    echo ""
    
    # Check if API Gateway is accessible
    if ! curl -s -f "$API_GATEWAY_URL/health" > /dev/null; then
        print_error "API Gateway is not accessible at $API_GATEWAY_URL"
        print_info "Please ensure the API Gateway is running and accessible"
        exit 1
    fi
    
    print_success "API Gateway is accessible"
    echo ""
    
    # Get current feature flag status
    print_info "Checking current feature flag status..."
    bash "$SCRIPT_DIR/toggle-feature-flag.sh" status
    echo ""
    
    # Test with Auth Service enabled
    print_info "Testing with Auth Service ENABLED..."
    bash "$SCRIPT_DIR/toggle-feature-flag.sh" enable
    sleep 5  # Wait for pods to restart
    run_test_suite "Auth Service Enabled"
    
    echo ""
    echo "=========================================="
    echo ""
    
    # Test with Auth Service disabled (monolith)
    print_info "Testing with Auth Service DISABLED (Monolith)..."
    bash "$SCRIPT_DIR/toggle-feature-flag.sh" disable
    sleep 5  # Wait for pods to restart
    run_test_suite "Auth Service Disabled (Monolith)"
    
    # Restore to enabled state
    print_info "Restoring Auth Service to ENABLED state..."
    bash "$SCRIPT_DIR/toggle-feature-flag.sh" enable
    
    # Print final summary
    print_summary
}

# Run main function
main "$@"
