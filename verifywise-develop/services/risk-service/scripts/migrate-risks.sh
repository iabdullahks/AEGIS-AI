#!/bin/bash

# Risk Data Migration Script (Unix/Linux/Mac)
#
# This script migrates risk and vendor data from the monolithic database
# to the Risk Service database.
#
# Usage:
#   ./migrate-risks.sh --source-db=<connection-string> [options]
#
# Options:
#   --source-db=<string>  Source database connection string (required)
#   --dry-run             Run without committing changes
#   --tenant=<string>     Migrate specific tenant only
#   --skip-vendors        Skip vendor migration
#   --skip-risks          Skip risk migration

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   Risk Service Data Migration          ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════╝${NC}"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Error: Node.js is not installed${NC}"
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: package.json not found${NC}"
    echo "Please run this script from the risk-service directory"
    exit 1
fi

# Check if dependencies are installed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}⚠️  Dependencies not installed. Installing...${NC}"
    npm install
fi

# Check if TypeScript is compiled
if [ ! -d "dist" ]; then
    echo -e "${YELLOW}⚠️  TypeScript not compiled. Building...${NC}"
    npm run build
fi

# Parse arguments
SOURCE_DB=""
DRY_RUN=""
TENANT=""
SKIP_VENDORS=""
SKIP_RISKS=""

for arg in "$@"; do
    case $arg in
        --source-db=*)
            SOURCE_DB="${arg#*=}"
            ;;
        --dry-run)
            DRY_RUN="--dry-run"
            ;;
        --tenant=*)
            TENANT="${arg#*=}"
            ;;
        --skip-vendors)
            SKIP_VENDORS="--skip-vendors"
            ;;
        --skip-risks)
            SKIP_RISKS="--skip-risks"
            ;;
        --help)
            echo "Usage: ./migrate-risks.sh --source-db=<connection-string> [options]"
            echo ""
            echo "Options:"
            echo "  --source-db=<string>  Source database connection string (required)"
            echo "  --dry-run             Run without committing changes"
            echo "  --tenant=<string>     Migrate specific tenant only"
            echo "  --skip-vendors        Skip vendor migration"
            echo "  --skip-risks          Skip risk migration"
            echo "  --help                Show this help message"
            exit 0
            ;;
        *)
            echo -e "${RED}❌ Unknown option: $arg${NC}"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Validate required arguments
if [ -z "$SOURCE_DB" ]; then
    echo -e "${RED}❌ Error: --source-db parameter is required${NC}"
    echo ""
    echo "Usage: ./migrate-risks.sh --source-db=<connection-string> [options]"
    echo "Use --help for more information"
    exit 1
fi

# Confirm before running live migration
if [ -z "$DRY_RUN" ]; then
    echo -e "${YELLOW}⚠️  WARNING: This will perform a LIVE migration!${NC}"
    echo -e "${YELLOW}   Data will be written to the target database.${NC}"
    echo ""
    read -p "Are you sure you want to continue? (yes/no): " -r
    echo
    if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
        echo -e "${BLUE}Migration cancelled${NC}"
        exit 0
    fi
fi

# Build command
CMD="npx ts-node scripts/migrate-risks.ts --source-db=\"$SOURCE_DB\""

if [ -n "$DRY_RUN" ]; then
    CMD="$CMD $DRY_RUN"
fi

if [ -n "$TENANT" ]; then
    CMD="$CMD --tenant=$TENANT"
fi

if [ -n "$SKIP_VENDORS" ]; then
    CMD="$CMD $SKIP_VENDORS"
fi

if [ -n "$SKIP_RISKS" ]; then
    CMD="$CMD $SKIP_RISKS"
fi

# Run migration
echo -e "${GREEN}🚀 Starting migration...${NC}"
echo ""

eval $CMD

EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ Migration completed successfully!${NC}"
else
    echo ""
    echo -e "${RED}❌ Migration failed with exit code $EXIT_CODE${NC}"
    exit $EXIT_CODE
fi
