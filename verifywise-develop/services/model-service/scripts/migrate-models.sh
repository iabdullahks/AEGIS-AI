#!/bin/bash

# Model Data Migration Script (Unix/Linux/Mac)
# This script migrates model inventory data from the monolithic database to the Model Service database

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "🚀 Model Data Migration Script"
echo "================================"

# Check if .env file exists
if [ ! -f "$PROJECT_DIR/.env" ]; then
    echo "⚠️  Warning: .env file not found"
    echo "   Creating .env from .env.example..."
    if [ -f "$PROJECT_DIR/.env.example" ]; then
        cp "$PROJECT_DIR/.env.example" "$PROJECT_DIR/.env"
        echo "✅ Created .env file"
        echo "   Please configure database credentials in .env"
        exit 1
    else
        echo "❌ Error: .env.example not found"
        exit 1
    fi
fi

# Load environment variables
source "$PROJECT_DIR/.env" 2>/dev/null || true

# Check for required dependencies
if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js is not installed"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "❌ Error: npm is not installed"
    exit 1
fi

# Check if node_modules exists
if [ ! -d "$PROJECT_DIR/node_modules" ]; then
    echo "📦 Installing dependencies..."
    cd "$PROJECT_DIR"
    npm install
fi

# Parse command line arguments
DRY_RUN="${DRY_RUN:-false}"
BATCH_SIZE="${BATCH_SIZE:-100}"

while [[ $# -gt 0 ]]; do
    case $1 in
        --dry-run)
            DRY_RUN="true"
            shift
            ;;
        --batch-size)
            BATCH_SIZE="$2"
            shift 2
            ;;
        --help)
            echo ""
            echo "Usage: $0 [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  --dry-run           Preview migration without committing changes"
            echo "  --batch-size N      Number of records to process in each batch (default: 100)"
            echo "  --help              Show this help message"
            echo ""
            echo "Environment Variables:"
            echo "  MONOLITH_DB_HOST         Monolithic database host"
            echo "  MONOLITH_DB_PORT         Monolithic database port"
            echo "  MONOLITH_DB_NAME         Monolithic database name"
            echo "  MONOLITH_DB_USER         Monolithic database user"
            echo "  MONOLITH_DB_PASSWORD     Monolithic database password"
            echo ""
            echo "  MODEL_SERVICE_DB_HOST    Model Service database host"
            echo "  MODEL_SERVICE_DB_PORT    Model Service database port"
            echo "  MODEL_SERVICE_DB_NAME    Model Service database name"
            echo "  MODEL_SERVICE_DB_USER    Model Service database user"
            echo "  MODEL_SERVICE_DB_PASSWORD Model Service database password"
            echo ""
            exit 0
            ;;
        *)
            echo "❌ Unknown option: $1"
            echo "   Use --help for usage information"
            exit 1
            ;;
    esac
done

# Export environment variables for the migration script
export DRY_RUN
export BATCH_SIZE

# Run migration
echo ""
echo "🔧 Configuration:"
echo "   Dry Run: $DRY_RUN"
echo "   Batch Size: $BATCH_SIZE"
echo ""

cd "$PROJECT_DIR"

# Check if ts-node is available
if ! command -v ts-node &> /dev/null; then
    echo "📦 Installing ts-node..."
    npm install -g ts-node
fi

# Run the migration script
echo "🚀 Starting migration..."
ts-node "$SCRIPT_DIR/migrate-models.ts"

EXIT_CODE=$?

if [ $EXIT_CODE -eq 0 ]; then
    echo ""
    echo "✅ Migration completed successfully!"
    
    if [ "$DRY_RUN" = "true" ]; then
        echo ""
        echo "💡 This was a dry run. To perform actual migration, run:"
        echo "   $0"
    fi
else
    echo ""
    echo "❌ Migration failed with exit code $EXIT_CODE"
    exit $EXIT_CODE
fi
