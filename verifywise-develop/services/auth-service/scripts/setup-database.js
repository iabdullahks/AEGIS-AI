#!/usr/bin/env node

/**
 * Auth Service Database Setup Script
 * Cross-platform Node.js script to set up the PostgreSQL database
 */

const { execSync, spawn } = require('child_process');
const { existsSync } = require('fs');
const path = require('path');
require('dotenv').config();

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

// Database configuration from environment variables
const config = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || '5432',
  database: process.env.DB_NAME || 'auth_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
};

// Helper functions
function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✓ ${message}`, colors.green);
}

function logError(message) {
  log(`✗ ${message}`, colors.red);
}

function logWarning(message) {
  log(`⚠ ${message}`, colors.yellow);
}

function logInfo(message) {
  log(`ℹ ${message}`, colors.blue);
}

function execCommand(command, options = {}) {
  try {
    const result = execSync(command, {
      encoding: 'utf-8',
      stdio: options.silent ? 'pipe' : 'inherit',
      env: {
        ...process.env,
        PGPASSWORD: config.password,
      },
      ...options,
    });
    return { success: true, output: result };
  } catch (error) {
    return { success: false, error: error.message, output: error.stdout };
  }
}

// Check if PostgreSQL is accessible
function checkPostgres() {
  logInfo('Checking PostgreSQL connection...');
  
  const command = `psql -h ${config.host} -p ${config.port} -U ${config.user} -d postgres -c "\\q"`;
  const result = execCommand(command, { silent: true });
  
  if (result.success) {
    logSuccess('PostgreSQL is running and accessible');
    return true;
  } else {
    logError('Cannot connect to PostgreSQL');
    logError('Please ensure PostgreSQL is running and credentials are correct.');
    return false;
  }
}

// Check if database exists
function databaseExists() {
  const command = `psql -h ${config.host} -p ${config.port} -U ${config.user} -d postgres -lqt`;
  const result = execCommand(command, { silent: true });
  
  if (result.success && result.output) {
    return result.output.includes(config.database);
  }
  return false;
}

// Create database
function createDatabase() {
  logInfo(`Creating database '${config.database}'...`);
  
  if (databaseExists()) {
    logWarning(`Database '${config.database}' already exists. Skipping creation.`);
    return true;
  }
  
  const command = `psql -h ${config.host} -p ${config.port} -U ${config.user} -d postgres -c "CREATE DATABASE ${config.database};"`;
  const result = execCommand(command, { silent: true });
  
  if (result.success) {
    logSuccess(`Database '${config.database}' created successfully`);
    return true;
  } else {
    logError(`Failed to create database '${config.database}'`);
    return false;
  }
}

// Run migrations
function runMigrations() {
  logInfo('Running database migrations...');
  
  // Check if migrations directory exists
  const migrationsDir = path.join(__dirname, '..', 'migrations');
  if (!existsSync(migrationsDir)) {
    logError('Migrations directory not found');
    return false;
  }
  
  // Run migrations using npm script
  const result = execCommand('npm run migrate');
  
  if (result.success) {
    logSuccess('Migrations completed successfully');
    return true;
  } else {
    logError('Migrations failed');
    return false;
  }
}

// Verify database setup
function verifySetup() {
  logInfo('Verifying database setup...');
  
  // Check if tables exist
  const tableCountCommand = `psql -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database} -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"`;
  const tableResult = execCommand(tableCountCommand, { silent: true });
  
  if (tableResult.success && tableResult.output) {
    const tableCount = parseInt(tableResult.output.trim());
    
    if (tableCount > 0) {
      logSuccess(`Database tables created successfully (${tableCount} tables)`);
      
      // List tables
      logInfo('Tables in database:');
      execCommand(`psql -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database} -c "\\dt"`);
      
      // Check roles
      const roleCountCommand = `psql -h ${config.host} -p ${config.port} -U ${config.user} -d ${config.database} -t -c "SELECT COUNT(*) FROM roles;"`;
      const roleResult = execCommand(roleCountCommand, { silent: true });
      
      if (roleResult.success && roleResult.output) {
        const roleCount = parseInt(roleResult.output.trim());
        logSuccess(`Default roles seeded: ${roleCount} roles`);
      }
      
      return true;
    } else {
      logError('No tables found in database');
      return false;
    }
  } else {
    logError('Failed to verify database setup');
    return false;
  }
}

// Main execution
async function main() {
  console.log('');
  log('=== Auth Service Database Setup ===', colors.green);
  console.log('');
  console.log(`Database Host: ${config.host}`);
  console.log(`Database Port: ${config.port}`);
  console.log(`Database Name: ${config.database}`);
  console.log(`Database User: ${config.user}`);
  console.log('');
  
  // Step 1: Check PostgreSQL connection
  if (!checkPostgres()) {
    process.exit(1);
  }
  console.log('');
  
  // Step 2: Create database
  if (!createDatabase()) {
    process.exit(1);
  }
  console.log('');
  
  // Step 3: Run migrations
  if (!runMigrations()) {
    process.exit(1);
  }
  console.log('');
  
  // Step 4: Verify setup
  if (!verifySetup()) {
    process.exit(1);
  }
  console.log('');
  
  log('=== Database Setup Complete ===', colors.green);
  logSuccess('The Auth Service database is ready to use!');
  console.log('');
  console.log('Next steps:');
  console.log('  1. Start the Auth Service: npm run dev');
  console.log('  2. Test the health endpoint: curl http://localhost:3001/health');
  console.log('');
}

// Run main function
main().catch((error) => {
  logError(`Setup failed: ${error.message}`);
  process.exit(1);
});
