@echo off
REM Infrastructure Integration Validation Script for Risk Service (Windows)

echo ==========================================
echo Risk Service Infrastructure Validation
echo ==========================================
echo.

REM Configuration
if "%RISK_SERVICE_URL%"=="" set RISK_SERVICE_URL=http://localhost:3003
if "%CONSUL_URL%"=="" set CONSUL_URL=http://localhost:8500
if "%SERVICE_NAME%"=="" set SERVICE_NAME=risk-service
if "%SERVICE_ID%"=="" set SERVICE_ID=risk-service-1

echo Configuration:
echo   Risk Service URL: %RISK_SERVICE_URL%
echo   Consul URL: %CONSUL_URL%
echo   Service Name: %SERVICE_NAME%
echo   Service ID: %SERVICE_ID%
echo.

echo Checking if Risk Service is running...
curl -s -f "%RISK_SERVICE_URL%/health" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Risk Service is running
) else (
    echo [ERROR] Risk Service is not running at %RISK_SERVICE_URL%
    echo Please start the Risk Service first:
    echo   cd services\risk-service
    echo   npm run dev
    exit /b 1
)

echo Checking if Consul is running...
curl -s -f "%CONSUL_URL%/v1/status/leader" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Consul is running
) else (
    echo [WARNING] Consul is not running at %CONSUL_URL%
    echo Some tests will be skipped.
)

echo.
echo Running validation tests...
echo.

REM Run TypeScript validation script
call ts-node scripts\validate-infrastructure.ts

echo.
echo Validation complete!
