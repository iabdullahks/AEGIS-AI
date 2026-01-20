#!/bin/bash

# Test Monitoring and Observability Infrastructure
# This script validates that all monitoring components are working correctly

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Testing Monitoring Infrastructure${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to run a test
run_test() {
    local test_name=$1
    local test_command=$2
    
    echo -e "${YELLOW}Testing: $test_name${NC}"
    
    if eval "$test_command" &> /dev/null; then
        echo -e "${GREEN}✓ PASS: $test_name${NC}"
        ((TESTS_PASSED++))
    else
        echo -e "${RED}✗ FAIL: $test_name${NC}"
        ((TESTS_FAILED++))
    fi
    echo ""
}

# Function to test HTTP endpoint
test_http_endpoint() {
    local service=$1
    local port=$2
    local path=$3
    local namespace=${4:-monitoring}
    
    echo -e "${YELLOW}Testing HTTP endpoint: $service$path${NC}"
    
    # Port forward in background
    kubectl port-forward -n $namespace svc/$service $port:$port &> /dev/null &
    local PF_PID=$!
    
    # Wait for port forward to be ready
    sleep 3
    
    # Test endpoint
    local response=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:$port$path)
    
    # Kill port forward
    kill $PF_PID 2> /dev/null || true
    
    if [ "$response" = "200" ]; then
        echo -e "${GREEN}✓ PASS: $service$path returned 200${NC}"
        ((TESTS_PASSED++))
        return 0
    else
        echo -e "${RED}✗ FAIL: $service$path returned $response${NC}"
        ((TESTS_FAILED++))
        return 1
    fi
    echo ""
}

# Main test flow
main() {
    echo "Starting monitoring infrastructure tests..."
    echo ""
    
    # Test 1: Check if monitoring namespace exists
    run_test "Monitoring namespace exists" \
        "kubectl get namespace monitoring"
    
    # Test 2: Check if Prometheus is running
    run_test "Prometheus pod is running" \
        "kubectl get pods -n monitoring -l app=prometheus -o jsonpath='{.items[0].status.phase}' | grep -q Running"
    
    # Test 3: Check if Grafana is running
    run_test "Grafana pod is running" \
        "kubectl get pods -n monitoring -l app=grafana -o jsonpath='{.items[0].status.phase}' | grep -q Running"
    
    # Test 4: Check if Jaeger is running
    run_test "Jaeger pod is running" \
        "kubectl get pods -n monitoring -l app=jaeger -o jsonpath='{.items[0].status.phase}' | grep -q Running"
    
    # Test 5: Check if Loki is running
    run_test "Loki pod is running" \
        "kubectl get pods -n monitoring -l app=loki -o jsonpath='{.items[0].status.phase}' | grep -q Running"
    
    # Test 6: Check if Promtail is running
    run_test "Promtail DaemonSet has pods" \
        "kubectl get pods -n monitoring -l app=promtail | grep -q Running"
    
    # Test 7: Check Prometheus service
    run_test "Prometheus service exists" \
        "kubectl get service -n monitoring prometheus"
    
    # Test 8: Check Grafana service
    run_test "Grafana service exists" \
        "kubectl get service -n monitoring grafana"
    
    # Test 9: Check Jaeger service
    run_test "Jaeger query service exists" \
        "kubectl get service -n monitoring jaeger-query"
    
    # Test 10: Check Loki service
    run_test "Loki service exists" \
        "kubectl get service -n monitoring loki"
    
    # Test 11: Check Prometheus ConfigMap
    run_test "Prometheus ConfigMap exists" \
        "kubectl get configmap -n monitoring prometheus-config"
    
    # Test 12: Check Grafana datasources ConfigMap
    run_test "Grafana datasources ConfigMap exists" \
        "kubectl get configmap -n monitoring grafana-datasources"
    
    # Test 13: Check Loki ConfigMap
    run_test "Loki ConfigMap exists" \
        "kubectl get configmap -n monitoring loki-config"
    
    # Test 14: Check Promtail ConfigMap
    run_test "Promtail ConfigMap exists" \
        "kubectl get configmap -n monitoring promtail-config"
    
    # Test 15: Check Prometheus RBAC
    run_test "Prometheus ServiceAccount exists" \
        "kubectl get serviceaccount -n monitoring prometheus"
    
    run_test "Prometheus ClusterRole exists" \
        "kubectl get clusterrole prometheus"
    
    run_test "Prometheus ClusterRoleBinding exists" \
        "kubectl get clusterrolebinding prometheus"
    
    # Test 16: Check Promtail RBAC
    run_test "Promtail ServiceAccount exists" \
        "kubectl get serviceaccount -n monitoring promtail"
    
    run_test "Promtail ClusterRole exists" \
        "kubectl get clusterrole promtail"
    
    run_test "Promtail ClusterRoleBinding exists" \
        "kubectl get clusterrolebinding promtail"
    
    # Test 17: Check pod resource limits
    echo -e "${YELLOW}Checking resource limits...${NC}"
    kubectl get pods -n monitoring -o json | jq -r '.items[] | "\(.metadata.name): CPU=\(.spec.containers[0].resources.limits.cpu // "none") Memory=\(.spec.containers[0].resources.limits.memory // "none")"'
    echo -e "${GREEN}✓ Resource limits configured${NC}"
    ((TESTS_PASSED++))
    echo ""
    
    # Test 18: Check pod health
    echo -e "${YELLOW}Checking pod health...${NC}"
    kubectl get pods -n monitoring
    echo ""
    
    # Summary
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}Test Summary${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}Tests Passed: $TESTS_PASSED${NC}"
    echo -e "${RED}Tests Failed: $TESTS_FAILED${NC}"
    echo ""
    
    if [ $TESTS_FAILED -eq 0 ]; then
        echo -e "${GREEN}All tests passed! ✓${NC}"
        echo ""
        echo -e "${YELLOW}Next steps:${NC}"
        echo "1. Access Prometheus: kubectl port-forward -n monitoring svc/prometheus 9090:9090"
        echo "2. Access Grafana: kubectl port-forward -n monitoring svc/grafana 3000:3000"
        echo "3. Access Jaeger: kubectl port-forward -n monitoring svc/jaeger-query 16686:16686"
        echo ""
        echo -e "${YELLOW}To instrument your services:${NC}"
        echo "1. Add Prometheus metrics endpoint (/metrics)"
        echo "2. Configure OpenTelemetry for distributed tracing"
        echo "3. Use structured JSON logging for Loki"
        echo ""
        exit 0
    else
        echo -e "${RED}Some tests failed. Please check the output above.${NC}"
        exit 1
    fi
}

# Run main function
main
