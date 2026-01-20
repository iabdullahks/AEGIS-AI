@echo off
REM Auth Service Database Setup Script for Windows
REM This script sets up the PostgreSQL database for the Auth Service

setlocal enabledelayedexpansion

echo ========================================
echo Auth Service Database Setup
echo ========================================
echo.

REM Load environment variables from .env file if it exists
if exist .env (
    echo Loading environment variables from .env file...
    for /f "usebackq tokens=1,2 delims==" %%a in (".env") do (
        if not "%%a"=="" if not "%%a:~0,1%"=="#" (
            set "%%a=%%b"
        )
    )
) else (
    echo Warning: .env file not found. Using default values.
    set DB_HOST=localhost
    set DB_PORT=5432
    set DB_NAME=auth_db
    set DB_USER=postgres
    set DB_PASSWORD=postgres
)

echo Database Host: %DB_HOST%
echo Database Port: %DB_PORT%
echo Database Name: %DB_NAME%
echo Database User: %DB_USER%
echo.

REM Check if PostgreSQL is accessible
echo Checking PostgreSQL connection...
set PGPASSWORD=%DB_PASSWORD%
psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d postgres -c "\q" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Cannot connect to PostgreSQL
    echo Please ensure PostgreSQL is running and credentials are correct.
    exit /b 1
)
echo [OK] PostgreSQL is running and accessible
echo.

REM Check if database exists
echo Checking if database '%DB_NAME%' exists...
psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d postgres -lqt | findstr /C:"%DB_NAME%" >nul 2>&1
if errorlevel 1 (
    echo Creating database '%DB_NAME%'...
    psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d postgres -c "CREATE DATABASE %DB_NAME%;" >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Failed to create database '%DB_NAME%'
        exit /b 1
    )
    echo [OK] Database '%DB_NAME%' created successfully
) else (
    echo [INFO] Database '%DB_NAME%' already exists. Skipping creation.
)
echo.

REM Run migrations
echo Running database migrations...
if not exist migrations (
    echo [ERROR] Migrations directory not found
    exit /b 1
)

call npm run migrate
if errorlevel 1 (
    echo [ERROR] Migrations failed
    exit /b 1
)
echo [OK] Migrations completed successfully
echo.

REM Verify setup
echo Verifying database setup...
for /f %%i in ('psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"') do set TABLE_COUNT=%%i

if %TABLE_COUNT% GTR 0 (
    echo [OK] Database tables created successfully
    echo Total tables: %TABLE_COUNT%
    echo.
    echo Tables in database:
    psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -c "\dt"
    echo.
    
    for /f %%i in ('psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -t -c "SELECT COUNT(*) FROM roles;"') do set ROLE_COUNT=%%i
    echo [OK] Default roles seeded: !ROLE_COUNT! roles
) else (
    echo [ERROR] No tables found in database
    exit /b 1
)
echo.

echo ========================================
echo Database Setup Complete
echo ========================================
echo The Auth Service database is ready to use!
echo.
echo Next steps:
echo   1. Start the Auth Service: npm run dev
echo   2. Test the health endpoint: curl http://localhost:3001/health
echo.

endlocal
