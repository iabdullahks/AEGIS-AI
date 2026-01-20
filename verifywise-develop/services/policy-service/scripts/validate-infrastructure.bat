@echo off
REM Infrastructure Integration Validation Script for Policy Service
REM Tests service registry, config service, tracing, and metrics

echo ==========================================
echo Policy Service Infrastructure Validation
echo ==========================================
echo.

REM Check if service is running
echo Checking if Policy Service is running...
curl -s http://localhost:3007/health >nul 2>&1
if %errorlevel% neq 0 (
    echo X Policy Service is not running on port 3007
    echo Please start the service first with: npm run dev
    exit /b 1
)

echo √ Policy Service is running
echo.

REM Run validation script
echo Running infrastructure validation tests...
echo.

call npx ts-node scripts/validate-infrastructure.ts

echo.
echo Validation complete!
