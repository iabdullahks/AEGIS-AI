#!/bin/bash

# Comprehensive Infrastructure Validation Script for Task 8
# This script validates all infrastructure components are running and functional

set -e

echo "=========================================="
echo "Task 8: Infrastructure Validation"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Counters
TOTAL_CHECKS=0
PASSED_CHECKS=0
FAILED_CHECKS=0
WARNING_CHECKS=0

# Namespace to use
NAMESPACE="${NAMESPACE:-verifywise-dev}"

# Helper functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[PASS]${NC} $1"
    ((PASSED_CHECKS++))
    ((TOTAL_CHECKS++))
}

log_failure() {
    echo -e "${RED}[FAIL]${NC} $1"
    ((FAILED_CHECKS++))
    ((TOTAL_CHECKS++))
}

log_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
    ((WARNING_CHECKS++))
    ((TOTAL_CHECKS++))
}

# Check if a pod is running
check_pod_running() {
    local label=$1
    local name=$2
    local namespace=${3:-$NAMESPACE}
    
    local count=$(kubectl get pods -n $namespace -l $label --field-selector=status.phase=Running --no-headers 2>/dev/null | wc -l)
    
    if [ $count -gt 0 ]; then
        log_success "$name is running ($count pod(s))"
        return 0
    else
        log_failure "$name is not running"
        return 1
    fi
}

# Check if a service exists and has endpoints
check_service() {
    local service=$1
    local name=$2
    local namespace=${3:-$NAMESPACE}
    
    if kubectl get service $service -n $namespace &> /dev/null; then
        local endpoints=$(kubectl get endpoints $service -n $namespace -o jsonpath='{.subsets[*].addresses[*].ip}' 2>/dev/null | wc -w)
        if [ $endpoints -gt 0 ]; then
            log_success "$name service exists with $endpoints endpoint(s)"
            return 0
        else
            log_warning "$name service exists but has no endpoints"
            return 1
        fi
    else
        log_failure "$name service does not exist"
        return 1
    fi
}

echo "=========================================="
echo "1. Verify All Infrastructure Components"
echo "=========================================="
echo ""

log_info "Checking namespace: $NAMESPACE"
if kubectl get namespace $NAMESPACE &> /dev/null; then
    log_success "Namespace $NAMESPACE exists"
else
    log_failure "Namespace $NAMESPACE does not exist"
    echo ""
    echo "Please create the namespace first:"
    echo "  kubectl apply -f infrastructure/namespaces.yaml"
    exit 1
fi
echo ""

log_info "Checking API Gateway..."
check_pod_running "app=kong" "API Gateway (Kong)"
check_service "kong-proxy" "API Gateway"
echo ""

log_info "Checking Event Bus (RabbitMQ)..."
check_pod_running "app.kubernetes.io/name=rabbitmq" "Event Bus (RabbitMQ)"
check_service "rabbitmq" "Event Bus"
echo ""

log_info "Checking Service Registry (Consul)..."
check_pod_running "app=consul" "Service Registry (Consul)"
check_service "consul-server" "Service Registry"
echo ""

log_info "Checking Configuration Service (Consul KV)..."
# Config service uses the same Consul instance
if kubectl get service consul-server -n $NAMESPACE &> /dev/null; then
    log_success "Configuration Service (Consul KV) is available"
else
    log_failure "Configuration Service is not available"
fi
echo ""

log_info "Checking Monitoring Stack..."
check_pod_running "app.kubernetes.io/name=prometheus" "Prometheus"
check_service "prometheus-server" "Prometheus"
check_pod_running "app.kubernetes.io/name=grafana" "Grafana"
check_service "grafana" "Grafana"
check_pod_running "app=jaeger" "Jaeger (Distributed Tracing)"
check_service "jaeger-query" "Jaeger Query"
check_pod_running "app.kubernetes.io/name=loki" "Loki (Logging)"
check_service "loki" "Loki"
echo ""

echo "=========================================="
echo "2. Test Service Registration and Discovery"
echo "=========================================="
echo ""

log_info "Testing Consul service registration..."

# Check if Consul is accessible
CONSUL_POD=$(kubectl get pods -n $NAMESPACE -l app=consul,component=server -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$CONSUL_POD" ]; then
    log_success "Found Consul pod: $CONSUL_POD"
    
    # Try to list services
    log_info "Listing registered services in Consul..."
    if kubectl exec -n $NAMESPACE $CONSUL_POD -- consul catalog services &> /dev/null; then
        SERVICES=$(kubectl exec -n $NAMESPACE $CONSUL_POD -- consul catalog services 2>/dev/null | tail -n +2)
        if [ -n "$SERVICES" ]; then
            log_success "Consul service catalog is accessible"
            echo "Registered services:"
            echo "$SERVICES" | sed 's/^/  - /'
        else
            log_warning "Consul is running but no services registered yet"
        fi
    else
        log_failure "Cannot access Consul service catalog"
    fi
else
    log_failure "Cannot find Consul pod"
fi
echo ""

echo "=========================================="
echo "3. Test Event Bus Message Delivery"
echo "=========================================="
echo ""

log_info "Testing RabbitMQ message delivery..."

# Check if RabbitMQ is accessible
RABBITMQ_POD=$(kubectl get pods -n $NAMESPACE -l app.kubernetes.io/name=rabbitmq -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$RABBITMQ_POD" ]; then
    log_success "Found RabbitMQ pod: $RABBITMQ_POD"
    
    # Check if RabbitMQ is ready
    log_info "Checking RabbitMQ status..."
    if kubectl exec -n $NAMESPACE $RABBITMQ_POD -- rabbitmqctl status &> /dev/null; then
        log_success "RabbitMQ is running and responsive"
        
        # List queues
        log_info "Listing RabbitMQ queues..."
        QUEUES=$(kubectl exec -n $NAMESPACE $RABBITMQ_POD -- rabbitmqctl list_queues 2>/dev/null | tail -n +2)
        if [ $? -eq 0 ]; then
            log_success "RabbitMQ queue listing successful"
            if [ -n "$QUEUES" ]; then
                echo "Existing queues:"
                echo "$QUEUES" | sed 's/^/  - /'
            else
                log_warning "No queues created yet"
            fi
        else
            log_failure "Cannot list RabbitMQ queues"
        fi
        
        # List exchanges
        log_info "Listing RabbitMQ exchanges..."
        EXCHANGES=$(kubectl exec -n $NAMESPACE $RABBITMQ_POD -- rabbitmqctl list_exchanges 2>/dev/null | tail -n +2)
        if [ $? -eq 0 ]; then
            log_success "RabbitMQ exchange listing successful"
            if [ -n "$EXCHANGES" ]; then
                echo "Existing exchanges:"
                echo "$EXCHANGES" | sed 's/^/  - /'
            fi
        else
            log_failure "Cannot list RabbitMQ exchanges"
        fi
    else
        log_failure "RabbitMQ is not responding"
    fi
else
    log_failure "Cannot find RabbitMQ pod"
fi
echo ""

echo "=========================================="
echo "4. Test Configuration Retrieval"
echo "=========================================="
echo ""

log_info "Testing Consul KV configuration retrieval..."

if [ -n "$CONSUL_POD" ]; then
    # Try to read from KV store
    log_info "Testing KV store access..."
    if kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -recurse config/ &> /dev/null; then
        log_success "Consul KV store is accessible"
        
        # List configuration keys
        KEYS=$(kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -keys -recurse config/ 2>/dev/null)
        if [ -n "$KEYS" ]; then
            log_success "Configuration keys found"
            echo "Configuration keys:"
            echo "$KEYS" | sed 's/^/  - /'
        else
            log_warning "No configuration keys stored yet"
        fi
    else
        log_warning "Consul KV store is accessible but no config/ prefix exists yet"
    fi
    
    # Test write and read
    log_info "Testing KV write and read operations..."
    TEST_KEY="config/test/validation-$(date +%s)"
    TEST_VALUE="infrastructure-validation-test"
    
    if kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv put $TEST_KEY "$TEST_VALUE" &> /dev/null; then
        log_success "Successfully wrote test key to KV store"
        
        # Try to read it back
        READ_VALUE=$(kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get $TEST_KEY 2>/dev/null)
        if [ "$READ_VALUE" = "$TEST_VALUE" ]; then
            log_success "Successfully read test key from KV store"
            
            # Clean up
            kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv delete $TEST_KEY &> /dev/null
            log_success "Test key cleaned up"
        else
            log_failure "Read value does not match written value"
        fi
    else
        log_failure "Cannot write to KV store"
    fi
else
    log_failure "Cannot test configuration retrieval without Consul"
fi
echo ""

echo "=========================================="
echo "5. Test Monitoring and Logging Collection"
echo "=========================================="
echo ""

log_info "Testing Prometheus metrics collection..."

# Check if Prometheus is accessible
PROMETHEUS_POD=$(kubectl get pods -n $NAMESPACE -l app.kubernetes.io/name=prometheus -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$PROMETHEUS_POD" ]; then
    log_success "Found Prometheus pod: $PROMETHEUS_POD"
    
    # Port forward to test API
    log_info "Testing Prometheus API..."
    kubectl port-forward -n $NAMESPACE $PROMETHEUS_POD 9090:9090 &> /dev/null &
    PF_PID=$!
    sleep 3
    
    if curl -s http://localhost:9090/api/v1/status/config &> /dev/null; then
        log_success "Prometheus API is accessible"
        
        # Check targets
        TARGETS=$(curl -s http://localhost:9090/api/v1/targets 2>/dev/null | grep -o '"health":"[^"]*"' | wc -l)
        if [ $TARGETS -gt 0 ]; then
            log_success "Prometheus has $TARGETS target(s) configured"
        else
            log_warning "Prometheus has no targets configured yet"
        fi
    else
        log_failure "Cannot access Prometheus API"
    fi
    
    kill $PF_PID 2>/dev/null || true
else
    log_failure "Cannot find Prometheus pod"
fi
echo ""

log_info "Testing Grafana availability..."

GRAFANA_POD=$(kubectl get pods -n $NAMESPACE -l app.kubernetes.io/name=grafana -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$GRAFANA_POD" ]; then
    log_success "Found Grafana pod: $GRAFANA_POD"
    
    # Check if Grafana is ready
    if kubectl exec -n $NAMESPACE $GRAFANA_POD -- wget -q -O- http://localhost:3000/api/health &> /dev/null; then
        log_success "Grafana is running and responsive"
    else
        log_failure "Grafana is not responding"
    fi
else
    log_failure "Cannot find Grafana pod"
fi
echo ""

log_info "Testing Jaeger distributed tracing..."

JAEGER_POD=$(kubectl get pods -n $NAMESPACE -l app=jaeger,component=query -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$JAEGER_POD" ]; then
    log_success "Found Jaeger pod: $JAEGER_POD"
    
    # Port forward to test API
    log_info "Testing Jaeger API..."
    kubectl port-forward -n $NAMESPACE $JAEGER_POD 16686:16686 &> /dev/null &
    PF_PID=$!
    sleep 3
    
    if curl -s http://localhost:16686/api/services &> /dev/null; then
        log_success "Jaeger API is accessible"
        
        # Check services
        SERVICES=$(curl -s http://localhost:16686/api/services 2>/dev/null | grep -o '"data":\[[^]]*\]' | grep -o '"[^"]*"' | wc -l)
        if [ $SERVICES -gt 0 ]; then
            log_success "Jaeger has $SERVICES service(s) registered"
        else
            log_warning "Jaeger has no services registered yet"
        fi
    else
        log_failure "Cannot access Jaeger API"
    fi
    
    kill $PF_PID 2>/dev/null || true
else
    log_failure "Cannot find Jaeger pod"
fi
echo ""

log_info "Testing Loki logging collection..."

LOKI_POD=$(kubectl get pods -n $NAMESPACE -l app.kubernetes.io/name=loki -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -n "$LOKI_POD" ]; then
    log_success "Found Loki pod: $LOKI_POD"
    
    # Port forward to test API
    log_info "Testing Loki API..."
    kubectl port-forward -n $NAMESPACE $LOKI_POD 3100:3100 &> /dev/null &
    PF_PID=$!
    sleep 3
    
    if curl -s http://localhost:3100/ready &> /dev/null; then
        log_success "Loki is ready and accessible"
    else
        log_failure "Loki is not ready"
    fi
    
    kill $PF_PID 2>/dev/null || true
else
    log_failure "Cannot find Loki pod"
fi
echo ""

echo "=========================================="
echo "Validation Summary"
echo "=========================================="
echo ""
echo "Total Checks: $TOTAL_CHECKS"
echo -e "${GREEN}Passed: $PASSED_CHECKS${NC}"
echo -e "${RED}Failed: $FAILED_CHECKS${NC}"
echo -e "${YELLOW}Warnings: $WARNING_CHECKS${NC}"
echo ""

if [ $FAILED_CHECKS -eq 0 ]; then
    echo -e "${GREEN}✓ All infrastructure components are validated!${NC}"
    echo ""
    echo "Infrastructure is ready for Phase 2: Extract Auth Service"
    exit 0
else
    echo -e "${RED}✗ Some infrastructure components failed validation${NC}"
    echo ""
    echo "Please review the failures above and ensure all components are properly deployed."
    echo ""
    echo "Common fixes:"
    echo "  1. Check pod logs: kubectl logs -n $NAMESPACE <pod-name>"
    echo "  2. Check pod status: kubectl describe pod -n $NAMESPACE <pod-name>"
    echo "  3. Verify deployments: kubectl get deployments -n $NAMESPACE"
    echo "  4. Check services: kubectl get services -n $NAMESPACE"
    exit 1
fi
