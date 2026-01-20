@echo off
REM Model Service Checkpoint Validation Script (Windows)
REM This script validates all aspects of the Model Service

echo ==========================================
echo Model Service Checkpoint Validation
echo ==========================================
echo.

REM Configuration
if "%MODEL_SERVICE_URL%"=="" set MODEL_SERVICE_URL=http://localhost:3003
if "%RABBITMQ_URL%"=="" set RABBITMQ_URL=amqp://localhost:5672

echo Configuration:
echo   Model Service URL: %MODEL_SERVICE_URL%
echo   RabbitMQ URL: %RABBITMQ_URL%
echo.

REM Check if service is running
echo Checking if Model Service is running...
curl -s -f "%MODEL_SERVICE_URL%/health" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [32m✓[0m Model Service is running
) else (
    echo [31m✗[0m Model Service is not running
    echo.
    echo Please start the Model Service first:
    echo   cd services\model-service
    echo   npm start
    exit /b 1
)

echo.

REM Check if RabbitMQ is running
echo Checking if RabbitMQ is running...
curl -s -f "http://localhost:15672" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [32m✓[0m RabbitMQ is running
) else (
    echo [33m⚠[0m RabbitMQ may not be running (some tests may fail)
)

echo.
echo ==========================================
echo Running Validation Tests
echo ==========================================
echo.

REM Run the TypeScript validation script
cd /d "%~dp0\.."
call npx ts-node scripts\validate-checkpoint.ts

REM Capture exit code
set EXIT_CODE=%ERRORLEVEL%

echo.
if %EXIT_CODE% EQU 0 (
    echo [32m==========================================
    echo ✓ All validations passed!
    echo ==========================================[0m
) else (
    echo [31m==========================================
    echo ✗ Some validations failed
    echo ==========================================[0m
)

exit /b %EXIT_CODE%
