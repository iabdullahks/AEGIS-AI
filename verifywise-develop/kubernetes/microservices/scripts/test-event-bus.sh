#!/bin/bash

# Test Event Bus (RabbitMQ) Deployment
# This script verifies that RabbitMQ is properly deployed and configured

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Testing RabbitMQ Event Bus${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Function to run a test
run_test() {
    local test_name="$1"
    local test_command="$2"
    
    echo -e "${YELLOW}Testing: ${test_name}${NC}"
    
    if eval "$test_command" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ PASSED${NC}"
        ((TESTS_PASSED++))
        return 0
    else
        echo -e "${RED}✗ FAILED${NC}"
        ((TESTS_FAILED++))
        return 1
    fi
}

# Function to run a test with output
run_test_with_output() {
    local test_name="$1"
    local test_command="$2"
    
    echo -e "${YELLOW}Testing: ${test_name}${NC}"
    
    local output
    output=$(eval "$test_command" 2>&1)
    local exit_code=$?
    
    if [ $exit_code -eq 0 ]; then
        echo -e "${GREEN}✓ PASSED${NC}"
        echo "$output"
        ((TESTS_PASSED++))
        return 0
    else
        echo -e "${RED}✗ FAILED${NC}"
        echo "$output"
        ((TESTS_FAILED++))
        return 1
    fi
}

echo -e "${BLUE}1. Infrastructure Tests${NC}"
echo "-----------------------------------"

# Test 1: Check if namespace exists
run_test "Namespace 'verifywise' exists" \
    "kubectl get namespace verifywise"

# Test 2: Check if RabbitMQ pod is running
run_test "RabbitMQ pod is running" \
    "kubectl get pods -n verifywise -l app=rabbitmq -o jsonpath='{.items[0].status.phase}' | grep -q Running"

# Test 3: Check if RabbitMQ service exists
run_test "RabbitMQ service exists" \
    "kubectl get svc -n verifywise rabbitmq"

# Test 4: Check if RabbitMQ PVC exists
run_test "RabbitMQ PVC exists" \
    "kubectl get pvc -n verifywise rabbitmq-data"

# Test 5: Check if RabbitMQ secret exists
run_test "RabbitMQ secret exists" \
    "kubectl get secret -n verifywise rabbitmq-secret"

echo ""
echo -e "${BLUE}2. RabbitMQ Health Tests${NC}"
echo "-----------------------------------"

# Test 6: RabbitMQ ping
run_test "RabbitMQ responds to ping" \
    "kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics -q ping"

# Test 7: RabbitMQ is running
run_test "RabbitMQ is running" \
    "kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics -q check_running"

# Test 8: RabbitMQ node health
run_test "RabbitMQ node is healthy" \
    "kubectl exec -n verifywise rabbitmq-0 -- rabbitmq-diagnostics -q node_health_check"

echo ""
echo -e "${BLUE}3. Configuration Tests${NC}"
echo "-----------------------------------"

# Get credentials
RABBITMQ_USER=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d)
RABBITMQ_PASS=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d)

# Test 9: Check exchanges
echo -e "${YELLOW}Testing: Required exchanges exist${NC}"
EXCHANGES=$(kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list exchanges name -f tsv)

REQUIRED_EXCHANGES=("user.events" "project.events" "risk.events" "model.events" "policy.events" "evaluation.events" "notification.events" "dlx")
ALL_EXCHANGES_EXIST=true

for exchange in "${REQUIRED_EXCHANGES[@]}"; do
    if echo "$EXCHANGES" | grep -q "^$exchange$"; then
        echo "  ✓ $exchange"
    else
        echo "  ✗ $exchange (missing)"
        ALL_EXCHANGES_EXIST=false
    fi
done

if [ "$ALL_EXCHANGES_EXIST" = true ]; then
    echo -e "${GREEN}✓ PASSED${NC}"
    ((TESTS_PASSED++))
else
    echo -e "${RED}✗ FAILED${NC}"
    ((TESTS_FAILED++))
fi

# Test 10: Check dead letter queues
echo -e "${YELLOW}Testing: Dead letter queues exist${NC}"
QUEUES=$(kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" list queues name -f tsv)

REQUIRED_DLQS=("user.events.dlq" "project.events.dlq" "risk.events.dlq" "model.events.dlq" "policy.events.dlq" "evaluation.events.dlq" "notification.events.dlq")
ALL_DLQS_EXIST=true

for dlq in "${REQUIRED_DLQS[@]}"; do
    if echo "$QUEUES" | grep -q "^$dlq$"; then
        echo "  ✓ $dlq"
    else
        echo "  ✗ $dlq (missing)"
        ALL_DLQS_EXIST=false
    fi
done

if [ "$ALL_DLQS_EXIST" = true ]; then
    echo -e "${GREEN}✓ PASSED${NC}"
    ((TESTS_PASSED++))
else
    echo -e "${RED}✗ FAILED${NC}"
    ((TESTS_FAILED++))
fi

# Test 11: Check example service queues
echo -e "${YELLOW}Testing: Example service queues exist${NC}"
EXAMPLE_QUEUES=("notification-service.user.events" "notification-service.project.events" "risk-service.project.events" "evaluation-service.model.events")
EXAMPLE_QUEUES_EXIST=0

for queue in "${EXAMPLE_QUEUES[@]}"; do
    if echo "$QUEUES" | grep -q "^$queue$"; then
        echo "  ✓ $queue"
        ((EXAMPLE_QUEUES_EXIST++))
    else
        echo "  ✗ $queue (missing)"
    fi
done

if [ $EXAMPLE_QUEUES_EXIST -gt 0 ]; then
    echo -e "${GREEN}✓ PASSED (${EXAMPLE_QUEUES_EXIST}/${#EXAMPLE_QUEUES[@]} queues found)${NC}"
    ((TESTS_PASSED++))
else
    echo -e "${RED}✗ FAILED${NC}"
    ((TESTS_FAILED++))
fi

echo ""
echo -e "${BLUE}4. Connectivity Tests${NC}"
echo "-----------------------------------"

# Test 12: AMQP port is accessible
run_test "AMQP port (5672) is accessible" \
    "kubectl exec -n verifywise rabbitmq-0 -- nc -zv localhost 5672"

# Test 13: Management port is accessible
run_test "Management port (15672) is accessible" \
    "kubectl exec -n verifywise rabbitmq-0 -- nc -zv localhost 15672"

# Test 14: Prometheus metrics port is accessible
run_test "Prometheus metrics port (15692) is accessible" \
    "kubectl exec -n verifywise rabbitmq-0 -- nc -zv localhost 15692"

echo ""
echo -e "${BLUE}5. Functional Tests${NC}"
echo "-----------------------------------"

# Test 15: Publish and consume a test message
echo -e "${YELLOW}Testing: Publish and consume test message${NC}"

# Create a test queue
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
    declare queue name=test-queue durable=false auto_delete=true > /dev/null 2>&1

# Bind to user.events exchange
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
    declare binding source=user.events destination=test-queue routing_key="user.test" > /dev/null 2>&1

# Publish a test message
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
    publish exchange=user.events routing_key="user.test" payload="test message" > /dev/null 2>&1

# Wait a moment for message to be delivered
sleep 2

# Check if message was delivered
MESSAGE_COUNT=$(kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
    list queues name messages -f tsv | grep "^test-queue" | awk '{print $2}')

if [ "$MESSAGE_COUNT" = "1" ]; then
    echo -e "${GREEN}✓ PASSED (message delivered)${NC}"
    ((TESTS_PASSED++))
else
    echo -e "${RED}✗ FAILED (message not delivered, count: $MESSAGE_COUNT)${NC}"
    ((TESTS_FAILED++))
fi

# Clean up test queue
kubectl exec -n verifywise rabbitmq-0 -- rabbitmqadmin -u "$RABBITMQ_USER" -p "$RABBITMQ_PASS" \
    delete queue name=test-queue > /dev/null 2>&1

echo ""
echo -e "${BLUE}6. Monitoring Tests${NC}"
echo "-----------------------------------"

# Test 16: Prometheus metrics endpoint
run_test "Prometheus metrics endpoint responds" \
    "kubectl exec -n verifywise rabbitmq-0 -- wget -q -O - http://localhost:15692/metrics | grep -q rabbitmq"

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Test Summary${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

TOTAL_TESTS=$((TESTS_PASSED + TESTS_FAILED))
echo "Total Tests: $TOTAL_TESTS"
echo -e "${GREEN}Passed: $TESTS_PASSED${NC}"
echo -e "${RED}Failed: $TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ All tests passed!${NC}"
    echo ""
    echo -e "${BLUE}Event Bus is ready for use${NC}"
    echo ""
    echo "Access Information:"
    echo "  AMQP URL: amqp://$RABBITMQ_USER:****@rabbitmq.verifywise.svc.cluster.local:5672"
    echo "  Management UI: kubectl port-forward -n verifywise svc/rabbitmq 15672:15672"
    echo "  Prometheus: http://rabbitmq.verifywise.svc.cluster.local:15692/metrics"
    exit 0
else
    echo -e "${RED}✗ Some tests failed${NC}"
    echo ""
    echo "Troubleshooting:"
    echo "  1. Check RabbitMQ logs: kubectl logs -n verifywise rabbitmq-0"
    echo "  2. Check pod status: kubectl describe pod -n verifywise rabbitmq-0"
    echo "  3. Check setup job: kubectl logs -n verifywise job/rabbitmq-setup"
    echo "  4. Review EVENT_BUS_README.md for more information"
    exit 1
fi
