@echo off
REM Policy Data Migration Script (Windows)
REM 
REM This script migrates policy data from the monolithic database
REM to the Policy Service database.
REM
REM Usage:
REM   scripts\migrate-policies.bat [options]
REM
REM Options:
REM   --source-db=<connection-string>  Source database connection string (required)
REM   --dry-run                        Run without committing changes
REM   --tenant=<tenant-hash>           Migrate specific tenant only
REM   --skip-templates                 Skip policy template migration
REM   --skip-policies                  Skip policy migration

echo.
echo ========================================
echo   Policy Data Migration
echo ========================================
echo.

REM Check if ts-node is available
where ts-node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] ts-node is not installed
    echo Please install it with: npm install -g ts-node
    exit /b 1
)

REM Check if TypeScript is available
where tsc >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] TypeScript is not installed
    echo Please install it with: npm install -g typescript
    exit /b 1
)

REM Get the directory of this script
set SCRIPT_DIR=%~dp0
set PROJECT_DIR=%SCRIPT_DIR%..

REM Change to project directory
cd /d "%PROJECT_DIR%"

REM Check if .env file exists
if not exist ".env" (
    echo [WARNING] .env file not found
    echo Creating .env from .env.example...
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo [SUCCESS] Created .env file
    ) else (
        echo [ERROR] .env.example not found
        exit /b 1
    )
)

REM Run migration
echo Running migration script...
echo.

ts-node "%SCRIPT_DIR%migrate-policies.ts" %*

if %ERRORLEVEL% EQU 0 (
    echo.
    echo [SUCCESS] Migration completed successfully
) else (
    echo.
    echo [ERROR] Migration failed with exit code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)
