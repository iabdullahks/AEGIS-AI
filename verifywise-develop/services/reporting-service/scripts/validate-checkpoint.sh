#!/bin/bash

echo "🚀 Starting Reporting Service Checkpoint Validation..."
echo

# Set default service URL if not provided
REPORTING_SERVICE_URL=${REPORTING_SERVICE_URL:-"http://localhost:3008"}

echo "Testing Reporting Service at: $REPORTING_SERVICE_URL"
echo

# Change to the service directory
cd "$(dirname "$0")/.."

# Run the validation script
npx ts-node scripts/validate-checkpoint.ts

if [ $? -eq 0 ]; then
    echo
    echo "✅ Reporting Service validation completed successfully!"
else
    echo
    echo "❌ Reporting Service validation failed!"
    exit 1
fi