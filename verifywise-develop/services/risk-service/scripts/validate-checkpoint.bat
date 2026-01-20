@echo off
REM Risk Service Checkpoint Validation Script
REM This script validates all aspects of the Risk Service

setlocal enabledelayedexpansion

echo ================================================================================
echo                   RISK SERVICE CHECKPOINT VALIDATION
echo ================================================================================
echo.

REM Configuration
if "%RISK_SERVICE_URL%"=="" set RISK_SERVICE_URL=http://localhost:3003
if "%RABBITMQ_URL%"=="" set RABBITMQ_URL=amqp://localhost:5672

echo Configuration:
echo   Risk Service URL: %RISK_SERVICE_URL%
echo   RabbitMQ URL: %RABBITMQ_URL%
echo.

REM Check if Risk Service is running
echo Checking if Risk Service is running...
curl -s -f "%RISK_SERVICE_URL%/health" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [32m[OK] Risk Service is running[0m
) else (
    echo [31m[ERROR] Risk Service is not running[0m
    echo.
    echo Please start the Risk Service first:
    echo   cd services\risk-service
    echo   npm run dev
    exit /b 1
)

REM Check if RabbitMQ is running
echo Checking if RabbitMQ is running...
netstat -an | find "5672" | find "LISTENING" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [32m[OK] RabbitMQ is running[0m
) else (
    echo [33m[WARNING] RabbitMQ may not be running (some tests may fail)[0m
)

echo.
echo Running validation tests...
echo.

REM Run the TypeScript validation script
cd /d "%~dp0\.."
call npx ts-node scripts\validate-checkpoint.ts

REM Capture exit code
set EXIT_CODE=%ERRORLEVEL%

echo.
if %EXIT_CODE% EQU 0 (
    echo ================================================================================
    echo                         [32mVALIDATION SUCCESSFUL[0m
    echo ================================================================================
) else (
    echo ================================================================================
    echo                         [31mVALIDATION FAILED[0m
    echo ================================================================================
)

exit /b %EXIT_CODE%
