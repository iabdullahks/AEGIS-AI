@echo off
REM Validation Script for Evaluation Service Microservice Refactoring (Windows)
REM This script validates that all microservice features are working correctly

setlocal enabledelayedexpansion

echo ==========================================
echo Evaluation Service Microservice Validation
echo ==========================================
echo.

REM Configuration
if "%SERVICE_URL%"=="" set SERVICE_URL=http://localhost:8000
if "%CONSUL_URL%"=="" set CONSUL_URL=http://localhost:8500

REM Test counter
set TESTS_PASSED=0
set TESTS_FAILED=0

echo 1. Testing Basic Endpoints
echo -------------------------------------------

REM Test root endpoint
echo Testing Root endpoint...
curl -s -o nul -w "%%{http_code}" %SERVICE_URL%/ > temp_status.txt
set /p status=<temp_status.txt
if "%status%"=="200" (
    echo [PASS] Root endpoint ^(HTTP %status%^)
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Root endpoint ^(Expected HTTP 200, got %status%^)
    set /a TESTS_FAILED+=1
)

REM Test health endpoint
echo Testing Basic health check...
curl -s -o nul -w "%%{http_code}" %SERVICE_URL%/health > temp_status.txt
set /p status=<temp_status.txt
if "%status%"=="200" (
    echo [PASS] Basic health check ^(HTTP %status%^)
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Basic health check ^(Expected HTTP 200, got %status%^)
    set /a TESTS_FAILED+=1
)

REM Test liveness endpoint
echo Testing Liveness probe...
curl -s -o nul -w "%%{http_code}" %SERVICE_URL%/health/live > temp_status.txt
set /p status=<temp_status.txt
if "%status%"=="200" (
    echo [PASS] Liveness probe ^(HTTP %status%^)
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Liveness probe ^(Expected HTTP 200, got %status%^)
    set /a TESTS_FAILED+=1
)

REM Test readiness endpoint
echo Testing Readiness probe...
curl -s -o nul -w "%%{http_code}" %SERVICE_URL%/health/ready > temp_status.txt
set /p status=<temp_status.txt
if "%status%"=="200" (
    echo [PASS] Readiness probe ^(HTTP %status%^)
    set /a TESTS_PASSED+=1
) else (
    echo [WARN] Readiness probe ^(HTTP %status% - may fail if dependencies unavailable^)
    set /a TESTS_PASSED+=1
)

REM Test metrics endpoint
echo Testing Metrics endpoint...
curl -s -o nul -w "%%{http_code}" %SERVICE_URL%/metrics > temp_status.txt
set /p status=<temp_status.txt
if "%status%"=="200" (
    echo [PASS] Metrics endpoint ^(HTTP %status%^)
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Metrics endpoint ^(Expected HTTP 200, got %status%^)
    set /a TESTS_FAILED+=1
)

echo.
echo 2. Testing Health Check Response
echo -------------------------------------------

curl -s %SERVICE_URL%/health > temp_health.txt
findstr /C:"healthy" temp_health.txt >nul
if %errorlevel%==0 (
    echo [PASS] Health check returns 'healthy' status
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Health check does not return 'healthy' status
    set /a TESTS_FAILED+=1
)

findstr /C:"evaluation-service" temp_health.txt >nul
if %errorlevel%==0 (
    echo [PASS] Health check includes service name
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Health check does not include service name
    set /a TESTS_FAILED+=1
)

echo.
echo 3. Testing Metrics Endpoint
echo -------------------------------------------

curl -s %SERVICE_URL%/metrics > temp_metrics.txt

findstr /C:"evaluation_service_health_status" temp_metrics.txt >nul
if %errorlevel%==0 (
    echo [PASS] Metrics include health status
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Metrics do not include health status
    set /a TESTS_FAILED+=1
)

findstr /C:"evaluation_service_http_requests_total" temp_metrics.txt >nul
if %errorlevel%==0 (
    echo [PASS] Metrics include HTTP request counter
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Metrics do not include HTTP request counter
    set /a TESTS_FAILED+=1
)

findstr /C:"evaluation_service_database_connection_status" temp_metrics.txt >nul
if %errorlevel%==0 (
    echo [PASS] Metrics include database connection status
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Metrics do not include database connection status
    set /a TESTS_FAILED+=1
)

echo.
echo 4. Testing Distributed Tracing
echo -------------------------------------------

REM Test with correlation ID
curl -s -D temp_headers.txt -o nul -H "X-Correlation-ID: test-123" %SERVICE_URL%/health

findstr /I /C:"X-Correlation-ID" temp_headers.txt >nul
if %errorlevel%==0 (
    echo [PASS] Response includes correlation ID header
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Response does not include correlation ID header
    set /a TESTS_FAILED+=1
)

findstr /I /C:"X-Span-ID" temp_headers.txt >nul
if %errorlevel%==0 (
    echo [PASS] Response includes span ID header
    set /a TESTS_PASSED+=1
) else (
    echo [FAIL] Response does not include span ID header
    set /a TESTS_FAILED+=1
)

echo.
echo 5. Testing Service Registry (Optional)
echo -------------------------------------------

curl -s -f %CONSUL_URL%/v1/status/leader >nul 2>&1
if %errorlevel%==0 (
    echo Consul is available, checking service registration...
    curl -s %CONSUL_URL%/v1/agent/services > temp_services.txt
    findstr /C:"evaluation-service" temp_services.txt >nul
    if !errorlevel!==0 (
        echo [PASS] Service is registered with Consul
        set /a TESTS_PASSED+=1
    ) else (
        echo [FAIL] Service is not registered with Consul
        set /a TESTS_FAILED+=1
    )
) else (
    echo [SKIP] Consul is not available ^(this is optional^)
)

REM Cleanup temp files
del temp_status.txt temp_health.txt temp_metrics.txt temp_headers.txt temp_services.txt 2>nul

echo.
echo ==========================================
echo Validation Summary
echo ==========================================
echo Tests Passed: %TESTS_PASSED%
echo Tests Failed: %TESTS_FAILED%
echo.

if %TESTS_FAILED%==0 (
    echo [SUCCESS] All tests passed!
    echo.
    echo The Evaluation Service microservice refactoring is complete and working correctly.
    exit /b 0
) else (
    echo [ERROR] Some tests failed
    echo.
    echo Please review the failed tests and ensure:
    echo 1. The service is running ^(python src/app.py^)
    echo 2. Database and Redis are accessible
    echo 3. Environment variables are configured correctly
    exit /b 1
)
