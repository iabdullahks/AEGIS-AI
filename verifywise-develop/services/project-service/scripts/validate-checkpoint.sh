#!/bin/bash

# Project Service Checkpoint Validation Script
# This script validates the Project Service implementation

set -e

echo "🚀 Project Service Checkpoint Validation"
echo "========================================"

# Check if the service is running
echo "🔍 Checking if Project Service is running..."

# Get the port from config or use default
PORT=${PROJECT_SERVICE_PORT:-3003}
SERVICE_URL="http://localhost:${PORT}"

# Check if service is responding
if curl -f -s "${SERVICE_URL}/health" > /dev/null; then
    echo "✅ Project Service is running on port ${PORT}"
else
    echo "❌ Project Service is not responding on port ${PORT}"
    echo "Please ensure the service is running before running validation."
    echo "You can start it with: npm run dev"
    exit 1
fi

# Run the TypeScript validation script
echo "🧪 Running validation tests..."
cd "$(dirname "$0")/.."

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Build the project if needed
if [ ! -d "dist" ]; then
    echo "🔨 Building project..."
    npm run build
fi

# Run the validation script
echo "🏃 Executing validation script..."
npx ts-node scripts/validate-checkpoint.ts

echo "✅ Validation completed!"