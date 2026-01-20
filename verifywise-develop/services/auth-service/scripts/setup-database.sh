#!/bin/bash

# Auth Service Database Setup Script
# This script sets up the PostgreSQL database for the Auth Service

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Load environment variables from .env file if it exists
if [ -f .env ]; then
    echo -e "${GREEN}Loading environment variables from .env file...${NC}"
    export $(cat .env | grep -v '^#' | xargs)
else
    echo -e "${YELLOW}Warning: .env file not found. Using default values.${NC}"
    # Set default values
    export DB_HOST=${DB_HOST:-localhost}
    export DB_PORT=${DB_PORT:-5432}
    export DB_NAME=${DB_NAME:-auth_db}
    export DB_USER=${DB_USER:-postgres}
    export DB_PASSWORD=${DB_PASSWORD:-postgres}
fi

echo -e "${GREEN}=== Auth Service Database Setup ===${NC}"
echo "Database Host: $DB_HOST"
echo "Database Port: $DB_PORT"
echo "Database Name: $DB_NAME"
echo "Database User: $DB_USER"
echo ""

# Function to check if PostgreSQL is running
check_postgres() {
    echo -e "${YELLOW}Checking PostgreSQL connection...${NC}"
    if PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres -c '\q' 2>/dev/null; then
        echo -e "${GREEN}✓ PostgreSQL is running and accessible${NC}"
        return 0
    else
        echo -e "${RED}✗ Cannot connect to PostgreSQL${NC}"
        echo "Please ensure PostgreSQL is running and credentials are correct."
        return 1
    fi
}

# Function to create database
create_database() {
    echo -e "${YELLOW}Creating database '$DB_NAME'...${NC}"
    
    # Check if database already exists
    if PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -lqt | cut -d \| -f 1 | grep -qw $DB_NAME; then
        echo -e "${YELLOW}Database '$DB_NAME' already exists. Skipping creation.${NC}"
    else
        # Create database
        PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d postgres -c "CREATE DATABASE $DB_NAME;" 2>/dev/null
        if [ $? -eq 0 ]; then
            echo -e "${GREEN}✓ Database '$DB_NAME' created successfully${NC}"
        else
            echo -e "${RED}✗ Failed to create database '$DB_NAME'${NC}"
            return 1
        fi
    fi
}

# Function to run migrations
run_migrations() {
    echo -e "${YELLOW}Running database migrations...${NC}"
    
    # Check if migrations directory exists
    if [ ! -d "migrations" ]; then
        echo -e "${RED}✗ Migrations directory not found${NC}"
        return 1
    fi
    
    # Run migrations using the TypeScript script
    npm run migrate
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Migrations completed successfully${NC}"
    else
        echo -e "${RED}✗ Migrations failed${NC}"
        return 1
    fi
}

# Function to verify database setup
verify_setup() {
    echo -e "${YELLOW}Verifying database setup...${NC}"
    
    # Check if tables exist
    TABLES=$(PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';")
    
    if [ "$TABLES" -gt 0 ]; then
        echo -e "${GREEN}✓ Database tables created successfully${NC}"
        echo "Total tables: $TABLES"
        
        # List tables
        echo -e "${YELLOW}Tables in database:${NC}"
        PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -c "\dt"
        
        # Check roles
        ROLES=$(PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -t -c "SELECT COUNT(*) FROM roles;")
        echo -e "${GREEN}✓ Default roles seeded: $ROLES roles${NC}"
        
        return 0
    else
        echo -e "${RED}✗ No tables found in database${NC}"
        return 1
    fi
}

# Main execution
main() {
    echo -e "${GREEN}Starting database setup...${NC}"
    echo ""
    
    # Step 1: Check PostgreSQL connection
    if ! check_postgres; then
        exit 1
    fi
    echo ""
    
    # Step 2: Create database
    if ! create_database; then
        exit 1
    fi
    echo ""
    
    # Step 3: Run migrations
    if ! run_migrations; then
        exit 1
    fi
    echo ""
    
    # Step 4: Verify setup
    if ! verify_setup; then
        exit 1
    fi
    echo ""
    
    echo -e "${GREEN}=== Database Setup Complete ===${NC}"
    echo -e "${GREEN}The Auth Service database is ready to use!${NC}"
    echo ""
    echo "Next steps:"
    echo "  1. Start the Auth Service: npm run dev"
    echo "  2. Test the health endpoint: curl http://localhost:3001/health"
    echo ""
}

# Run main function
main
