#!/bin/bash

# Risk Service Checkpoint Validation Script
# This script validates all aspects of the Risk Service

set -e

echo "╔════════════════════════════════════════════════════════════════════════════╗"
echo "║              RISK SERVICE CHECKPOINT VALIDATION                            ║"
echo "╚════════════════════════════════════════════════════════════════════════════╝"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
RISK_SERVICE_URL=${RISK_SERVICE_URL:-"http://localhost:3003"}
RABBITMQ_URL=${RABBITMQ_URL:-"amqp://localhost:5672"}

echo -e "${BLUE}Configuration:${NC}"
echo "  Risk Service URL: $RISK_SERVICE_URL"
echo "  RabbitMQ URL: $RABBITMQ_URL"
echo ""

# Check if Risk Service is running
echo -e "${BLUE}Checking if Risk Service is running...${NC}"
if curl -s -f "$RISK_SERVICE_URL/health" > /dev/null; then
    echo -e "${GREEN}✓ Risk Service is running${NC}"
else
    echo -e "${RED}✗ Risk Service is not running${NC}"
    echo ""
    echo "Please start the Risk Service first:"
    echo "  cd services/risk-service"
    echo "  npm run dev"
    exit 1
fi

# Check if RabbitMQ is running
echo -e "${BLUE}Checking if RabbitMQ is running...${NC}"
if nc -z localhost 5672 2>/dev/null; then
    echo -e "${GREEN}✓ RabbitMQ is running${NC}"
else
    echo -e "${YELLOW}⚠ RabbitMQ may not be running (some tests may fail)${NC}"
fi

echo ""
echo -e "${BLUE}Running validation tests...${NC}"
echo ""

# Run the TypeScript validation script
cd "$(dirname "$0")/.."
npx ts-node scripts/validate-checkpoint.ts

# Capture exit code
EXIT_CODE=$?

echo ""
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}╔════════════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║                    ✅ VALIDATION SUCCESSFUL                                 ║${NC}"
    echo -e "${GREEN}╚════════════════════════════════════════════════════════════════════════════╝${NC}"
else
    echo -e "${RED}╔════════════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║                    ❌ VALIDATION FAILED                                     ║${NC}"
    echo -e "${RED}╚════════════════════════════════════════════════════════════════════════════╝${NC}"
fi

exit $EXIT_CODE
