#!/bin/bash

# Policy Data Migration Script (Unix/Linux/Mac)
# 
# This script migrates policy data from the monolithic database
# to the Policy Service database.
#
# Usage:
#   ./scripts/migrate-policies.sh [options]
#
# Options:
#   --source-db=<connection-string>  Source database connection string (required)
#   --dry-run                        Run without committing changes
#   --tenant=<tenant-hash>           Migrate specific tenant only
#   --skip-templates                 Skip policy template migration
#   --skip-policies                  Skip policy migration

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🚀 Policy Data Migration"
echo "========================"
echo ""

# Check if ts-node is available
if ! command -v ts-node &> /dev/null; then
    echo -e "${RED}❌ ts-node is not installed${NC}"
    echo "Please install it with: npm install -g ts-node"
    exit 1
fi

# Check if TypeScript is available
if ! command -v tsc &> /dev/null; then
    echo -e "${RED}❌ TypeScript is not installed${NC}"
    echo "Please install it with: npm install -g typescript"
    exit 1
fi

# Get the directory of this script
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_DIR="$( cd "$SCRIPT_DIR/.." && pwd )"

# Change to project directory
cd "$PROJECT_DIR"

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}⚠️  Warning: .env file not found${NC}"
    echo "Creating .env from .env.example..."
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo -e "${GREEN}✅ Created .env file${NC}"
    else
        echo -e "${RED}❌ .env.example not found${NC}"
        exit 1
    fi
fi

# Load environment variables
if [ -f ".env" ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

# Run migration
echo "Running migration script..."
echo ""

ts-node "$SCRIPT_DIR/migrate-policies.ts" "$@"

EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ Migration completed successfully${NC}"
else
    echo ""
    echo -e "${RED}❌ Migration failed with exit code $EXIT_CODE${NC}"
    exit $EXIT_CODE
fi
