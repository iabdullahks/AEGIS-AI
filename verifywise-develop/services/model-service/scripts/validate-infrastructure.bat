@echo off
REM Validation script for Model Service infrastructure integration (Windows)
REM This script tests all infrastructure integrations

setlocal enabledelayedexpansion

echo =========================================
echo Model Service Infrastructure Validation
echo =========================================
echo.

REM Configuration
set SERVICE_URL=http://localhost:3003
set CONSUL_URL=http://localhost:8500
set RABBITMQ_URL=http://localhost:15672

REM Test counter
set TESTS_PASSED=0
set TESTS_FAILED=0

echo 1. Checking Infrastructure Services
echo -----------------------------------

REM Check Consul
curl -s -f "%CONSUL_URL%/v1/status/leader" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Consul is running
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Consul is not running
    set /a TESTS_FAILED+=1
)

REM Check RabbitMQ
curl -s -f -u guest:guest "%RABBITMQ_URL%/api/overview" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] RabbitMQ is running
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] RabbitMQ is not running
    set /a TESTS_FAILED+=1
)

echo.
echo 2. Checking Model Service
echo -------------------------

REM Check if service is running
curl -s -f "%SERVICE_URL%/api/health/live" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Model Service is running
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Model Service is not running
    set /a TESTS_FAILED+=1
)

echo.
echo 3. Testing Health Endpoints
echo ---------------------------

REM Test main health endpoint
curl -s -f "%SERVICE_URL%/api/health" | findstr /C:"healthy" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Main health check returns healthy status
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Main health check failed
    set /a TESTS_FAILED+=1
)

REM Test readiness endpoint
curl -s -f "%SERVICE_URL%/api/health/ready" | findstr /C:"ready" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Readiness check returns ready status
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Readiness check failed
    set /a TESTS_FAILED+=1
)

REM Test liveness endpoint
curl -s -f "%SERVICE_URL%/api/health/live" | findstr /C:"alive" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Liveness check returns alive status
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Liveness check failed
    set /a TESTS_FAILED+=1
)

echo.
echo 4. Testing Metrics Endpoint
echo ---------------------------

REM Test metrics endpoint
curl -s -f "%SERVICE_URL%/api/metrics" | findstr /C:"model_service" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Metrics endpoint returns Prometheus metrics
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Metrics endpoint failed
    set /a TESTS_FAILED+=1
)

REM Check for specific metrics
curl -s "%SERVICE_URL%/api/metrics" | findstr /C:"model_service_http_requests_total" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] HTTP request metrics are exposed
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] HTTP request metrics not found
    set /a TESTS_FAILED+=1
)

curl -s "%SERVICE_URL%/api/metrics" | findstr /C:"model_service_health_status" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Health status metrics are exposed
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Health status metrics not found
    set /a TESTS_FAILED+=1
)

echo.
echo 5. Testing Service Registry Integration
echo ---------------------------------------

REM Check if service is registered in Consul
curl -s "%CONSUL_URL%/v1/catalog/service/model-service" | findstr /C:"model-service" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Service is registered in Consul
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Service is not registered in Consul
    set /a TESTS_FAILED+=1
)

REM Check service health in Consul
curl -s "%CONSUL_URL%/v1/health/service/model-service?passing=true" | findstr /C:"model-service" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Service health check is passing in Consul
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Service health check is not passing in Consul
    set /a TESTS_FAILED+=1
)

echo.
echo 6. Testing Distributed Tracing
echo ------------------------------

REM Test correlation ID propagation
set CORRELATION_ID=test-%RANDOM%
curl -s -H "X-Correlation-ID: %CORRELATION_ID%" "%SERVICE_URL%/api/health" | findstr /C:"healthy" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Request with correlation ID succeeded
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Request with correlation ID failed
    set /a TESTS_FAILED+=1
)

REM Check if correlation ID is in response headers
curl -s -I -H "X-Correlation-ID: %CORRELATION_ID%" "%SERVICE_URL%/api/health" | findstr /C:"X-Correlation-ID" >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Correlation ID is returned in response headers
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Correlation ID not found in response headers
    set /a TESTS_FAILED+=1
)

echo.
echo =========================================
echo Validation Summary
echo =========================================
echo Tests Passed: %TESTS_PASSED%
echo Tests Failed: %TESTS_FAILED%
echo.

if %TESTS_FAILED% equ 0 (
    echo [SUCCESS] All tests passed!
    exit /b 0
) else (
    echo [ERROR] Some tests failed. Please check the output above.
    exit /b 1
)
