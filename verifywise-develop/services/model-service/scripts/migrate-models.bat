@echo off
REM Model Data Migration Script (Windows)
REM This script migrates model inventory data from the monolithic database to the Model Service database

setlocal enabledelayedexpansion

set SCRIPT_DIR=%~dp0
set PROJECT_DIR=%SCRIPT_DIR%..

echo ========================================
echo Model Data Migration Script
echo ========================================

REM Check if .env file exists
if not exist "%PROJECT_DIR%\.env" (
    echo Warning: .env file not found
    echo Creating .env from .env.example...
    if exist "%PROJECT_DIR%\.env.example" (
        copy "%PROJECT_DIR%\.env.example" "%PROJECT_DIR%\.env"
        echo Created .env file
        echo Please configure database credentials in .env
        exit /b 1
    ) else (
        echo Error: .env.example not found
        exit /b 1
    )
)

REM Check for Node.js
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Error: Node.js is not installed
    exit /b 1
)

REM Check for npm
where npm >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Error: npm is not installed
    exit /b 1
)

REM Check if node_modules exists
if not exist "%PROJECT_DIR%\node_modules" (
    echo Installing dependencies...
    cd /d "%PROJECT_DIR%"
    call npm install
)

REM Parse command line arguments
set DRY_RUN=false
set BATCH_SIZE=100

:parse_args
if "%~1"=="" goto end_parse_args
if /i "%~1"=="--dry-run" (
    set DRY_RUN=true
    shift
    goto parse_args
)
if /i "%~1"=="--batch-size" (
    set BATCH_SIZE=%~2
    shift
    shift
    goto parse_args
)
if /i "%~1"=="--help" (
    echo.
    echo Usage: %~nx0 [OPTIONS]
    echo.
    echo Options:
    echo   --dry-run           Preview migration without committing changes
    echo   --batch-size N      Number of records to process in each batch (default: 100^)
    echo   --help              Show this help message
    echo.
    echo Environment Variables:
    echo   MONOLITH_DB_HOST         Monolithic database host
    echo   MONOLITH_DB_PORT         Monolithic database port
    echo   MONOLITH_DB_NAME         Monolithic database name
    echo   MONOLITH_DB_USER         Monolithic database user
    echo   MONOLITH_DB_PASSWORD     Monolithic database password
    echo.
    echo   MODEL_SERVICE_DB_HOST    Model Service database host
    echo   MODEL_SERVICE_DB_PORT    Model Service database port
    echo   MODEL_SERVICE_DB_NAME    Model Service database name
    echo   MODEL_SERVICE_DB_USER    Model Service database user
    echo   MODEL_SERVICE_DB_PASSWORD Model Service database password
    echo.
    exit /b 0
)
echo Unknown option: %~1
echo Use --help for usage information
exit /b 1

:end_parse_args

REM Display configuration
echo.
echo Configuration:
echo   Dry Run: %DRY_RUN%
echo   Batch Size: %BATCH_SIZE%
echo.

REM Change to project directory
cd /d "%PROJECT_DIR%"

REM Check if ts-node is available
where ts-node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Installing ts-node...
    call npm install -g ts-node
)

REM Run the migration script
echo Starting migration...
set DRY_RUN=%DRY_RUN%
set BATCH_SIZE=%BATCH_SIZE%
call ts-node "%SCRIPT_DIR%migrate-models.ts"

if %ERRORLEVEL% equ 0 (
    echo.
    echo Migration completed successfully!
    
    if "%DRY_RUN%"=="true" (
        echo.
        echo This was a dry run. To perform actual migration, run:
        echo   %~nx0
    )
) else (
    echo.
    echo Migration failed with exit code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)

endlocal
