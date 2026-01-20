#!/bin/bash

# Project Data Migration Script
# This script migrates project data from the monolithic database to the Project Service database

set -e

echo "🚀 Starting Project Data Migration"
echo "=================================="

# Check if required environment variables are set
if [ -z "$MONOLITH_DB_HOST" ]; then
    echo "⚠️  MONOLITH_DB_HOST not set, using default: localhost"
    export MONOLITH_DB_HOST="localhost"
fi

if [ -z "$MONOLITH_DB_NAME" ]; then
    echo "⚠️  MONOLITH_DB_NAME not set, using default: verifywise"
    export MONOLITH_DB_NAME="verifywise"
fi

if [ -z "$MONOLITH_DB_USER" ]; then
    echo "⚠️  MONOLITH_DB_USER not set, using default: postgres"
    export MONOLITH_DB_USER="postgres"
fi

if [ -z "$PROJECT_SERVICE_DB_HOST" ]; then
    echo "⚠️  PROJECT_SERVICE_DB_HOST not set, using default: localhost"
    export PROJECT_SERVICE_DB_HOST="localhost"
fi

if [ -z "$PROJECT_SERVICE_DB_NAME" ]; then
    echo "⚠️  PROJECT_SERVICE_DB_NAME not set, using default: project_service"
    export PROJECT_SERVICE_DB_NAME="project_service"
fi

# Set Project Service database environment variables
export DB_HOST="$PROJECT_SERVICE_DB_HOST"
export DB_NAME="$PROJECT_SERVICE_DB_NAME"
export DB_USER="${PROJECT_SERVICE_DB_USER:-postgres}"
export DB_PASSWORD="${PROJECT_SERVICE_DB_PASSWORD:-password}"
export DB_PORT="${PROJECT_SERVICE_DB_PORT:-5432}"

echo "📋 Configuration:"
echo "   Monolith DB: $MONOLITH_DB_USER@$MONOLITH_DB_HOST/$MONOLITH_DB_NAME"
echo "   Project Service DB: $DB_USER@$DB_HOST/$DB_NAME"
echo ""

# Check if databases are accessible
echo "🔍 Testing database connections..."

# Test monolith database connection
if ! pg_isready -h "$MONOLITH_DB_HOST" -p "${MONOLITH_DB_PORT:-5432}" -U "$MONOLITH_DB_USER" -d "$MONOLITH_DB_NAME" > /dev/null 2>&1; then
    echo "❌ Cannot connect to monolithic database"
    echo "   Please ensure the database is running and accessible"
    exit 1
fi

# Test project service database connection
if ! pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" > /dev/null 2>&1; then
    echo "❌ Cannot connect to Project Service database"
    echo "   Please ensure the database is running and accessible"
    exit 1
fi

echo "✅ Database connections verified"
echo ""

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Run database migrations first
echo "🔧 Running Project Service database migrations..."
npm run migrate

# Create backup of current data (optional)
if [ "$BACKUP_BEFORE_MIGRATION" = "true" ]; then
    echo "💾 Creating backup of Project Service database..."
    BACKUP_FILE="project_service_backup_$(date +%Y%m%d_%H%M%S).sql"
    pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_FILE"
    echo "✅ Backup created: $BACKUP_FILE"
fi

# Run the migration
echo "🚀 Starting data migration..."
echo "   This may take several minutes depending on the amount of data..."
echo ""

if npx ts-node scripts/migrate-projects.ts; then
    echo ""
    echo "✅ Project data migration completed successfully!"
    echo ""
    echo "📊 Next steps:"
    echo "   1. Verify the migrated data in the Project Service database"
    echo "   2. Run the verification script: npm run verify-migration"
    echo "   3. Test the Project Service endpoints"
    echo "   4. Update API Gateway routing if needed"
    echo ""
else
    echo ""
    echo "❌ Migration failed!"
    echo ""
    echo "🔧 Troubleshooting:"
    echo "   1. Check the error messages above"
    echo "   2. Verify database connections"
    echo "   3. Ensure all required environment variables are set"
    echo "   4. Check database permissions"
    echo ""
    exit 1
fi

echo "🎉 Migration process completed!"