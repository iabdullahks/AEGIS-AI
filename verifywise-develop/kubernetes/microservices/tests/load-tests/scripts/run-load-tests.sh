#!/bin/bash

# Load Testing Script for Microservices Architecture
# This script runs comprehensive load tests and generates reports

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT=${ENVIRONMENT:-development}
RESULTS_DIR="results/$(date +%Y%m%d_%H%M%S)"
REPORT_FILE="$RESULTS_DIR/load_test_report.html"

echo -e "${BLUE}=== VerifyWise Microservices Load Testing ===${NC}"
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

# Function to run a load test scenario
run_test() {
    local test_name=$1
    local test_file=$2
    local description=$3
    
    echo -e "\n${YELLOW}=== Running $test_name ===${NC}"
    echo -e "${BLUE}Description: $description${NC}"
    
    local output_file="$RESULTS_DIR/${test_name}_results.json"
    
    # Set environment variables for the test
    export ENVIRONMENT=$ENVIRONMENT
    export START_TIME=$(date +%s000)
    
    # Run the test and capture results
    if k6 run --out json="$output_file" "$test_file"; then
        echo -e "${GREEN}✓ $test_name completed successfully${NC}"
        
        # Extract key metrics
        local avg_duration=$(jq -r '.metrics.http_req_duration.values.avg // "N/A"' "$output_file")
        local p95_duration=$(jq -r '.metrics.http_req_duration.values["p(95)"] // "N/A"' "$output_file")
        local error_rate=$(jq -r '.metrics.http_req_failed.values.rate // "N/A"' "$output_file")
        local total_requests=$(jq -r '.metrics.http_reqs.values.count // "N/A"' "$output_file")
        
        echo -e "${BLUE}  Average Response Time: ${avg_duration}ms${NC}"
        echo -e "${BLUE}  95th Percentile: ${p95_duration}ms${NC}"
        echo -e "${BLUE}  Error Rate: ${error_rate}${NC}"
        echo -e "${BLUE}  Total Requests: ${total_requests}${NC}"
        
        return 0
    else
        echo -e "${RED}✗ $test_name failed${NC}"
        return 1
    fi
}

# Function to check system health before testing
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
    if curl -s -f "$base_url/health" > /dev/null; then
        echo -e "${GREEN}✓ API Gateway is responding${NC}"
    else
        echo -e "${RED}✗ API Gateway is not responding${NC}"
        echo -e "${RED}Please ensure the system is running before starting load tests${NC}"
        exit 1
    fi
    
    # Check authentication endpoint
    if curl -s -f "$base_url/api/auth/health" > /dev/null; then
        echo -e "${GREEN}✓ Auth Service is responding${NC}"
    else
        echo -e "${YELLOW}⚠ Auth Service health check failed (may not have health endpoint)${NC}"
    fi
}

# Function to generate HTML report
generate_report() {
    echo -e "\n${YELLOW}=== Generating Load Test Report ===${NC}"
    
    cat > "$REPORT_FILE" << EOF
<!DOCTYPE html>
<html>
<head>
    <title>VerifyWise Load Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background-color: #f0f0f0; padding: 20px; border-radius: 5px; }
        .test-section { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .success { background-color: #d4edda; border-color: #c3e6cb; }
        .failure { background-color: #f8d7da; border-color: #f5c6cb; }
        .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
        .metric { background-color: #f8f9fa; padding: 10px; border-radius: 3px; }
        .metric-value { font-size: 1.2em; font-weight: bold; color: #007bff; }
    </style>
</head>
<body>
    <div class="header">
        <h1>VerifyWise Microservices Load Test Report</h1>
        <p><strong>Environment:</strong> $ENVIRONMENT</p>
        <p><strong>Test Date:</strong> $(date)</p>
        <p><strong>Test Duration:</strong> Approximately 45 minutes</p>
    </div>
EOF

    # Add test results to report
    for result_file in "$RESULTS_DIR"/*_results.json; do
        if [[ -f "$result_file" ]]; then
            local test_name=$(basename "$result_file" _results.json)
            local avg_duration=$(jq -r '.metrics.http_req_duration.values.avg // "N/A"' "$result_file")
            local p95_duration=$(jq -r '.metrics.http_req_duration.values["p(95)"] // "N/A"' "$result_file")
            local error_rate=$(jq -r '.metrics.http_req_failed.values.rate // "N/A"' "$result_file")
            local total_requests=$(jq -r '.metrics.http_reqs.values.count // "N/A"' "$result_file")
            local rps=$(jq -r '.metrics.http_reqs.values.rate // "N/A"' "$result_file")
            
            # Determine if test passed based on error rate
            local status_class="success"
            if [[ "$error_rate" != "N/A" ]] && (( $(echo "$error_rate > 0.1" | bc -l) )); then
                status_class="failure"
            fi
            
            cat >> "$REPORT_FILE" << EOF
    <div class="test-section $status_class">
        <h2>$test_name</h2>
        <div class="metrics">
            <div class="metric">
                <div>Average Response Time</div>
                <div class="metric-value">${avg_duration}ms</div>
            </div>
            <div class="metric">
                <div>95th Percentile</div>
                <div class="metric-value">${p95_duration}ms</div>
            </div>
            <div class="metric">
                <div>Error Rate</div>
                <div class="metric-value">${error_rate}</div>
            </div>
            <div class="metric">
                <div>Total Requests</div>
                <div class="metric-value">${total_requests}</div>
            </div>
            <div class="metric">
                <div>Requests/Second</div>
                <div class="metric-value">${rps}</div>
            </div>
        </div>
    </div>
EOF
        fi
    done
    
    cat >> "$REPORT_FILE" << EOF
    <div class="test-section">
        <h2>Test Summary</h2>
        <p>All load test scenarios have been completed. Review the metrics above to assess system performance under various load conditions.</p>
        <h3>Recommendations</h3>
        <ul>
            <li>Monitor error rates - should be below 5% for normal operations</li>
            <li>Response times should be acceptable for user experience</li>
            <li>System should recover gracefully after stress and spike tests</li>
            <li>Consider scaling if performance degrades significantly</li>
        </ul>
    </div>
</body>
</html>
EOF

    echo -e "${GREEN}✓ HTML report generated: $REPORT_FILE${NC}"
}

# Main execution
main() {
    echo -e "${BLUE}Starting comprehensive load testing...${NC}"
    
    # Check system health
    check_system_health
    
    # Initialize test results tracking
    local failed_tests=0
    local total_tests=0
    
    # Run load test scenarios
    echo -e "\n${YELLOW}=== Phase 1: Authentication Load Testing ===${NC}"
    if run_test "auth-load" "scenarios/auth-load.js" "Test concurrent user authentication, registration, and token management"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 2: Project Creation Load Testing ===${NC}"
    if run_test "project-creation" "scenarios/project-creation.js" "Test concurrent project, assessment, and task creation"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 3: Dashboard Load Testing ===${NC}"
    if run_test "dashboard-load" "scenarios/dashboard-load.js" "Test dashboard performance with many concurrent users"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 4: Report Generation Load Testing ===${NC}"
    if run_test "report-generation" "scenarios/report-generation.js" "Test report generation under load"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 5: Concurrent Users Testing ===${NC}"
    if run_test "concurrent-users" "scenarios/concurrent-users.js" "Test system with many concurrent users performing various operations"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 6: Stress Testing ===${NC}"
    if run_test "stress-test" "scenarios/stress-test.js" "Test system beyond normal capacity to identify breaking points"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 7: Spike Testing ===${NC}"
    if run_test "spike-test" "scenarios/spike-test.js" "Test system response to sudden load spikes"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    echo -e "\n${YELLOW}=== Phase 8: Volume Testing ===${NC}"
    if run_test "volume-test" "scenarios/volume-test.js" "Test system with large amounts of data over extended period"; then
        ((total_tests++))
    else
        ((failed_tests++))
        ((total_tests++))
    fi
    
    # Generate report
    generate_report
    
    # Final summary
    echo -e "\n${BLUE}=== Load Testing Complete ===${NC}"
    echo -e "${BLUE}Total Tests: $total_tests${NC}"
    echo -e "${GREEN}Passed: $((total_tests - failed_tests))${NC}"
    
    if [[ $failed_tests -gt 0 ]]; then
        echo -e "${RED}Failed: $failed_tests${NC}"
        echo -e "${RED}Some tests failed. Please review the results and system performance.${NC}"
    else
        echo -e "${GREEN}All tests passed successfully!${NC}"
    fi
    
    echo -e "${BLUE}Results saved to: $RESULTS_DIR${NC}"
    echo -e "${BLUE}HTML Report: $REPORT_FILE${NC}"
    
    # Return appropriate exit code
    if [[ $failed_tests -gt 0 ]]; then
        exit 1
    else
        exit 0
    fi
}

# Run main function
main "$@"