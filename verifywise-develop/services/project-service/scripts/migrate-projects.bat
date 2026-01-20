@echo off
REM Project Data Migration Script for Windows
REM This script migrates project data from the monolithic database to the Project Service database

echo 🚀 Starting Project Data Migration
echo ==================================

REM Check if required environment variables are set
if "%MONOLITH_DB_HOST%"=="" (
    echo ⚠️  MONOLITH_DB_HOST not set, using default: localhost
    set MONOLITH_DB_HOST=localhost
)

if "%MONOLITH_DB_NAME%"=="" (
    echo ⚠️  MONOLITH_DB_NAME not set, using default: verifywise
    set MONOLITH_DB_NAME=verifywise
)

if "%MONOLITH_DB_USER%"=="" (
    echo ⚠️  MONOLITH_DB_USER not set, using default: postgres
    set MONOLITH_DB_USER=postgres
)

if "%PROJECT_SERVICE_DB_HOST%"=="" (
    echo ⚠️  PROJECT_SERVICE_DB_HOST not set, using default: localhost
    set PROJECT_SERVICE_DB_HOST=localhost
)

if "%PROJECT_SERVICE_DB_NAME%"=="" (
    echo ⚠️  PROJECT_SERVICE_DB_NAME not set, using default: project_service
    set PROJECT_SERVICE_DB_NAME=project_service
)

REM Set Project Service database environment variables
set DB_HOST=%PROJECT_SERVICE_DB_HOST%
set DB_NAME=%PROJECT_SERVICE_DB_NAME%
if "%PROJECT_SERVICE_DB_USER%"=="" set PROJECT_SERVICE_DB_USER=postgres
set DB_USER=%PROJECT_SERVICE_DB_USER%
if "%PROJECT_SERVICE_DB_PASSWORD%"=="" set PROJECT_SERVICE_DB_PASSWORD=password
set DB_PASSWORD=%PROJECT_SERVICE_DB_PASSWORD%
if "%PROJECT_SERVICE_DB_PORT%"=="" set PROJECT_SERVICE_DB_PORT=5432
set DB_PORT=%PROJECT_SERVICE_DB_PORT%

echo 📋 Configuration:
echo    Monolith DB: %MONOLITH_DB_USER%@%MONOLITH_DB_HOST%/%MONOLITH_DB_NAME%
echo    Project Service DB: %DB_USER%@%DB_HOST%/%DB_NAME%
echo.

REM Install dependencies if needed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo ❌ Failed to install dependencies
        exit /b 1
    )
)

REM Run database migrations first
echo 🔧 Running Project Service database migrations...
call npm run migrate
if errorlevel 1 (
    echo ❌ Failed to run database migrations
    exit /b 1
)

REM Run the migration
echo 🚀 Starting data migration...
echo    This may take several minutes depending on the amount of data...
echo.

call npx ts-node scripts/migrate-projects.ts
if errorlevel 1 (
    echo.
    echo ❌ Migration failed!
    echo.
    echo 🔧 Troubleshooting:
    echo    1. Check the error messages above
    echo    2. Verify database connections
    echo    3. Ensure all required environment variables are set
    echo    4. Check database permissions
    echo.
    exit /b 1
) else (
    echo.
    echo ✅ Project data migration completed successfully!
    echo.
    echo 📊 Next steps:
    echo    1. Verify the migrated data in the Project Service database
    echo    2. Run the verification script: npm run verify-migration
    echo    3. Test the Project Service endpoints
    echo    4. Update API Gateway routing if needed
    echo.
)

echo 🎉 Migration process completed!