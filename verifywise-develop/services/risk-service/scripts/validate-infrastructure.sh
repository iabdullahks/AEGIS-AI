#!/bin/bash

# Infrastructure Integration Validation Script for Risk Service
# This script validates all infrastructure integrations

set -e

echo "=========================================="
echo "Risk Service Infrastructure Validation"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
RISK_SERVICE_URL=${RISK_SERVICE_URL:-http://localhost:3003}
CONSUL_URL=${CONSUL_URL:-http://localhost:8500}
SERVICE_NAME=${SERVICE_NAME:-risk-service}
SERVICE_ID=${SERVICE_ID:-risk-service-1}

echo "Configuration:"
echo "  Risk Service URL: $RISK_SERVICE_URL"
echo "  Consul URL: $CONSUL_URL"
echo "  Service Name: $SERVICE_NAME"
echo "  Service ID: $SERVICE_ID"
echo ""

# Check if Risk Service is running
echo "Checking if Risk Service is running..."
if curl -s -f "$RISK_SERVICE_URL/health" > /dev/null; then
    echo -e "${GREEN}✓${NC} Risk Service is running"
else
    echo -e "${RED}✗${NC} Risk Service is not running at $RISK_SERVICE_URL"
    echo "Please start the Risk Service first:"
    echo "  cd services/risk-service"
    echo "  npm run dev"
    exit 1
fi

# Check if Consul is running
echo "Checking if Consul is running..."
if curl -s -f "$CONSUL_URL/v1/status/leader" > /dev/null; then
    echo -e "${GREEN}✓${NC} Consul is running"
else
    echo -e "${YELLOW}⚠${NC} Consul is not running at $CONSUL_URL"
    echo "Some tests will be skipped. To run all tests, start Consul:"
    echo "  consul agent -dev"
fi

echo ""
echo "Running validation tests..."
echo ""

# Run TypeScript validation script
export RISK_SERVICE_URL
export CONSUL_URL
export SERVICE_NAME
export SERVICE_ID

ts-node scripts/validate-infrastructure.ts

echo ""
echo "Validation complete!"
