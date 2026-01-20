#!/bin/bash

# Backward Compatibility Test Script
# 
# This script runs comprehensive backward compatibility tests for the microservices migration.
# It validates that all existing frontend API calls continue to work correctly.
#
# Requirements: 1.3, 10.3

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
API_GATEWAY_URL=${API_GATEWAY_URL:-"http://localhost:8080"}
NAMESPACE=${NAMESPACE:-"verifywise-dev"}
TIMEOUT=${TIMEOUT:-"300"}

echo -e "${BLUE}🚀 Starting Backward Compatibility Tests${NC}"
echo "API Gateway URL: $API_GATEWAY_URL"
echo "Kubernetes Namespace: $NAMESPACE"
echo "Timeout: ${TIMEOUT}s"
echo ""

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo -e "${BLUE}🔍 Checking prerequisites...${NC}"

if ! command_exists kubectl; then
    echo -e "${RED}❌ kubectl is not installed${NC}"
    exit 1
fi

if ! command_exists node; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    exit 1
fi

if ! command_exists npm; then
    echo -e "${RED}❌ npm is not installed${NC}"
    exit 1
fi

echo -e "${GREEN}✅ All prerequisites are available${NC}"

# Check if API Gateway is accessible
echo -e "${BLUE}🔍 Checking API Gateway accessibility...${NC}"
if curl -s --max-time 10 "$API_GATEWAY_URL/health" > /dev/null; then
    echo -e "${GREEN}✅ API Gateway is accessible${NC}"
else
    echo -e "${RED}❌ API Gateway is not accessible at $API_GATEWAY_URL${NC}"
    echo "Please ensure the API Gateway is running and accessible."
    exit 1
fi

# Check Kubernetes connectivity
echo -e "${BLUE}🔍 Checking Kubernetes connectivity...${NC}"
if kubectl get namespace "$NAMESPACE" > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Kubernetes namespace '$NAMESPACE' is accessible${NC}"
else
    echo -e "${YELLOW}⚠️  Kubernetes namespace '$NAMESPACE' is not accessible${NC}"
    echo "Some tests may not work properly without Kubernetes access."
fi

# Install dependencies if needed
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEST_DIR="$(dirname "$SCRIPT_DIR")/tests"

if [ -f "$TEST_DIR/package.json" ]; then
    echo -e "${BLUE}📦 Installing test dependencies...${NC}"
    cd "$TEST_DIR"
    npm install --silent
    cd - > /dev/null
fi

# Run the comprehensive backward compatibility validation
echo -e "${BLUE}🧪 Running comprehensive backward compatibility tests...${NC}"
echo ""

export API_GATEWAY_URL="$API_GATEWAY_URL"
export NAMESPACE="$NAMESPACE"

# Run the TypeScript validation script
if command_exists ts-node; then
    timeout "$TIMEOUT" ts-node "$SCRIPT_DIR/validate-backward-compatibility.ts"
    TEST_EXIT_CODE=$?
elif command_exists npx; then
    timeout "$TIMEOUT" npx ts-node "$SCRIPT_DIR/validate-backward-compatibility.ts"
    TEST_EXIT_CODE=$?
else
    echo -e "${RED}❌ Neither ts-node nor npx is available${NC}"
    echo "Please install ts-node globally: npm install -g ts-node"
    exit 1
fi

# Handle test results
if [ $TEST_EXIT_CODE -eq 0 ]; then
    echo ""
    echo -e "${GREEN}🎉 All backward compatibility tests passed!${NC}"
    echo -e "${GREEN}   The microservices migration maintains full backward compatibility.${NC}"
    exit 0
elif [ $TEST_EXIT_CODE -eq 124 ]; then
    echo ""
    echo -e "${RED}❌ Tests timed out after ${TIMEOUT} seconds${NC}"
    echo -e "${RED}   This may indicate performance issues or hanging requests.${NC}"
    exit 1
else
    echo ""
    echo -e "${RED}❌ Some backward compatibility tests failed!${NC}"
    echo -e "${RED}   Review the test output above and fix issues before proceeding.${NC}"
    exit 1
fi