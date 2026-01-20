@echo off
REM End-to-End Test Execution Script for Windows
REM 
REM This script runs comprehensive E2E tests for the microservices architecture
REM 
REM Prerequisites:
REM - All microservices must be deployed and accessible
REM - API Gateway must be configured and running
REM - Set GATEWAY_URL environment variable
REM - Set TEST_USER_EMAIL and TEST_USER_PASSWORD for test user

setlocal enabledelayedexpansion

REM Configuration
if "%GATEWAY_URL%"=="" set GATEWAY_URL=http://localhost:8080
if "%TEST_USER_EMAIL%"=="" set TEST_USER_EMAIL=e2e-test@verifywise.com
if "%TEST_USER_PASSWORD%"=="" set TEST_USER_PASSWORD=E2ETestPassword123!

echo === VerifyWise Microservices E2E Test Suite ===
echo Gateway URL: %GATEWAY_URL%
echo Test User: %TEST_USER_EMAIL%
echo.

REM Function to check if service is available
echo === Pre-flight Checks ===

REM Check if API Gateway is accessible
curl -s -f "%GATEWAY_URL%/health" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] API Gateway is not accessible at %GATEWAY_URL%
    echo Please ensure the API Gateway is running and GATEWAY_URL is correct
    exit /b 1
)

echo [OK] API Gateway is accessible

REM Check individual services
echo Checking Auth Service...
curl -s -f "%GATEWAY_URL%/api/auth/health" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Auth Service is not available
) else (
    echo [OK] Auth Service is available
)

echo Checking Project Service...
curl -s -f "%GATEWAY_URL%/api/projects" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Project Service is not available
) else (
    echo [OK] Project Service is available
)

echo Checking Risk Service...
curl -s -f "%GATEWAY_URL%/api/risks" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Risk Service is not available
) else (
    echo [OK] Risk Service is available
)

echo Checking Model Service...
curl -s -f "%GATEWAY_URL%/api/models" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Model Service is not available
) else (
    echo [OK] Model Service is available
)

echo Checking Policy Service...
curl -s -f "%GATEWAY_URL%/api/policies" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Policy Service is not available
) else (
    echo [OK] Policy Service is available
)

echo Checking Evaluation Service...
curl -s -f "%GATEWAY_URL%/api/evaluations" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Evaluation Service is not available
) else (
    echo [OK] Evaluation Service is available
)

echo Checking Notification Service...
curl -s -f "%GATEWAY_URL%/api/notifications" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Notification Service is not available
) else (
    echo [OK] Notification Service is available
)

echo Checking Reporting Service...
curl -s -f "%GATEWAY_URL%/api/dashboard/executive" >nul 2>&1
if errorlevel 1 (
    echo [WARNING] Reporting Service is not available
) else (
    echo [OK] Reporting Service is available
)

echo.

REM Install dependencies if needed
if not exist "node_modules" (
    echo Installing test dependencies...
    npm install
)

REM Test execution
echo === Test Execution ===

set PASSED_COUNT=0
set FAILED_COUNT=0
set TEST_RESULTS=

REM 1. Contract Tests
echo 1. Running Contract Tests
call npm run test:contracts
if errorlevel 1 (
    echo [FAILED] Contract Tests
    set TEST_RESULTS=!TEST_RESULTS!Contract Tests: FAILED;
    set /a FAILED_COUNT+=1
) else (
    echo [PASSED] Contract Tests
    set TEST_RESULTS=!TEST_RESULTS!Contract Tests: PASSED;
    set /a PASSED_COUNT+=1
)
echo.

REM 2. API Gateway Integration Tests
echo 2. Running API Gateway Integration Tests
call npm run test:integration
if errorlevel 1 (
    echo [FAILED] API Gateway Integration Tests
    set TEST_RESULTS=!TEST_RESULTS!API Gateway Integration: FAILED;
    set /a FAILED_COUNT+=1
) else (
    echo [PASSED] API Gateway Integration Tests
    set TEST_RESULTS=!TEST_RESULTS!API Gateway Integration: PASSED;
    set /a PASSED_COUNT+=1
)
echo.

REM 3. E2E User Workflow Tests
echo 3. Running End-to-End User Workflow Tests
echo Note: These tests will create and modify data in the system
call npm run test:e2e
if errorlevel 1 (
    echo [FAILED] E2E User Workflow Tests
    set TEST_RESULTS=!TEST_RESULTS!E2E User Workflows: FAILED;
    set /a FAILED_COUNT+=1
) else (
    echo [PASSED] E2E User Workflow Tests
    set TEST_RESULTS=!TEST_RESULTS!E2E User Workflows: PASSED;
    set /a PASSED_COUNT+=1
)
echo.

REM Test Summary
echo === Test Summary ===
set /a TOTAL_COUNT=PASSED_COUNT+FAILED_COUNT

for %%i in (%TEST_RESULTS:;= %) do (
    echo %%i
)

echo.
echo Total Tests: %TOTAL_COUNT%
echo Passed: %PASSED_COUNT%
echo Failed: %FAILED_COUNT%

REM Generate test report
set REPORT_FILE=e2e-test-report-%date:~-4,4%%date:~-10,2%%date:~-7,2%-%time:~0,2%%time:~3,2%%time:~6,2%.txt
set REPORT_FILE=%REPORT_FILE: =0%

(
echo VerifyWise Microservices E2E Test Report
echo ========================================
echo Date: %date% %time%
echo Gateway URL: %GATEWAY_URL%
echo Test User: %TEST_USER_EMAIL%
echo.
echo Test Results:
for %%i in (%TEST_RESULTS:;= %) do echo - %%i
echo.
echo Summary:
echo - Total Tests: %TOTAL_COUNT%
echo - Passed: %PASSED_COUNT%
echo - Failed: %FAILED_COUNT%
if %TOTAL_COUNT% gtr 0 (
    set /a SUCCESS_RATE=PASSED_COUNT*100/TOTAL_COUNT
    echo - Success Rate: !SUCCESS_RATE!%%
)
) > "%REPORT_FILE%"

echo Test report saved to: %REPORT_FILE%

REM Exit with appropriate code
if %FAILED_COUNT% equ 0 (
    echo [SUCCESS] All tests passed!
    exit /b 0
) else (
    echo [ERROR] Some tests failed. Check the output above for details.
    exit /b 1
)