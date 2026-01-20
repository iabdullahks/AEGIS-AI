#!/bin/bash

# Quick Load Test Script
# Runs a lightweight version of load tests for validation

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT=${ENVIRONMENT:-development}
RESULTS_DIR="results/quick_test_$(date +%Y%m%d_%H%M%S)"

echo -e "${BLUE}=== Quick Load Test Validation ===${NC}"
echo -e "${BLUE}Environment: $ENVIRONMENT${NC}"
echo -e "${BLUE}Results Directory: $RESULTS_DIR${NC}"

# Create results directory
mkdir -p "$RESULTS_DIR"

# Check if k6 is installed
if ! command -v k6 &> /dev/null; then
    echo -e "${RED}Error: k6 is not installed. Please install k6 first.${NC}"
    echo "Visit: https://k6.io/docs/getting-started/installation/"
    exit 1
fi

# Function to run a quick test
run_quick_test() {
    local test_name=$1
    local test_file=$2
    local vus=$3
    local duration=$4
    
    echo -e "\n${YELLOW}=== Quick Test: $test_name ===${NC}"
    
    local output_file="$RESULTS_DIR/${test_name}_quick_results.json"
    
    # Set environment variables for the test
    export ENVIRONMENT=$ENVIRONMENT
    export START_TIME=$(date +%s000)
    
    # Run the test with reduced load
    if k6 run --vus "$vus" --duration "$duration" --out json="$output_file" "$test_file"; then
        echo -e "${GREEN}✓ $test_name quick test completed${NC}"
        
        # Extract key metrics
        local avg_duration=$(jq -r '.metrics.http_req_duration.values.avg // "N/A"' "$output_file" 2>/dev/null || echo "N/A")
        local error_rate=$(jq -r '.metrics.http_req_failed.values.rate // "N/A"' "$output_file" 2>/dev/null || echo "N/A")
        local total_requests=$(jq -r '.metrics.http_reqs.values.count // "N/A"' "$output_file" 2>/dev/null || echo "N/A")
        
        echo -e "${BLUE}  Average Response Time: ${avg_duration}ms${NC}"
        echo -e "${BLUE}  Error Rate: ${error_rate}${NC}"
        echo -e "${BLUE}  Total Requests: ${total_requests}${NC}"
        
        return 0
    else
        echo -e "${RED}✗ $test_name quick test failed${NC}"
        return 1
    fi
}

# Function to check system health
check_system_health() {
    echo -e "\n${YELLOW}=== Checking System Health ===${NC}"
    
    local base_url
    case $ENVIRONMENT in
        development)
            base_url="http://localhost:8080"
            ;;
        staging)
            base_url="https://staging-api.verifywise.com"
            ;;
        production)
            base_url="https://api.verifywise.com"
            ;;
        *)
            base_url="http://localhost:8080"
            ;;
    esac
    
    # Check if API Gateway is responding
    if curl -s -f "$base_url/health" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ API Gateway is responding${NC}"
        return 0
    else
        echo -e "${RED}✗ API Gateway is not responding at $base_url${NC}"
        echo -e "${YELLOW}Note: This is expected if the system is not running${NC}"
        return 1
    fi
}

# Main execution
main() {
    echo -e "${BLUE}Starting quick load test validation...${NC}"
    
    # Check system health (non-blocking)
    if check_system_health; then
        echo -e "${GREEN}System is available - running actual tests${NC}"
        RUN_ACTUAL_TESTS=true
    else
        echo -e "${YELLOW}System not available - running dry run validation${NC}"
        RUN_ACTUAL_TESTS=false
    fi
    
    # Initialize test results tracking
    local failed_tests=0
    local total_tests=0
    
    if [ "$RUN_ACTUAL_TESTS" = true ]; then
        # Run quick versions of load tests
        echo -e "\n${YELLOW}=== Running Quick Load Tests ===${NC}"
        
        if run_quick_test "auth-load" "scenarios/auth-load.js" 5 "30s"; then
            ((total_tests++))
        else
            ((failed_tests++))
            ((total_tests++))
        fi
        
        if run_quick_test "project-creation" "scenarios/project-creation.js" 3 "30s"; then
            ((total_tests++))
        else
            ((failed_tests++))
            ((total_tests++))
        fi
        
        if run_quick_test "dashboard-load" "scenarios/dashboard-load.js" 10 "30s"; then
            ((total_tests++))
        else
            ((failed_tests++))
            ((total_tests++))
        fi
        
        # Generate quick analysis
        if command -v node &> /dev/null; then
            echo -e "\n${YELLOW}=== Analyzing Results ===${NC}"
            node scripts/analyze-results.js "$RESULTS_DIR" || echo -e "${YELLOW}Analysis script failed${NC}"
        fi
        
    else
        # Validate test scripts without running them
        echo -e "\n${YELLOW}=== Validating Test Scripts ===${NC}"
        
        local test_files=(
            "scenarios/auth-load.js"
            "scenarios/project-creation.js"
            "scenarios/dashboard-load.js"
            "scenarios/report-generation.js"
            "scenarios/concurrent-users.js"
            "scenarios/stress-test.js"
            "scenarios/spike-test.js"
            "scenarios/volume-test.js"
        )
        
        for test_file in "${test_files[@]}"; do
            if [ -f "$test_file" ]; then
                echo -e "${GREEN}✓ $test_file exists${NC}"
                
                # Basic syntax validation
                if k6 run --vus 1 --duration 1s --dry-run "$test_file" > /dev/null 2>&1; then
                    echo -e "${GREEN}  ✓ Syntax validation passed${NC}"
                    ((total_tests++))
                else
                    echo -e "${RED}  ✗ Syntax validation failed${NC}"
                    ((failed_tests++))
                    ((total_tests++))
                fi
            else
                echo -e "${RED}✗ $test_file not found${NC}"
                ((failed_tests++))
                ((total_tests++))
            fi
        done
    fi
    
    # Final summary
    echo -e "\n${BLUE}=== Quick Test Summary ===${NC}"
    echo -e "${BLUE}Total Tests: $total_tests${NC}"
    echo -e "${GREEN}Passed: $((total_tests - failed_tests))${NC}"
    
    if [[ $failed_tests -gt 0 ]]; then
        echo -e "${RED}Failed: $failed_tests${NC}"
        echo -e "${RED}Some tests failed. Please review the issues.${NC}"
        exit 1
    else
        echo -e "${GREEN}All tests passed successfully!${NC}"
        echo -e "${GREEN}Load test scenarios are ready for execution.${NC}"
    fi
    
    if [ "$RUN_ACTUAL_TESTS" = true ]; then
        echo -e "${BLUE}Results saved to: $RESULTS_DIR${NC}"
        echo -e "${BLUE}To run full load tests: ./scripts/run-load-tests.sh${NC}"
    else
        echo -e "${BLUE}To run actual load tests when system is available: ./scripts/run-load-tests.sh${NC}"
    fi
}

# Run main function
main "$@"