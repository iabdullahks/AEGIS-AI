#!/bin/bash

# Test Reporting Service Routing Script
# This script tests API Gateway routing to the Reporting Service

set -e

# Configuration
NAMESPACE=${NAMESPACE:-verifywise-dev}
API_GATEWAY_SERVICE="api-gateway"
TIMEOUT=30

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    local status=$1
    local message=$2
    case $status in
        "INFO")
            echo -e "${YELLOW}[INFO]${NC} $message"
            ;;
        "SUCCESS")
            echo -e "${GREEN}[SUCCESS]${NC} $message"
            ;;
        "ERROR")
            echo -e "${RED}[ERROR]${NC} $message"
            ;;
    esac
}

# Function to run test
run_test() {
    local test_name=$1
    local command=$2
    
    print_status "INFO" "Running test: $test_name"
    
    if eval "$command"; then
        print_status "SUCCESS" "$test_name passed"
        return 0
    else
        print_status "ERROR" "$test_name failed"
        return 1
    fi
}

# Function to test HTTP endpoint
test_endpoint() {
    local endpoint=$1
    local expected_status=${2:-200}
    local method=${3:-GET}
    
    print_status "INFO" "Testing $method $endpoint (expecting $expected_status)"
    
    # Get API Gateway service URL
    local gateway_url
    if kubectl get service $API_GATEWAY_SERVICE -n $NAMESPACE &>/dev/null; then
        # Try to get LoadBalancer IP first
        gateway_url=$(kubectl get service $API_GATEWAY_SERVICE -n $NAMESPACE -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "")
        
        if [ -z "$gateway_url" ]; then
            # Fallback to port-forward
            print_status "INFO" "LoadBalancer not available, using port-forward"
            kubectl port-forward service/$API_GATEWAY_SERVICE -n $NAMESPACE 8080:80 &
            local port_forward_pid=$!
            sleep 3
            gateway_url="localhost:8080"
        fi
    else
        print_status "ERROR" "API Gateway service not found in namespace $NAMESPACE"
        return 1
    fi
    
    # Test the endpoint
    local response_code
    response_code=$(curl -s -o /dev/null -w "%{http_code}" -X "$method" \
        -H "Content-Type: application/json" \
        --connect-timeout $TIMEOUT \
        "http://$gateway_url$endpoint" || echo "000")
    
    # Clean up port-forward if used
    if [ ! -z "$port_forward_pid" ]; then
        kill $port_forward_pid 2>/dev/null || true
    fi
    
    if [ "$response_code" = "$expected_status" ]; then
        print_status "SUCCESS" "$method $endpoint returned $response_code"
        return 0
    else
        print_status "ERROR" "$method $endpoint returned $response_code (expected $expected_status)"
        return 1
    fi
}

# Main test execution
main() {
    print_status "INFO" "Starting Reporting Service routing tests"
    print_status "INFO" "Namespace: $NAMESPACE"
    
    # Check if namespace exists
    if ! kubectl get namespace $NAMESPACE &>/dev/null; then
        print_status "ERROR" "Namespace $NAMESPACE does not exist"
        exit 1
    fi
    
    # Check if API Gateway is running
    run_test "API Gateway deployment exists" \
        "kubectl get deployment $API_GATEWAY_SERVICE -n $NAMESPACE"
    
    run_test "API Gateway service exists" \
        "kubectl get service $API_GATEWAY_SERVICE -n $NAMESPACE"
    
    run_test "API Gateway pods are ready" \
        "kubectl wait --for=condition=ready pod -l app=$API_GATEWAY_SERVICE -n $NAMESPACE --timeout=60s"
    
    # Check if Reporting Service is running
    run_test "Reporting Service deployment exists" \
        "kubectl get deployment reporting-service -n $NAMESPACE"
    
    run_test "Reporting Service service exists" \
        "kubectl get service reporting-service -n $NAMESPACE"
    
    run_test "Reporting Service pods are ready" \
        "kubectl wait --for=condition=ready pod -l app=reporting-service -n $NAMESPACE --timeout=60s"
    
    # Test API Gateway health
    test_endpoint "/health" "200"
    
    # Test Reporting Service routing endpoints
    print_status "INFO" "Testing Reporting Service routing endpoints"
    
    # Test dashboard endpoints (may return 401 without auth, but should route correctly)
    test_endpoint "/api/dashboard/executive" "401" "GET"
    test_endpoint "/api/dashboard/operational" "401" "GET"
    
    # Test reports endpoints
    test_endpoint "/api/reports" "401" "GET"
    
    # Test activity logs endpoints
    test_endpoint "/api/activity-logs" "401" "GET"
    
    # Test metrics endpoints
    test_endpoint "/api/metrics/summary" "401" "GET"
    
    # Test non-existent endpoint (should return 404)
    test_endpoint "/api/nonexistent" "404" "GET"
    
    print_status "SUCCESS" "All Reporting Service routing tests completed successfully!"
}

# Run main function
main "$@"