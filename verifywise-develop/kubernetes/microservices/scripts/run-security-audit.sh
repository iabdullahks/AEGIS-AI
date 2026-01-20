#!/bin/bash

# Comprehensive Security Audit Runner Script
# Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../" && pwd)"

echo -e "${BLUE}🔒 Microservices Security Audit${NC}"
echo "=================================="
echo ""

# Check prerequisites
echo -e "${BLUE}Checking prerequisites...${NC}"

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}❌ kubectl is not installed or not in PATH${NC}"
    echo "Please install kubectl to run Kubernetes security checks"
    exit 1
fi

# Check if Node.js and TypeScript are available
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    exit 1
fi

if ! command -v npx &> /dev/null; then
    echo -e "${RED}❌ npx is not available${NC}"
    exit 1
fi

# Check if ts-node is available
if ! npx ts-node --version &> /dev/null; then
    echo -e "${YELLOW}⚠️  ts-node not found, installing...${NC}"
    npm install -g ts-node typescript
fi

echo -e "${GREEN}✅ Prerequisites check passed${NC}"
echo ""

# Set environment variables if not already set
export API_GATEWAY_URL="${API_GATEWAY_URL:-http://localhost:8080}"
export TEST_USER_EMAIL="${TEST_USER_EMAIL:-test@verifywise.com}"
export TEST_USER_PASSWORD="${TEST_USER_PASSWORD:-TestPassword123!}"

echo -e "${BLUE}Configuration:${NC}"
echo "API Gateway URL: $API_GATEWAY_URL"
echo "Test User Email: $TEST_USER_EMAIL"
echo ""

# Check if Kubernetes cluster is accessible
echo -e "${BLUE}Checking Kubernetes cluster access...${NC}"
if kubectl cluster-info &> /dev/null; then
    echo -e "${GREEN}✅ Kubernetes cluster is accessible${NC}"
    
    # Check if verifywise-dev namespace exists
    if kubectl get namespace verifywise-dev &> /dev/null; then
        echo -e "${GREEN}✅ verifywise-dev namespace found${NC}"
    else
        echo -e "${YELLOW}⚠️  verifywise-dev namespace not found${NC}"
        echo "Some Kubernetes-specific tests may fail"
    fi
else
    echo -e "${YELLOW}⚠️  Kubernetes cluster not accessible${NC}"
    echo "Kubernetes-specific security tests will be skipped"
fi

echo ""

# Create reports directory
REPORTS_DIR="$SCRIPT_DIR/../reports"
mkdir -p "$REPORTS_DIR"

echo -e "${BLUE}Starting comprehensive security audit...${NC}"
echo ""

# Change to script directory for execution
cd "$SCRIPT_DIR"

# Run the comprehensive security audit
if npx ts-node run-security-audit.ts; then
    echo ""
    echo -e "${GREEN}🎉 Security audit completed successfully!${NC}"
    echo ""
    echo "Reports generated:"
    echo "  📄 Detailed JSON report: $REPORTS_DIR/comprehensive-security-audit-report.json"
    echo "  📄 Summary Markdown report: $REPORTS_DIR/security-audit-summary.md"
    echo ""
    echo "Next steps:"
    echo "  1. Review the detailed reports"
    echo "  2. Address any critical security issues"
    echo "  3. Implement recommended security improvements"
    echo "  4. Schedule regular security audits"
    echo ""
    exit 0
else
    echo ""
    echo -e "${RED}❌ Security audit failed or found critical issues${NC}"
    echo ""
    echo "Please review the audit results and address critical security issues before proceeding."
    echo ""
    echo "Reports available at:"
    echo "  📄 $REPORTS_DIR/comprehensive-security-audit-report.json"
    echo "  📄 $REPORTS_DIR/security-audit-summary.md"
    echo ""
    exit 1
fi