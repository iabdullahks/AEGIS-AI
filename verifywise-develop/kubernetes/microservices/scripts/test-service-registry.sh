#!/bin/bash

# Test Service Registry (Consul) Script
# This script tests the Consul service registry deployment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Service Registry (Consul) Tests${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Function to print status messages
print_status() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to run a test
run_test() {
    local test_name="$1"
    local test_command="$2"
    
    echo -e "${YELLOW}Testing: $test_name${NC}"
    
    if eval "$test_command"; then
        print_status "$test_name - PASSED"
        ((TESTS_PASSED++))
        return 0
    else
        print_error "$test_name - FAILED"
        ((TESTS_FAILED++))
        return 1
    fi
}

# Get Consul pod name
CONSUL_POD=$(kubectl get pods -n "$NAMESPACE" -l app=consul -o jsonpath='{.items[0].metadata.name}')

if [ -z "$CONSUL_POD" ]; then
    print_error "No Consul pod found in namespace $NAMESPACE"
    exit 1
fi

echo "Using Consul pod: $CONSUL_POD"
echo ""

# Test 1: Check if Consul pod is running
echo -e "${YELLOW}Test 1: Consul Pod Status${NC}"
run_test "Consul pod is running" \
    "kubectl get pod -n $NAMESPACE $CONSUL_POD -o jsonpath='{.status.phase}' | grep -q 'Running'"
echo ""

# Test 2: Check if Consul service exists
echo -e "${YELLOW}Test 2: Consul Service${NC}"
run_test "Consul service exists" \
    "kubectl get svc -n $NAMESPACE consul &> /dev/null"
echo ""

# Test 3: Check Consul HTTP API
echo -e "${YELLOW}Test 3: Consul HTTP API${NC}"
run_test "Consul HTTP API is accessible" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- wget -q -O- http://localhost:8500/v1/status/leader | grep -q ':'"
echo ""

# Test 4: Check Consul cluster members
echo -e "${YELLOW}Test 4: Consul Cluster Members${NC}"
run_test "Consul cluster has members" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul members | grep -q 'alive'"
echo ""

# Test 5: Check Consul catalog
echo -e "${YELLOW}Test 5: Consul Catalog${NC}"
run_test "Consul catalog is accessible" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul catalog services &> /dev/null"
echo ""

# Test 6: Register a test service
echo -e "${YELLOW}Test 6: Service Registration${NC}"
TEST_SERVICE_JSON='{
  "Name": "test-service",
  "ID": "test-service-1",
  "Address": "127.0.0.1",
  "Port": 8080,
  "Tags": ["test"],
  "Check": {
    "HTTP": "http://127.0.0.1:8080/health",
    "Interval": "10s",
    "Timeout": "5s"
  }
}'

run_test "Register test service" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- sh -c 'echo '\''$TEST_SERVICE_JSON'\'' | consul services register -'"
echo ""

# Test 7: Verify service registration
echo -e "${YELLOW}Test 7: Service Discovery${NC}"
run_test "Discover registered test service" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul catalog services | grep -q 'test-service'"
echo ""

# Test 8: Query service health
echo -e "${YELLOW}Test 8: Service Health Query${NC}"
run_test "Query service health" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul health service test-service &> /dev/null"
echo ""

# Test 9: DNS resolution
echo -e "${YELLOW}Test 9: DNS Service Discovery${NC}"
run_test "DNS resolution for Consul service" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- nslookup consul.service.consul localhost | grep -q 'Address'"
echo ""

# Test 10: Deregister test service
echo -e "${YELLOW}Test 10: Service Deregistration${NC}"
run_test "Deregister test service" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul services deregister -id=test-service-1"
echo ""

# Test 11: Verify deregistration
echo -e "${YELLOW}Test 11: Verify Deregistration${NC}"
run_test "Verify test service is deregistered" \
    "! kubectl exec -n $NAMESPACE $CONSUL_POD -- consul catalog services | grep -q 'test-service'"
echo ""

# Test 12: Check Consul UI service
echo -e "${YELLOW}Test 12: Consul UI Service${NC}"
run_test "Consul UI service exists" \
    "kubectl get svc -n $NAMESPACE consul-ui &> /dev/null"
echo ""

# Test 13: Check ConfigMaps
echo -e "${YELLOW}Test 13: Configuration${NC}"
run_test "Health check config exists" \
    "kubectl get configmap -n $NAMESPACE service-registry-health-config &> /dev/null"
run_test "DNS config exists" \
    "kubectl get configmap -n $NAMESPACE service-registry-dns-config &> /dev/null"
run_test "Client config exists" \
    "kubectl get configmap -n $NAMESPACE consul-client-config &> /dev/null"
echo ""

# Test 14: Check RBAC
echo -e "${YELLOW}Test 14: RBAC Configuration${NC}"
run_test "Service account exists" \
    "kubectl get serviceaccount -n $NAMESPACE consul &> /dev/null"
run_test "Role exists" \
    "kubectl get role -n $NAMESPACE consul &> /dev/null"
run_test "RoleBinding exists" \
    "kubectl get rolebinding -n $NAMESPACE consul &> /dev/null"
echo ""

# Test 15: Check resource limits
echo -e "${YELLOW}Test 15: Resource Configuration${NC}"
run_test "Resource limits are set" \
    "kubectl get pod -n $NAMESPACE $CONSUL_POD -o jsonpath='{.spec.containers[0].resources.limits}' | grep -q 'memory'"
echo ""

# Test 16: Check health probes
echo -e "${YELLOW}Test 16: Health Probes${NC}"
run_test "Liveness probe is configured" \
    "kubectl get pod -n $NAMESPACE $CONSUL_POD -o jsonpath='{.spec.containers[0].livenessProbe}' | grep -q 'httpGet'"
run_test "Readiness probe is configured" \
    "kubectl get pod -n $NAMESPACE $CONSUL_POD -o jsonpath='{.spec.containers[0].readinessProbe}' | grep -q 'httpGet'"
echo ""

# Test 17: Check persistent storage
echo -e "${YELLOW}Test 17: Persistent Storage${NC}"
run_test "Persistent volume claim exists" \
    "kubectl get pvc -n $NAMESPACE | grep -q 'consul-data'"
echo ""

# Test 18: Test service-to-service communication
echo -e "${YELLOW}Test 18: Service Communication${NC}"
run_test "Consul service is accessible from within cluster" \
    "kubectl run test-client --image=busybox --rm -i --restart=Never -n $NAMESPACE -- wget -q -O- http://consul.$NAMESPACE.svc.cluster.local:8500/v1/status/leader | grep -q ':'"
echo ""

# Summary
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Test Summary${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "Tests Passed: ${GREEN}$TESTS_PASSED${NC}"
echo -e "Tests Failed: ${RED}$TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    print_status "All tests passed! Service Registry is working correctly."
    exit 0
else
    print_error "Some tests failed. Please check the output above."
    exit 1
fi
