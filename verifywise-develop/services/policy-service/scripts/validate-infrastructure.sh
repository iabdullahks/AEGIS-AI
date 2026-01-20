#!/bin/bash

# Infrastructure Integration Validation Script for Policy Service
# Tests service registry, config service, tracing, and metrics

set -e

echo "=========================================="
echo "Policy Service Infrastructure Validation"
echo "=========================================="
echo ""

# Check if service is running
echo "Checking if Policy Service is running..."
if ! curl -s http://localhost:3007/health > /dev/null; then
    echo "❌ Policy Service is not running on port 3007"
    echo "Please start the service first with: npm run dev"
    exit 1
fi

echo "✅ Policy Service is running"
echo ""

# Run validation script
echo "Running infrastructure validation tests..."
echo ""

ts-node scripts/validate-infrastructure.ts

echo ""
echo "Validation complete!"
