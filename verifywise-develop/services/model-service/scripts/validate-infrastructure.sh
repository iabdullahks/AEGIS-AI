#!/bin/bash

# Validation script for Model Service infrastructure integration
# This script tests all infrastructure integrations

set -e

echo "========================================="
echo "Model Service Infrastructure Validation"
echo "========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
SERVICE_URL="http://localhost:3003"
CONSUL_URL="http://localhost:8500"
RABBITMQ_URL="http://localhost:15672"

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

# Function to check if service is running
check_service() {
    local url=$1
    local name=$2
    
    if curl -s -f "$url" > /dev/null 2>&1; then
        print_result 0 "$name is running"
        return 0
    else
        print_result 1 "$name is not running"
        return 1
    fi
}

echo "1. Checking Infrastructure Services"
echo "-----------------------------------"

# Check Consul
check_service "$CONSUL_URL/v1/status/leader" "Consul"

# Check RabbitMQ
if curl -s -f -u guest:guest "$RABBITMQ_URL/api/overview" > /dev/null 2>&1; then
    print_result 0 "RabbitMQ is running"
else
    print_result 1 "RabbitMQ is not running"
fi

echo ""
echo "2. Checking Model Service"
echo "-------------------------"

# Check if service is running
check_service "$SERVICE_URL/api/health/live" "Model Service"

echo ""
echo "3. Testing Health Endpoints"
echo "---------------------------"

# Test main health endpoint
if curl -s -f "$SERVICE_URL/api/health" | grep -q "healthy"; then
    print_result 0 "Main health check returns healthy status"
else
    print_result 1 "Main health check failed"
fi

# Test readiness endpoint
if curl -s -f "$SERVICE_URL/api/health/ready" | grep -q "ready"; then
    print_result 0 "Readiness check returns ready status"
else
    print_result 1 "Readiness check failed"
fi

# Test liveness endpoint
if curl -s -f "$SERVICE_URL/api/health/live" | grep -q "alive"; then
    print_result 0 "Liveness check returns alive status"
else
    print_result 1 "Liveness check failed"
fi

echo ""
echo "4. Testing Metrics Endpoint"
echo "---------------------------"

# Test metrics endpoint
if curl -s -f "$SERVICE_URL/api/metrics" | grep -q "model_service"; then
    print_result 0 "Metrics endpoint returns Prometheus metrics"
else
    print_result 1 "Metrics endpoint failed"
fi

# Check for specific metrics
if curl -s "$SERVICE_URL/api/metrics" | grep -q "model_service_http_requests_total"; then
    print_result 0 "HTTP request metrics are exposed"
else
    print_result 1 "HTTP request metrics not found"
fi

if curl -s "$SERVICE_URL/api/metrics" | grep -q "model_service_health_status"; then
    print_result 0 "Health status metrics are exposed"
else
    print_result 1 "Health status metrics not found"
fi

echo ""
echo "5. Testing Service Registry Integration"
echo "---------------------------------------"

# Check if service is registered in Consul
if curl -s "$CONSUL_URL/v1/catalog/service/model-service" | grep -q "model-service"; then
    print_result 0 "Service is registered in Consul"
else
    print_result 1 "Service is not registered in Consul"
fi

# Check service health in Consul
if curl -s "$CONSUL_URL/v1/health/service/model-service?passing=true" | grep -q "model-service"; then
    print_result 0 "Service health check is passing in Consul"
else
    print_result 1 "Service health check is not passing in Consul"
fi

echo ""
echo "6. Testing Distributed Tracing"
echo "------------------------------"

# Test correlation ID propagation
CORRELATION_ID="test-$(date +%s)"
RESPONSE=$(curl -s -H "X-Correlation-ID: $CORRELATION_ID" "$SERVICE_URL/api/health")

if echo "$RESPONSE" | grep -q "healthy"; then
    print_result 0 "Request with correlation ID succeeded"
else
    print_result 1 "Request with correlation ID failed"
fi

# Check if correlation ID is in response headers
RESPONSE_HEADERS=$(curl -s -I -H "X-Correlation-ID: $CORRELATION_ID" "$SERVICE_URL/api/health")

if echo "$RESPONSE_HEADERS" | grep -q "X-Correlation-ID"; then
    print_result 0 "Correlation ID is returned in response headers"
else
    print_result 1 "Correlation ID not found in response headers"
fi

echo ""
echo "7. Testing Configuration Service"
echo "--------------------------------"

# Check if configuration keys exist in Consul
if curl -s "$CONSUL_URL/v1/kv/services/model-service?keys" > /dev/null 2>&1; then
    print_result 0 "Configuration service is accessible"
else
    echo -e "${YELLOW}⚠ SKIP${NC}: Configuration keys not found (this is OK if not configured yet)"
fi

echo ""
echo "========================================="
echo "Validation Summary"
echo "========================================="
echo -e "Tests Passed: ${GREEN}$TESTS_PASSED${NC}"
echo -e "Tests Failed: ${RED}$TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}✗ Some tests failed. Please check the output above.${NC}"
    exit 1
fi
