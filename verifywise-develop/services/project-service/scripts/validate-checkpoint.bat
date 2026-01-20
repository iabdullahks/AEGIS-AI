@echo off
REM Project Service Checkpoint Validation Script
REM This script validates the Project Service implementation

echo 🚀 Project Service Checkpoint Validation
echo ========================================

REM Check if the service is running
echo 🔍 Checking if Project Service is running...

REM Get the port from environment or use default
if "%PROJECT_SERVICE_PORT%"=="" (
    set PORT=3003
) else (
    set PORT=%PROJECT_SERVICE_PORT%
)

set SERVICE_URL=http://localhost:%PORT%

REM Check if service is responding using curl (if available) or powershell
curl -f -s "%SERVICE_URL%/health" >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Project Service is running on port %PORT%
) else (
    echo ❌ Project Service is not responding on port %PORT%
    echo Please ensure the service is running before running validation.
    echo You can start it with: npm run dev
    exit /b 1
)

REM Change to project directory
cd /d "%~dp0\.."

REM Install dependencies if needed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install
)

REM Build the project if needed
if not exist "dist" (
    echo 🔨 Building project...
    npm run build
)

REM Run the validation script
echo 🏃 Executing validation script...
npx ts-node scripts/validate-checkpoint.ts

echo ✅ Validation completed!