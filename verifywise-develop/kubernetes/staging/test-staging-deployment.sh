#!/bin/bash

# Comprehensive Staging Test Script for VerifyWise Microservices
# This script runs all tests required for staging deployment validation

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE_STAGING="verifywise-staging"
NAMESPACE_INFRA="verifywise-infra-staging"
NAMESPACE_DATA="verifywise-data-staging"
NAMESPACE_MONITORING="verifywise-monitoring-staging"

# Test results tracking
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
    ((PASSED_TESTS++))
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
    ((FAILED_TESTS++))
}

print_test_result() {
    ((TOTAL_TESTS++))
    if [ $1 -eq 0 ]; then
        print_success "$2"
    else
        print_error "$2"
    fi
}

# Function to wait for port-forward to be ready
wait_for_port_forward() {
    local port=$1
    local timeout=30
    local count=0
    
    while [ $count -lt $timeout ]; do
        if curl -s "http://localhost:$port" > /dev/null 2>&1; then
            return 0
        fi
        sleep 1
        ((count++))
    done
    return 1
}

# Function to test service health
test_service_health() {
    local service_name=$1
    local namespace=$2
    local port=$3
    local health_path=${4:-"/health"}
    
    print_status "Testing $service_name health..."
    
    # Start port-forward in background
    kubectl port-forward -n $namespace service/$service_name $port:80 > /dev/null 2>&1 &
    local pf_pid=$!
    
    # Wait for port-forward to be ready
    if wait_for_port_forward $port; then
        # Test health endpoint
        if curl -f -s "http://localhost:$port$health_path" > /dev/null; then
            print_test_result 0 "$service_name health check passed"
        else
            print_test_result 1 "$service_name health check failed"
        fi
    else
        print_test_result 1 "$service_name port-forward failed"
    fi
    
    # Clean up port-forward
    kill $pf_pid 2>/dev/null || true
    sleep 1
}

# Function to test database connectivity
test_database_connectivity() {
    print_status "Testing database connectivity..."
    
    # Test PostgreSQL
    if kubectl exec -n $NAMESPACE_DATA deployment/postgres -- psql -U verifywise -d verifywise_staging -c "SELECT 1;" > /dev/null 2>&1; then
        print_test_result 0 "PostgreSQL connectivity test passed"
    else
        print_test_result 1 "PostgreSQL connectivity test failed"
    fi
    
    # Test Redis
    if kubectl exec -n $NAMESPACE_DATA deployment/redis -- redis-cli ping | grep -q "PONG"; then
        print_test_result 0 "Redis connectivity test passed"
    else
        print_test_result 1 "Redis connectivity test failed"
    fi
}

# Function to test message queue connectivity
test_message_queue() {
    print_status "Testing RabbitMQ connectivity..."
    
    # Test RabbitMQ management API
    kubectl port-forward -n $NAMESPACE_INFRA service/rabbitmq 15672:15672 > /dev/null 2>&1 &
    local pf_pid=$!
    
    if wait_for_port_forward 15672; then
        if curl -f -s -u "verifywise:staging_password" "http://localhost:15672/api/overview" > /dev/null; then
            print_test_result 0 "RabbitMQ management API test passed"
        else
            print_test_result 1 "RabbitMQ management API test failed"
        fi
    else
        print_test_result 1 "RabbitMQ port-forward failed"
    fi
    
    kill $pf_pid 2>/dev/null || true
    sleep 1
}

# Function to test API Gateway routing
test_api_gateway_routing() {
    print_status "Testing API Gateway routing..."
    
    kubectl port-forward -n $NAMESPACE_STAGING service/api-gateway 8080:80 > /dev/null 2>&1 &
    local pf_pid=$!
    
    if wait_for_port_forward 8080; then
        # Test main health endpoint
        if curl -f -s "http://localhost:8080/health" > /dev/null; then
            print_test_result 0 "API Gateway main health endpoint test passed"
        else
            print_test_result 1 "API Gateway main health endpoint test failed"
        fi
        
        # Test service routing
        local services=("auth" "projects" "risks" "models" "policies" "evaluations" "notifications" "reports")
        
        for service in "${services[@]}"; do
            if curl -f -s "http://localhost:8080/api/$service/health" > /dev/null; then
                print_test_result 0 "API Gateway routing to $service test passed"
            else
                print_test_result 1 "API Gateway routing to $service test failed"
            fi
        done
    else
        print_test_result 1 "API Gateway port-forward failed"
    fi
    
    kill $pf_pid 2>/dev/null || true
    sleep 1
}

# Function to test monitoring stack
test_monitoring_stack() {
    print_status "Testing monitoring stack..."
    
    # Test Prometheus
    kubectl port-forward -n $NAMESPACE_MONITORING service/prometheus 9090:9090 > /dev/null 2>&1 &
    local prom_pid=$!
    
    if wait_for_port_forward 9090; then
        if curl -f -s "http://localhost:9090/api/v1/targets" > /dev/null; then
            print_test_result 0 "Prometheus API test passed"
        else
            print_test_result 1 "Prometheus API test failed"
        fi
        
        # Test if Prometheus is collecting metrics
        if curl -s "http://localhost:9090/api/v1/query?query=up" | grep -q "success"; then
            print_test_result 0 "Prometheus metrics collection test passed"
        else
            print_test_result 1 "Prometheus metrics collection test failed"
        fi
    else
        print_test_result 1 "Prometheus port-forward failed"
    fi
    
    kill $prom_pid 2>/dev/null || true
    sleep 1
    
    # Test Grafana
    kubectl port-forward -n $NAMESPACE_MONITORING service/grafana 3000:3000 > /dev/null 2>&1 &
    local grafana_pid=$!
    
    if wait_for_port_forward 3000; then
        if curl -f -s "http://localhost:3000/api/health" > /dev/null; then
            print_test_result 0 "Grafana health test passed"
        else
            print_test_result 1 "Grafana health test failed"
        fi
    else
        print_test_result 1 "Grafana port-forward failed"
    fi
    
    kill $grafana_pid 2>/dev/null || true
    sleep 1
}

# Function to test service scaling
test_service_scaling() {
    print_status "Testing service scaling..."
    
    # Scale auth-service to 3 replicas
    kubectl scale deployment auth-service --replicas=3 -n $NAMESPACE_STAGING
    
    # Wait for scaling to complete
    if kubectl wait --for=condition=Available deployment/auth-service -n $NAMESPACE_STAGING --timeout=120s > /dev/null 2>&1; then
        # Check if all replicas are ready
        local ready_replicas=$(kubectl get deployment auth-service -n $NAMESPACE_STAGING -o jsonpath='{.status.readyReplicas}')
        if [ "$ready_replicas" = "3" ]; then
            print_test_result 0 "Service scaling up test passed"
        else
            print_test_result 1 "Service scaling up test failed (ready: $ready_replicas/3)"
        fi
    else
        print_test_result 1 "Service scaling up test failed (timeout)"
    fi
    
    # Scale back to 2 replicas
    kubectl scale deployment auth-service --replicas=2 -n $NAMESPACE_STAGING
    
    if kubectl wait --for=condition=Available deployment/auth-service -n $NAMESPACE_STAGING --timeout=120s > /dev/null 2>&1; then
        local ready_replicas=$(kubectl get deployment auth-service -n $NAMESPACE_STAGING -o jsonpath='{.status.readyReplicas}')
        if [ "$ready_replicas" = "2" ]; then
            print_test_result 0 "Service scaling down test passed"
        else
            print_test_result 1 "Service scaling down test failed (ready: $ready_replicas/2)"
        fi
    else
        print_test_result 1 "Service scaling down test failed (timeout)"
    fi
}

# Function to test rollback procedures
test_rollback_procedures() {
    print_status "Testing rollback procedures..."
    
    # Get current image of auth-service
    local current_image=$(kubectl get deployment auth-service -n $NAMESPACE_STAGING -o jsonpath='{.spec.template.spec.containers[0].image}')
    
    # Update to a test image
    kubectl set image deployment/auth-service auth-service=verifywise/auth-service:rollback-test -n $NAMESPACE_STAGING
    
    # Wait for rollout
    if kubectl rollout status deployment/auth-service -n $NAMESPACE_STAGING --timeout=120s > /dev/null 2>&1; then
        print_test_result 0 "Service update test passed"
    else
        print_test_result 1 "Service update test failed"
    fi
    
    # Rollback to previous version
    kubectl rollout undo deployment/auth-service -n $NAMESPACE_STAGING
    
    # Wait for rollback
    if kubectl rollout status deployment/auth-service -n $NAMESPACE_STAGING --timeout=120s > /dev/null 2>&1; then
        # Verify we're back to original image
        local rolled_back_image=$(kubectl get deployment auth-service -n $NAMESPACE_STAGING -o jsonpath='{.spec.template.spec.containers[0].image}')
        if [ "$rolled_back_image" = "$current_image" ]; then
            print_test_result 0 "Service rollback test passed"
        else
            print_test_result 1 "Service rollback test failed (image mismatch)"
        fi
    else
        print_test_result 1 "Service rollback test failed (timeout)"
    fi
}

# Function to test resource limits and requests
test_resource_constraints() {
    print_status "Testing resource constraints..."
    
    # Check if all pods have resource limits and requests
    local pods_without_limits=0
    local pods_without_requests=0
    
    for pod in $(kubectl get pods -n $NAMESPACE_STAGING -o name); do
        # Check limits
        if ! kubectl get $pod -n $NAMESPACE_STAGING -o jsonpath='{.spec.containers[*].resources.limits}' | grep -q "cpu\|memory"; then
            ((pods_without_limits++))
        fi
        
        # Check requests
        if ! kubectl get $pod -n $NAMESPACE_STAGING -o jsonpath='{.spec.containers[*].resources.requests}' | grep -q "cpu\|memory"; then
            ((pods_without_requests++))
        fi
    done
    
    if [ $pods_without_limits -eq 0 ]; then
        print_test_result 0 "Resource limits test passed"
    else
        print_test_result 1 "Resource limits test failed ($pods_without_limits pods without limits)"
    fi
    
    if [ $pods_without_requests -eq 0 ]; then
        print_test_result 0 "Resource requests test passed"
    else
        print_test_result 1 "Resource requests test failed ($pods_without_requests pods without requests)"
    fi
}

# Function to test security configurations
test_security_configurations() {
    print_status "Testing security configurations..."
    
    # Check if pods are running as non-root
    local pods_as_root=0
    
    for pod in $(kubectl get pods -n $NAMESPACE_STAGING -o name); do
        local security_context=$(kubectl get $pod -n $NAMESPACE_STAGING -o jsonpath='{.spec.containers[*].securityContext.runAsNonRoot}')
        if [ "$security_context" != "true" ]; then
            ((pods_as_root++))
        fi
    done
    
    if [ $pods_as_root -eq 0 ]; then
        print_test_result 0 "Non-root security test passed"
    else
        print_test_result 1 "Non-root security test failed ($pods_as_root pods running as root)"
    fi
    
    # Check if network policies exist
    local network_policies=$(kubectl get networkpolicies -n $NAMESPACE_STAGING --no-headers | wc -l)
    if [ $network_policies -gt 0 ]; then
        print_test_result 0 "Network policies test passed"
    else
        print_test_result 1 "Network policies test failed (no policies found)"
    fi
}

# Function to run load tests
run_load_tests() {
    print_status "Running basic load tests..."
    
    kubectl port-forward -n $NAMESPACE_STAGING service/api-gateway 8080:80 > /dev/null 2>&1 &
    local pf_pid=$!
    
    if wait_for_port_forward 8080; then
        # Simple load test using curl in parallel
        print_status "Running concurrent requests test..."
        
        local success_count=0
        local total_requests=50
        
        for i in $(seq 1 $total_requests); do
            if curl -f -s "http://localhost:8080/health" > /dev/null; then
                ((success_count++))
            fi &
        done
        
        # Wait for all background jobs to complete
        wait
        
        local success_rate=$((success_count * 100 / total_requests))
        
        if [ $success_rate -ge 95 ]; then
            print_test_result 0 "Load test passed (${success_rate}% success rate)"
        else
            print_test_result 1 "Load test failed (${success_rate}% success rate)"
        fi
    else
        print_test_result 1 "Load test failed (port-forward failed)"
    fi
    
    kill $pf_pid 2>/dev/null || true
    sleep 1
}

# Function to test data persistence
test_data_persistence() {
    print_status "Testing data persistence..."
    
    # Test PostgreSQL data persistence by creating a test table
    if kubectl exec -n $NAMESPACE_DATA deployment/postgres -- psql -U verifywise -d verifywise_staging -c "CREATE TABLE IF NOT EXISTS test_persistence (id SERIAL PRIMARY KEY, data TEXT);" > /dev/null 2>&1; then
        if kubectl exec -n $NAMESPACE_DATA deployment/postgres -- psql -U verifywise -d verifywise_staging -c "INSERT INTO test_persistence (data) VALUES ('test_data');" > /dev/null 2>&1; then
            if kubectl exec -n $NAMESPACE_DATA deployment/postgres -- psql -U verifywise -d verifywise_staging -c "SELECT COUNT(*) FROM test_persistence;" | grep -q "1"; then
                print_test_result 0 "PostgreSQL data persistence test passed"
            else
                print_test_result 1 "PostgreSQL data persistence test failed (data not found)"
            fi
        else
            print_test_result 1 "PostgreSQL data persistence test failed (insert failed)"
        fi
    else
        print_test_result 1 "PostgreSQL data persistence test failed (table creation failed)"
    fi
    
    # Test Redis data persistence
    if kubectl exec -n $NAMESPACE_DATA deployment/redis -- redis-cli set test_key "test_value" > /dev/null 2>&1; then
        if kubectl exec -n $NAMESPACE_DATA deployment/redis -- redis-cli get test_key | grep -q "test_value"; then
            print_test_result 0 "Redis data persistence test passed"
        else
            print_test_result 1 "Redis data persistence test failed (data not found)"
        fi
    else
        print_test_result 1 "Redis data persistence test failed (set failed)"
    fi
}

# Function to test service discovery
test_service_discovery() {
    print_status "Testing service discovery..."
    
    # Test if services can resolve each other by DNS
    if kubectl exec -n $NAMESPACE_STAGING deployment/auth-service -- nslookup project-service.$NAMESPACE_STAGING.svc.cluster.local > /dev/null 2>&1; then
        print_test_result 0 "Service discovery test passed"
    else
        print_test_result 1 "Service discovery test failed"
    fi
}

# Function to run all tests
run_all_tests() {
    print_status "Starting comprehensive staging tests..."
    echo "============================================"
    
    # Infrastructure tests
    test_database_connectivity
    test_message_queue
    
    # Service tests
    test_service_health "auth-service" $NAMESPACE_STAGING 8001
    test_service_health "project-service" $NAMESPACE_STAGING 8003
    test_service_health "risk-service" $NAMESPACE_STAGING 8004
    test_service_health "model-service" $NAMESPACE_STAGING 8005
    test_service_health "policy-service" $NAMESPACE_STAGING 8006
    test_service_health "evaluation-service" $NAMESPACE_STAGING 8000
    test_service_health "notification-service" $NAMESPACE_STAGING 8007
    test_service_health "reporting-service" $NAMESPACE_STAGING 8008
    
    # API Gateway tests
    test_api_gateway_routing
    
    # Monitoring tests
    test_monitoring_stack
    
    # Operational tests
    test_service_scaling
    test_rollback_procedures
    
    # Security and resource tests
    test_resource_constraints
    test_security_configurations
    
    # Performance tests
    run_load_tests
    
    # Data tests
    test_data_persistence
    test_service_discovery
}

# Function to display test summary
show_test_summary() {
    echo ""
    echo "============================================"
    print_status "Test Summary"
    echo "============================================"
    echo -e "${BLUE}Total Tests:${NC} $TOTAL_TESTS"
    echo -e "${GREEN}Passed:${NC} $PASSED_TESTS"
    echo -e "${RED}Failed:${NC} $FAILED_TESTS"
    
    local success_rate=$((PASSED_TESTS * 100 / TOTAL_TESTS))
    echo -e "${BLUE}Success Rate:${NC} ${success_rate}%"
    
    if [ $FAILED_TESTS -eq 0 ]; then
        echo -e "\n${GREEN}🎉 All tests passed! Staging deployment is ready.${NC}"
        exit 0
    else
        echo -e "\n${RED}❌ Some tests failed. Please review and fix issues before proceeding.${NC}"
        exit 1
    fi
}

# Main function
main() {
    echo -e "${GREEN}VerifyWise Staging Test Suite${NC}"
    echo "============================="
    
    # Check if staging deployment exists
    if ! kubectl get namespace $NAMESPACE_STAGING > /dev/null 2>&1; then
        print_error "Staging namespace not found. Please deploy to staging first."
        exit 1
    fi
    
    run_all_tests
    show_test_summary
}

# Handle script arguments
case "${1:-}" in
    "health")
        test_service_health "auth-service" $NAMESPACE_STAGING 8001
        test_service_health "project-service" $NAMESPACE_STAGING 8003
        ;;
    "database")
        test_database_connectivity
        ;;
    "monitoring")
        test_monitoring_stack
        ;;
    "scaling")
        test_service_scaling
        ;;
    "rollback")
        test_rollback_procedures
        ;;
    "load")
        run_load_tests
        ;;
    "security")
        test_security_configurations
        ;;
    "")
        main
        ;;
    *)
        echo "Usage: $0 [health|database|monitoring|scaling|rollback|load|security]"
        echo "  Run without arguments to run all tests"
        exit 1
        ;;
esac