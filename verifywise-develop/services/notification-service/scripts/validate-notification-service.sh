#!/bin/bash

# Notification Service Validation Script
# This script validates all key functionalities of the Notification Service

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Notification Service Validation${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if service is running
echo -e "${YELLOW}Checking if Notification Service is running...${NC}"
SERVICE_URL="${NOTIFICATION_SERVICE_URL:-http://localhost:3003}"

if curl -s -f "${SERVICE_URL}/health" > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Notification Service is running${NC}"
else
    echo -e "${RED}✗ Notification Service is not running at ${SERVICE_URL}${NC}"
    echo -e "${YELLOW}Please start the service first:${NC}"
    echo -e "  cd services/notification-service"
    echo -e "  npm run dev"
    exit 1
fi

# Check if RabbitMQ is running
echo -e "${YELLOW}Checking if RabbitMQ is running...${NC}"
RABBITMQ_URL="${RABBITMQ_URL:-amqp://localhost:5672}"

if command -v rabbitmqctl &> /dev/null; then
    if rabbitmqctl status > /dev/null 2>&1; then
        echo -e "${GREEN}✓ RabbitMQ is running${NC}"
    else
        echo -e "${YELLOW}⚠ RabbitMQ may not be running (rabbitmqctl status failed)${NC}"
    fi
else
    echo -e "${YELLOW}⚠ rabbitmqctl not found, skipping RabbitMQ check${NC}"
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing dependencies...${NC}"
    npm install
fi

# Compile TypeScript if needed
if [ ! -d "dist" ]; then
    echo -e "${YELLOW}Compiling TypeScript...${NC}"
    npm run build
fi

# Run the validation script
echo -e "${YELLOW}Running validation tests...${NC}"
echo ""

# Set environment variables
export NOTIFICATION_SERVICE_URL="${SERVICE_URL}"
export RABBITMQ_URL="${RABBITMQ_URL}"
export TEST_EMAIL="${TEST_EMAIL:-test@example.com}"
export TEST_SLACK_CHANNEL="${TEST_SLACK_CHANNEL:-#test-notifications}"

# Run the TypeScript validation script
npx ts-node scripts/validate-notification-service.ts

# Capture exit code
EXIT_CODE=$?

echo ""
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ Validation completed successfully${NC}"
    echo -e "${GREEN}========================================${NC}"
else
    echo -e "${RED}========================================${NC}"
    echo -e "${RED}✗ Validation failed${NC}"
    echo -e "${RED}========================================${NC}"
fi

exit $EXIT_CODE
