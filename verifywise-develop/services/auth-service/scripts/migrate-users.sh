#!/bin/bash

# User Data Migration Script
# Wrapper script for running the TypeScript migration

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "User Data Migration"
echo "==================="
echo ""

# Check if .env file exists
if [ ! -f "$PROJECT_DIR/.env" ]; then
    echo "❌ Error: .env file not found at $PROJECT_DIR/.env"
    echo "Please create a .env file with the required database configuration."
    exit 1
fi

# Load environment variables
source "$PROJECT_DIR/.env"

# Parse command line arguments
DRY_RUN=false
HELP=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --help|-h)
            HELP=true
            shift
            ;;
        *)
            echo "Unknown option: $1"
            HELP=true
            shift
            ;;
    esac
done

if [ "$HELP" = true ]; then
    echo "Usage: ./migrate-users.sh [OPTIONS]"
    echo ""
    echo "Options:"
    echo "  --dry-run    Run migration in dry-run mode (no data written)"
    echo "  --help, -h   Show this help message"
    echo ""
    echo "Environment Variables (set in .env):"
    echo "  Monolith Database:"
    echo "    MONOLITH_DB_HOST     - Monolith database host (default: localhost)"
    echo "    MONOLITH_DB_PORT     - Monolith database port (default: 5432)"
    echo "    MONOLITH_DB_NAME     - Monolith database name (default: verifywise)"
    echo "    MONOLITH_DB_USER     - Monolith database user (default: postgres)"
    echo "    MONOLITH_DB_PASSWORD - Monolith database password"
    echo ""
    echo "  Auth Service Database:"
    echo "    AUTH_DB_HOST         - Auth Service database host (default: localhost)"
    echo "    AUTH_DB_PORT         - Auth Service database port (default: 5433)"
    echo "    AUTH_DB_NAME         - Auth Service database name (default: auth_service)"
    echo "    AUTH_DB_USER         - Auth Service database user (default: auth_user)"
    echo "    AUTH_DB_PASSWORD     - Auth Service database password"
    echo ""
    echo "  Other:"
    echo "    EXPORT_PATH          - Path to save export files (default: ./exports)"
    exit 0
fi

# Set dry run environment variable
if [ "$DRY_RUN" = true ]; then
    export DRY_RUN=true
    echo "🔍 Running in DRY RUN mode - no data will be written"
    echo ""
fi

# Check if node_modules exists
if [ ! -d "$PROJECT_DIR/node_modules" ]; then
    echo "📦 Installing dependencies..."
    cd "$PROJECT_DIR"
    npm install
    echo ""
fi

# Compile TypeScript if needed
if [ ! -d "$PROJECT_DIR/dist" ]; then
    echo "🔨 Compiling TypeScript..."
    cd "$PROJECT_DIR"
    npm run build
    echo ""
fi

# Run the migration
echo "🚀 Starting migration..."
echo ""
cd "$PROJECT_DIR"
npx ts-node "$SCRIPT_DIR/migrate-users.ts"

echo ""
echo "✅ Migration script completed"
