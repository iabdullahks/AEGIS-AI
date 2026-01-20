#!/bin/bash

# Model Service Checkpoint Validation Script
# This script validates all aspects of the Model Service

set -e

echo "=========================================="
echo "Model Service Checkpoint Validation"
echo "=========================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
MODEL_SERVICE_URL="${MODEL_SERVICE_URL:-http://localhost:3003}"
RABBITMQ_URL="${RABBITMQ_URL:-amqp://localhost:5672}"

echo "Configuration:"
echo "  Model Service URL: $MODEL_SERVICE_URL"
echo "  RabbitMQ URL: $RABBITMQ_URL"
echo ""

# Check if service is running
echo "Checking if Model Service is running..."
if curl -s -f "$MODEL_SERVICE_URL/health" > /dev/null; then
    echo -e "${GREEN}✓${NC} Model Service is running"
else
    echo -e "${RED}✗${NC} Model Service is not running"
    echo ""
    echo "Please start the Model Service first:"
    echo "  cd services/model-service"
    echo "  npm start"
    exit 1
fi

echo ""

# Check if RabbitMQ is running
echo "Checking if RabbitMQ is running..."
if curl -s -f "http://localhost:15672" > /dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} RabbitMQ is running"
else
    echo -e "${YELLOW}⚠${NC} RabbitMQ may not be running (some tests may fail)"
fi

echo ""
echo "=========================================="
echo "Running Validation Tests"
echo "=========================================="
echo ""

# Run the TypeScript validation script
cd "$(dirname "$0")/.."
npx ts-node scripts/validate-checkpoint.ts

# Capture exit code
EXIT_CODE=$?

echo ""
if [ $EXIT_CODE -eq 0 ]; then
    echo -e "${GREEN}=========================================="
    echo "✓ All validations passed!"
    echo -e "==========================================${NC}"
else
    echo -e "${RED}=========================================="
    echo "✗ Some validations failed"
    echo -e "==========================================${NC}"
fi

exit $EXIT_CODE
