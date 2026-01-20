#!/bin/bash

# End-to-End Test Execution Script
# 
# This script runs comprehensive E2E tests for the microservices architecture
# 
# Prerequisites:
# - All microservices must be deployed and accessible
# - API Gateway must be configured and running
# - Set GATEWAY_URL environment variable
# - Set TEST_USER_EMAIL and TEST_USER_PASSWORD for test user

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
GATEWAY_URL=${GATEWAY_URL:-"http://localhost:8080"}
TEST_USER_EMAIL=${TEST_USER_EMAIL:-"e2e-test@verifywise.com"}
TEST_USER_PASSWORD=${TEST_USER_PASSWORD:-"E2ETestPassword123!"}

echo -e "${BLUE}=== VerifyWise Microservices E2E Test Suite ===${NC}"
echo -e "${BLUE}Gateway URL: ${GATEWAY_URL}${NC}"
echo -e "${BLUE}Test User: ${TEST_USER_EMAIL}${NC}"
echo ""

# Function to check if service is available
check_service() {
    local service_name=$1
    local endpoint=$2
    
    echo -e "${YELLOW}Checking ${service_name}...${NC}"
    
    if curl -s -f "${GATEWAY_URL}${endpoint}" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ ${service_name} is available${NC}"
        return 0
    else
        echo -e "${RED}✗ ${service_name} is not available at ${GATEWAY_URL}${endpoint}${NC}"
        return 1
    fi
}

# Function to run test suite
run_test_suite() {
    local test_name=$1
    local test_file=$2
    local timeout=${3:-30000}
    
    echo -e "${BLUE}Running ${test_name}...${NC}"
    
    if npm run test -- "${test_file}" --testTimeout="${timeout}"; then
        echo -e "${GREEN}✓ ${test_name} passed${NC}"
        return 0
    else
        echo -e "${RED}✗ ${test_name} failed${NC}"
        return 1
    fi
}

# Pre-flight checks
echo -e "${YELLOW}=== Pre-flight Checks ===${NC}"

# Check if API Gateway is accessible
if ! curl -s -f "${GATEWAY_URL}/health" > /dev/null 2>&1; then
    echo -e "${RED}✗ API Gateway is not accessible at ${GATEWAY_URL}${NC}"
    echo -e "${RED}Please ensure the API Gateway is running and GATEWAY_URL is correct${NC}"
    exit 1
fi

echo -e "${GREEN}✓ API Gateway is accessible${NC}"

# Check individual services
services_available=true

check_service "Auth Service" "/api/auth/health" || services_available=false
check_service "Project Service" "/api/projects" || services_available=false
check_service "Risk Service" "/api/risks" || services_available=false
check_service "Model Service" "/api/models" || services_available=false
check_service "Policy Service" "/api/policies" || services_available=false
check_service "Evaluation Service" "/api/evaluations" || services_available=false
check_service "Notification Service" "/api/notifications" || services_available=false
check_service "Reporting Service" "/api/dashboard/executive" || services_available=false

if [ "$services_available" = false ]; then
    echo -e "${YELLOW}Warning: Some services are not available. Tests may fail.${NC}"
    echo -e "${YELLOW}Continue anyway? (y/N)${NC}"
    read -r response
    if [[ ! "$response" =~ ^[Yy]$ ]]; then
        echo -e "${RED}Aborting test execution${NC}"
        exit 1
    fi
fi

echo ""

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing test dependencies...${NC}"
    npm install
fi

# Export environment variables for tests
export GATEWAY_URL
export TEST_USER_EMAIL
export TEST_USER_PASSWORD

# Test execution
echo -e "${YELLOW}=== Test Execution ===${NC}"

test_results=()

# 1. Contract Tests (fast, no side effects)
echo -e "${BLUE}1. Running Contract Tests${NC}"
if run_test_suite "Contract Tests" "contract-tests.test.ts" 30000; then
    test_results+=("Contract Tests: PASSED")
else
    test_results+=("Contract Tests: FAILED")
fi
echo ""

# 2. Integration Tests (API Gateway)
echo -e "${BLUE}2. Running API Gateway Integration Tests${NC}"
if run_test_suite "API Gateway Integration Tests" "api-gateway.integration.test.ts" 30000; then
    test_results+=("API Gateway Integration: PASSED")
else
    test_results+=("API Gateway Integration: FAILED")
fi
echo ""

# 3. E2E User Workflow Tests (comprehensive, may have side effects)
echo -e "${BLUE}3. Running End-to-End User Workflow Tests${NC}"
echo -e "${YELLOW}Note: These tests will create and modify data in the system${NC}"
if run_test_suite "E2E User Workflow Tests" "e2e-user-workflows.test.ts" 60000; then
    test_results+=("E2E User Workflows: PASSED")
else
    test_results+=("E2E User Workflows: FAILED")
fi
echo ""

# 4. Property-based Tests (if any exist)
if ls *property*.test.ts 1> /dev/null 2>&1; then
    echo -e "${BLUE}4. Running Property-based Tests${NC}"
    if run_test_suite "Property-based Tests" "*property*.test.ts" 45000; then
        test_results+=("Property Tests: PASSED")
    else
        test_results+=("Property Tests: FAILED")
    fi
    echo ""
fi

# Test Summary
echo -e "${BLUE}=== Test Summary ===${NC}"
passed_count=0
failed_count=0

for result in "${test_results[@]}"; do
    if [[ $result == *"PASSED"* ]]; then
        echo -e "${GREEN}✓ $result${NC}"
        ((passed_count++))
    else
        echo -e "${RED}✗ $result${NC}"
        ((failed_count++))
    fi
done

echo ""
echo -e "${BLUE}Total Tests: $((passed_count + failed_count))${NC}"
echo -e "${GREEN}Passed: ${passed_count}${NC}"
echo -e "${RED}Failed: ${failed_count}${NC}"

# Generate test report
report_file="e2e-test-report-$(date +%Y%m%d-%H%M%S).txt"
{
    echo "VerifyWise Microservices E2E Test Report"
    echo "========================================"
    echo "Date: $(date)"
    echo "Gateway URL: ${GATEWAY_URL}"
    echo "Test User: ${TEST_USER_EMAIL}"
    echo ""
    echo "Test Results:"
    for result in "${test_results[@]}"; do
        echo "- $result"
    done
    echo ""
    echo "Summary:"
    echo "- Total Tests: $((passed_count + failed_count))"
    echo "- Passed: ${passed_count}"
    echo "- Failed: ${failed_count}"
    echo "- Success Rate: $(( passed_count * 100 / (passed_count + failed_count) ))%"
} > "$report_file"

echo -e "${BLUE}Test report saved to: ${report_file}${NC}"

# Exit with appropriate code
if [ $failed_count -eq 0 ]; then
    echo -e "${GREEN}🎉 All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}❌ Some tests failed. Check the output above for details.${NC}"
    exit 1
fi