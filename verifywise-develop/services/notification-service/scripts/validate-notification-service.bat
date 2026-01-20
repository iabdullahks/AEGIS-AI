@echo off
REM Notification Service Validation Script (Windows)
REM This script validates all key functionalities of the Notification Service

setlocal enabledelayedexpansion

echo ========================================
echo Notification Service Validation
echo ========================================
echo.

REM Check if service is running
echo Checking if Notification Service is running...
if "%NOTIFICATION_SERVICE_URL%"=="" set NOTIFICATION_SERVICE_URL=http://localhost:3003

curl -s -f "%NOTIFICATION_SERVICE_URL%/health" >nul 2>&1
if %errorlevel% equ 0 (
    echo [32m✓ Notification Service is running[0m
) else (
    echo [31m✗ Notification Service is not running at %NOTIFICATION_SERVICE_URL%[0m
    echo [33mPlease start the service first:[0m
    echo   cd services\notification-service
    echo   npm run dev
    exit /b 1
)

REM Check if RabbitMQ is running
echo Checking if RabbitMQ is running...
if "%RABBITMQ_URL%"=="" set RABBITMQ_URL=amqp://localhost:5672

rabbitmqctl status >nul 2>&1
if %errorlevel% equ 0 (
    echo [32m✓ RabbitMQ is running[0m
) else (
    echo [33m⚠ RabbitMQ may not be running (rabbitmqctl status failed)[0m
)

REM Install dependencies if needed
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
)

REM Compile TypeScript if needed
if not exist "dist" (
    echo Compiling TypeScript...
    call npm run build
)

REM Run the validation script
echo Running validation tests...
echo.

REM Set environment variables
if "%TEST_EMAIL%"=="" set TEST_EMAIL=test@example.com
if "%TEST_SLACK_CHANNEL%"=="" set TEST_SLACK_CHANNEL=#test-notifications

REM Run the TypeScript validation script
call npx ts-node scripts\validate-notification-service.ts

REM Capture exit code
set EXIT_CODE=%errorlevel%

echo.
if %EXIT_CODE% equ 0 (
    echo ========================================
    echo [32m✓ Validation completed successfully[0m
    echo ========================================
) else (
    echo ========================================
    echo [31m✗ Validation failed[0m
    echo ========================================
)

exit /b %EXIT_CODE%
