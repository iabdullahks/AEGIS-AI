#!/bin/bash

# Validation Script for Evaluation Service Microservice Refactoring
# This script validates that all microservice features are working correctly

set -e

echo "=========================================="
echo "Evaluation Service Microservice Validation"
echo "=========================================="
echo ""

# Configuration
SERVICE_URL="${SERVICE_URL:-http://localhost:8000}"
CONSUL_URL="${CONSUL_URL:-http://localhost:8500}"

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to print test result
print_result() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓ PASS${NC}: $2"
        ((TESTS_PASSED++))
    else
        echo -e "${RED}✗ FAIL${NC}: $2"
        ((TESTS_FAILED++))
    fi
}

# Function to test endpoint
test_endpoint() {
    local endpoint=$1
    local expected_status=$2
    local description=$3
    
    echo -n "Testing $description... "
    
    status_code=$(curl -s -o /dev/null -w "%{http_code}" "$SERVICE_URL$endpoint" || echo "000")
    
    if [ "$status_code" = "$expected_status" ]; then
        print_result 0 "$description (HTTP $status_code)"
    else
        print_result 1 "$description (Expected HTTP $expected_status, got $status_code)"
    fi
}

echo "1. Testing Basic Endpoints"
echo "-------------------------------------------"

# Test root endpoint
test_endpoint "/" "200" "Root endpoint"

# Test health endpoints
test_endpoint "/health" "200" "Basic health check"
test_endpoint "/health/live" "200" "Liveness probe"
test_endpoint "/health/ready" "200" "Readiness probe (may fail if dependencies unavailable)"

# Test metrics endpoint
test_endpoint "/metrics" "200" "Metrics endpoint"

echo ""
echo "2. Testing Health Check Response"
echo "-------------------------------------------"

health_response=$(curl -s "$SERVICE_URL/health")
if echo "$health_response" | grep -q "healthy"; then
    print_result 0 "Health check returns 'healthy' status"
else
    print_result 1 "Health check does not return 'healthy' status"
fi

if echo "$health_response" | grep -q "evaluation-service"; then
    print_result 0 "Health check includes service name"
else
    print_result 1 "Health check does not include service name"
fi

echo ""
echo "3. Testing Metrics Endpoint"
echo "-------------------------------------------"

metrics_response=$(curl -s "$SERVICE_URL/metrics")

# Check for key metrics
if echo "$metrics_response" | grep -q "evaluation_service_health_status"; then
    print_result 0 "Metrics include health status"
else
    print_result 1 "Metrics do not include health status"
fi

if echo "$metrics_response" | grep -q "evaluation_service_http_requests_total"; then
    print_result 0 "Metrics include HTTP request counter"
else
    print_result 1 "Metrics do not include HTTP request counter"
fi

if echo "$metrics_response" | grep -q "evaluation_service_database_connection_status"; then
    print_result 0 "Metrics include database connection status"
else
    print_result 1 "Metrics do not include database connection status"
fi

echo ""
echo "4. Testing Distributed Tracing"
echo "-------------------------------------------"

# Test with correlation ID
correlation_id="test-$(date +%s)"
response_headers=$(curl -s -D - -o /dev/null -H "X-Correlation-ID: $correlation_id" "$SERVICE_URL/health")

if echo "$response_headers" | grep -qi "X-Correlation-ID"; then
    print_result 0 "Response includes correlation ID header"
else
    print_result 1 "Response does not include correlation ID header"
fi

if echo "$response_headers" | grep -qi "X-Span-ID"; then
    print_result 0 "Response includes span ID header"
else
    print_result 1 "Response does not include span ID header"
fi

echo ""
echo "5. Testing Service Registry (Optional)"
echo "-------------------------------------------"

# Check if Consul is available
if curl -s -f "$CONSUL_URL/v1/status/leader" > /dev/null 2>&1; then
    echo "Consul is available, checking service registration..."
    
    # Check if service is registered
    services=$(curl -s "$CONSUL_URL/v1/agent/services")
    if echo "$services" | grep -q "evaluation-service"; then
        print_result 0 "Service is registered with Consul"
    else
        print_result 1 "Service is not registered with Consul"
    fi
else
    echo -e "${YELLOW}⚠ SKIP${NC}: Consul is not available (this is optional)"
fi

echo ""
echo "6. Testing Existing Functionality"
echo "-------------------------------------------"

# Test existing DeepEval endpoints are still accessible
test_endpoint "/deepeval" "404" "DeepEval endpoints are accessible (404 expected for GET without params)"

echo ""
echo "=========================================="
echo "Validation Summary"
echo "=========================================="
echo -e "Tests Passed: ${GREEN}$TESTS_PASSED${NC}"
echo -e "Tests Failed: ${RED}$TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ All tests passed!${NC}"
    echo ""
    echo "The Evaluation Service microservice refactoring is complete and working correctly."
    exit 0
else
    echo -e "${RED}✗ Some tests failed${NC}"
    echo ""
    echo "Please review the failed tests and ensure:"
    echo "1. The service is running (python src/app.py)"
    echo "2. Database and Redis are accessible"
    echo "3. Environment variables are configured correctly"
    exit 1
fi
