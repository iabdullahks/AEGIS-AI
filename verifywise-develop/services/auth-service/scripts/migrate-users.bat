@echo off
REM User Data Migration Script
REM Wrapper script for running the TypeScript migration on Windows

setlocal enabledelayedexpansion

set "SCRIPT_DIR=%~dp0"
set "PROJECT_DIR=%SCRIPT_DIR%.."

echo User Data Migration
echo ===================
echo.

REM Check if .env file exists
if not exist "%PROJECT_DIR%\.env" (
    echo Error: .env file not found at %PROJECT_DIR%\.env
    echo Please create a .env file with the required database configuration.
    exit /b 1
)

REM Parse command line arguments
set DRY_RUN=false
set SHOW_HELP=false

:parse_args
if "%~1"=="" goto end_parse
if /i "%~1"=="--dry-run" (
    set DRY_RUN=true
    shift
    goto parse_args
)
if /i "%~1"=="--help" (
    set SHOW_HELP=true
    shift
    goto parse_args
)
if /i "%~1"=="-h" (
    set SHOW_HELP=true
    shift
    goto parse_args
)
echo Unknown option: %~1
set SHOW_HELP=true
shift
goto parse_args

:end_parse

if "%SHOW_HELP%"=="true" (
    echo Usage: migrate-users.bat [OPTIONS]
    echo.
    echo Options:
    echo   --dry-run    Run migration in dry-run mode ^(no data written^)
    echo   --help, -h   Show this help message
    echo.
    echo Environment Variables ^(set in .env^):
    echo   Monolith Database:
    echo     MONOLITH_DB_HOST     - Monolith database host ^(default: localhost^)
    echo     MONOLITH_DB_PORT     - Monolith database port ^(default: 5432^)
    echo     MONOLITH_DB_NAME     - Monolith database name ^(default: verifywise^)
    echo     MONOLITH_DB_USER     - Monolith database user ^(default: postgres^)
    echo     MONOLITH_DB_PASSWORD - Monolith database password
    echo.
    echo   Auth Service Database:
    echo     AUTH_DB_HOST         - Auth Service database host ^(default: localhost^)
    echo     AUTH_DB_PORT         - Auth Service database port ^(default: 5433^)
    echo     AUTH_DB_NAME         - Auth Service database name ^(default: auth_service^)
    echo     AUTH_DB_USER         - Auth Service database user ^(default: auth_user^)
    echo     AUTH_DB_PASSWORD     - Auth Service database password
    echo.
    echo   Other:
    echo     EXPORT_PATH          - Path to save export files ^(default: ./exports^)
    exit /b 0
)

REM Set dry run environment variable
if "%DRY_RUN%"=="true" (
    set DRY_RUN=true
    echo Running in DRY RUN mode - no data will be written
    echo.
)

REM Check if node_modules exists
if not exist "%PROJECT_DIR%\node_modules" (
    echo Installing dependencies...
    cd /d "%PROJECT_DIR%"
    call npm install
    echo.
)

REM Compile TypeScript if needed
if not exist "%PROJECT_DIR%\dist" (
    echo Compiling TypeScript...
    cd /d "%PROJECT_DIR%"
    call npm run build
    echo.
)

REM Run the migration
echo Starting migration...
echo.
cd /d "%PROJECT_DIR%"
call npx ts-node "%SCRIPT_DIR%migrate-users.ts"

echo.
echo Migration script completed

endlocal
