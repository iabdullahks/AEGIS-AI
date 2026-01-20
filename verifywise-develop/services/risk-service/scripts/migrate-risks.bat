@echo off
REM Risk Data Migration Script (Windows)
REM
REM This script migrates risk and vendor data from the monolithic database
REM to the Risk Service database.
REM
REM Usage:
REM   migrate-risks.bat --source-db=<connection-string> [options]
REM
REM Options:
REM   --source-db=<string>  Source database connection string (required)
REM   --dry-run             Run without committing changes
REM   --tenant=<string>     Migrate specific tenant only
REM   --skip-vendors        Skip vendor migration
REM   --skip-risks          Skip risk migration

setlocal enabledelayedexpansion

echo ╔════════════════════════════════════════╗
echo ║   Risk Service Data Migration          ║
echo ╚════════════════════════════════════════╝
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Error: Node.js is not installed
    echo Please install Node.js from https://nodejs.org/
    exit /b 1
)

REM Check if we're in the right directory
if not exist "package.json" (
    echo ❌ Error: package.json not found
    echo Please run this script from the risk-service directory
    exit /b 1
)

REM Check if dependencies are installed
if not exist "node_modules" (
    echo ⚠️  Dependencies not installed. Installing...
    call npm install
)

REM Check if TypeScript is compiled
if not exist "dist" (
    echo ⚠️  TypeScript not compiled. Building...
    call npm run build
)

REM Parse arguments
set SOURCE_DB=
set DRY_RUN=
set TENANT=
set SKIP_VENDORS=
set SKIP_RISKS=

:parse_args
if "%~1"=="" goto :args_done
if "%~1"=="--help" goto :show_help

set arg=%~1
if "!arg:~0,12!"=="--source-db=" (
    set SOURCE_DB=!arg:~12!
) else if "%~1"=="--dry-run" (
    set DRY_RUN=--dry-run
) else if "!arg:~0,9!"=="--tenant=" (
    set TENANT=--tenant=!arg:~9!
) else if "%~1"=="--skip-vendors" (
    set SKIP_VENDORS=--skip-vendors
) else if "%~1"=="--skip-risks" (
    set SKIP_RISKS=--skip-risks
) else (
    echo ❌ Unknown option: %~1
    echo Use --help for usage information
    exit /b 1
)
shift
goto :parse_args

:args_done

REM Validate required arguments
if "%SOURCE_DB%"=="" (
    echo ❌ Error: --source-db parameter is required
    echo.
    echo Usage: migrate-risks.bat --source-db=^<connection-string^> [options]
    echo Use --help for more information
    exit /b 1
)

REM Confirm before running live migration
if "%DRY_RUN%"=="" (
    echo ⚠️  WARNING: This will perform a LIVE migration!
    echo    Data will be written to the target database.
    echo.
    set /p CONFIRM="Are you sure you want to continue? (yes/no): "
    if /i not "!CONFIRM!"=="yes" (
        echo Migration cancelled
        exit /b 0
    )
)

REM Build command
set CMD=npx ts-node scripts/migrate-risks.ts --source-db="%SOURCE_DB%"

if not "%DRY_RUN%"=="" (
    set CMD=!CMD! %DRY_RUN%
)

if not "%TENANT%"=="" (
    set CMD=!CMD! %TENANT%
)

if not "%SKIP_VENDORS%"=="" (
    set CMD=!CMD! %SKIP_VENDORS%
)

if not "%SKIP_RISKS%"=="" (
    set CMD=!CMD! %SKIP_RISKS%
)

REM Run migration
echo 🚀 Starting migration...
echo.

call %CMD%

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ Migration completed successfully!
) else (
    echo.
    echo ❌ Migration failed with exit code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)

goto :eof

:show_help
echo Usage: migrate-risks.bat --source-db=^<connection-string^> [options]
echo.
echo Options:
echo   --source-db=^<string^>  Source database connection string (required)
echo   --dry-run             Run without committing changes
echo   --tenant=^<string^>     Migrate specific tenant only
echo   --skip-vendors        Skip vendor migration
echo   --skip-risks          Skip risk migration
echo   --help                Show this help message
exit /b 0
