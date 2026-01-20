#!/bin/bash

# Test Configuration Service Script
# This script tests the Configuration Service functionality

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Configuration Service Tests${NC}"
echo -e "${BLUE}========================================${NC}"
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

print_test() {
    echo -e "${BLUE}[TEST]${NC} $1"
}

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to run a test
run_test() {
    local test_name="$1"
    local test_command="$2"
    
    print_test "$test_name"
    
    if eval "$test_command" &> /dev/null; then
        print_status "PASSED: $test_name"
        ((TESTS_PASSED++))
        return 0
    else
        print_error "FAILED: $test_name"
        ((TESTS_FAILED++))
        return 1
    fi
}

# Get Consul pod name
CONSUL_POD=$(kubectl get pods -n "$NAMESPACE" -l app=consul -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)

if [ -z "$CONSUL_POD" ]; then
    print_error "Consul pod not found. Is Consul running?"
    exit 1
fi

echo "Using Consul pod: $CONSUL_POD"
echo ""

# Test 1: Check if Consul is accessible
echo -e "${YELLOW}Test Suite 1: Consul Connectivity${NC}"
run_test "Consul pod is running" \
    "kubectl get pod -n $NAMESPACE $CONSUL_POD -o jsonpath='{.status.phase}' | grep -q Running"

run_test "Consul HTTP API is accessible" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- curl -s http://localhost:8500/v1/status/leader | grep -q ':'"

run_test "Consul KV store is accessible" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/initialized"

echo ""

# Test 2: Check configuration initialization
echo -e "${YELLOW}Test Suite 2: Configuration Initialization${NC}"
run_test "Configuration initialized flag exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/initialized | grep -q true"

run_test "Global configurations exist" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -keys config/global/ | grep -q config/global"

run_test "Development environment configurations exist" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -keys config/dev/ | grep -q config/dev"

run_test "Staging environment configurations exist" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -keys config/staging/ | grep -q config/staging"

run_test "Production environment configurations exist" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -keys config/production/ | grep -q config/production"

echo ""

# Test 3: Check global configurations
echo -e "${YELLOW}Test Suite 3: Global Configurations${NC}"
run_test "Global database configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/global/database/connection_pool/min"

run_test "Global logging configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/global/logging/level"

run_test "Global monitoring configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/global/monitoring/metrics/enabled"

echo ""

# Test 4: Check service-specific configurations
echo -e "${YELLOW}Test Suite 4: Service-Specific Configurations${NC}"
run_test "Auth Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/auth-service/database/name"

run_test "Project Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/project-service/database/name"

run_test "Risk Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/risk-service/database/name"

run_test "Model Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/model-service/database/name"

run_test "Policy Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/policy-service/database/name"

run_test "Evaluation Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/evaluation-service/database/name"

run_test "Notification Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/notification-service/database/name"

run_test "Reporting Service configuration exists" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get config/dev/reporting-service/database/name"

echo ""

# Test 5: Configuration CRUD operations
echo -e "${YELLOW}Test Suite 5: Configuration CRUD Operations${NC}"

# Create
print_test "Create new configuration key"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv put config/test/key "test-value" &> /dev/null; then
    print_status "PASSED: Create new configuration key"
    ((TESTS_PASSED++))
else
    print_error "FAILED: Create new configuration key"
    ((TESTS_FAILED++))
fi

# Read
print_test "Read configuration key"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get config/test/key | grep -q "test-value"; then
    print_status "PASSED: Read configuration key"
    ((TESTS_PASSED++))
else
    print_error "FAILED: Read configuration key"
    ((TESTS_FAILED++))
fi

# Update
print_test "Update configuration key"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv put config/test/key "updated-value" &> /dev/null; then
    if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get config/test/key | grep -q "updated-value"; then
        print_status "PASSED: Update configuration key"
        ((TESTS_PASSED++))
    else
        print_error "FAILED: Update configuration key (value not updated)"
        ((TESTS_FAILED++))
    fi
else
    print_error "FAILED: Update configuration key"
    ((TESTS_FAILED++))
fi

# Delete
print_test "Delete configuration key"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv delete config/test/key &> /dev/null; then
    if ! kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get config/test/key &> /dev/null; then
        print_status "PASSED: Delete configuration key"
        ((TESTS_PASSED++))
    else
        print_error "FAILED: Delete configuration key (key still exists)"
        ((TESTS_FAILED++))
    fi
else
    print_error "FAILED: Delete configuration key"
    ((TESTS_FAILED++))
fi

echo ""

# Test 6: Configuration hierarchy
echo -e "${YELLOW}Test Suite 6: Configuration Hierarchy${NC}"

# Create hierarchical keys
kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv put config/test/service/database/host "localhost" &> /dev/null
kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv put config/test/service/database/port "5432" &> /dev/null
kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv put config/test/service/features/enabled "true" &> /dev/null

run_test "List keys with prefix" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -keys config/test/service/ | grep -q config/test/service"

run_test "Get recursive configurations" \
    "kubectl exec -n $NAMESPACE $CONSUL_POD -- consul kv get -recurse config/test/service/ | grep -q database"

# Cleanup
kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv delete -recurse config/test/ &> /dev/null

echo ""

# Test 7: Kubernetes resources
echo -e "${YELLOW}Test Suite 7: Kubernetes Resources${NC}"
run_test "ConfigMaps exist" \
    "kubectl get configmap -n $NAMESPACE -l app=config-service | grep -q config-service"

run_test "Secrets exist" \
    "kubectl get secret -n $NAMESPACE config-secrets"

run_test "ServiceAccount exists" \
    "kubectl get serviceaccount -n $NAMESPACE config-service-client"

run_test "Role exists" \
    "kubectl get role -n $NAMESPACE config-service-reader"

run_test "RoleBinding exists" \
    "kubectl get rolebinding -n $NAMESPACE config-service-reader-binding"

echo ""

# Test 8: Client library availability
echo -e "${YELLOW}Test Suite 8: Client Library Availability${NC}"
run_test "TypeScript client library exists" \
    "kubectl get configmap -n $NAMESPACE config-service-client-lib -o jsonpath='{.data.config-client\.ts}' | grep -q ConfigServiceClient"

run_test "Python client library exists" \
    "kubectl get configmap -n $NAMESPACE config-service-client-lib -o jsonpath='{.data.config-client\.py}' | grep -q ConfigServiceClient"

echo ""

# Test 9: Configuration export/import
echo -e "${YELLOW}Test Suite 9: Configuration Export/Import${NC}"

print_test "Export configurations"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv export config/ > /tmp/config-export-test.json 2>/dev/null; then
    if [ -s /tmp/config-export-test.json ]; then
        print_status "PASSED: Export configurations"
        ((TESTS_PASSED++))
    else
        print_error "FAILED: Export configurations (empty file)"
        ((TESTS_FAILED++))
    fi
else
    print_error "FAILED: Export configurations"
    ((TESTS_FAILED++))
fi

# Cleanup
rm -f /tmp/config-export-test.json

echo ""

# Test Summary
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Test Summary${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""
echo "Total Tests: $((TESTS_PASSED + TESTS_FAILED))"
echo -e "${GREEN}Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Failed: $TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}All tests passed! ✓${NC}"
    echo -e "${GREEN}========================================${NC}"
    exit 0
else
    echo -e "${RED}========================================${NC}"
    echo -e "${RED}Some tests failed! ✗${NC}"
    echo -e "${RED}========================================${NC}"
    exit 1
fi

