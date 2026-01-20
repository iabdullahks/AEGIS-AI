@echo off
REM Load Testing Script for Microservices Architecture (Windows)
REM This script runs comprehensive load tests and generates reports

setlocal enabledelayedexpansion

REM Configuration
if "%ENVIRONMENT%"=="" set ENVIRONMENT=development
set TIMESTAMP=%date:~-4,4%%date:~-10,2%%date:~-7,2%_%time:~0,2%%time:~3,2%%time:~6,2%
set TIMESTAMP=%TIMESTAMP: =0%
set RESULTS_DIR=results\%TIMESTAMP%
set REPORT_FILE=%RESULTS_DIR%\load_test_report.html

echo === VerifyWise Microservices Load Testing ===
echo Environment: %ENVIRONMENT%
echo Results Directory: %RESULTS_DIR%

REM Create results directory
if not exist "%RESULTS_DIR%" mkdir "%RESULTS_DIR%"

REM Check if k6 is installed
k6 version >nul 2>&1
if errorlevel 1 (
    echo Error: k6 is not installed. Please install k6 first.
    echo Visit: https://k6.io/docs/getting-started/installation/
    exit /b 1
)

REM Function to check system health
echo.
echo === Checking System Health ===

if "%ENVIRONMENT%"=="development" (
    set BASE_URL=http://localhost:8080
) else if "%ENVIRONMENT%"=="staging" (
    set BASE_URL=https://staging-api.verifywise.com
) else if "%ENVIRONMENT%"=="production" (
    set BASE_URL=https://api.verifywise.com
) else (
    set BASE_URL=http://localhost:8080
)

REM Check if API Gateway is responding
curl -s -f "%BASE_URL%/health" >nul 2>&1
if errorlevel 1 (
    echo Error: API Gateway is not responding
    echo Please ensure the system is running before starting load tests
    exit /b 1
) else (
    echo API Gateway is responding
)

REM Initialize test results tracking
set FAILED_TESTS=0
set TOTAL_TESTS=0

echo.
echo Starting comprehensive load testing...

REM Run load test scenarios
echo.
echo === Phase 1: Authentication Load Testing ===
call :run_test "auth-load" "scenarios/auth-load.js" "Test concurrent user authentication, registration, and token management"

echo.
echo === Phase 2: Project Creation Load Testing ===
call :run_test "project-creation" "scenarios/project-creation.js" "Test concurrent project, assessment, and task creation"

echo.
echo === Phase 3: Dashboard Load Testing ===
call :run_test "dashboard-load" "scenarios/dashboard-load.js" "Test dashboard performance with many concurrent users"

echo.
echo === Phase 4: Report Generation Load Testing ===
call :run_test "report-generation" "scenarios/report-generation.js" "Test report generation under load"

echo.
echo === Phase 5: Concurrent Users Testing ===
call :run_test "concurrent-users" "scenarios/concurrent-users.js" "Test system with many concurrent users performing various operations"

echo.
echo === Phase 6: Stress Testing ===
call :run_test "stress-test" "scenarios/stress-test.js" "Test system beyond normal capacity to identify breaking points"

echo.
echo === Phase 7: Spike Testing ===
call :run_test "spike-test" "scenarios/spike-test.js" "Test system response to sudden load spikes"

echo.
echo === Phase 8: Volume Testing ===
call :run_test "volume-test" "scenarios/volume-test.js" "Test system with large amounts of data over extended period"

REM Generate report
call :generate_report

REM Final summary
echo.
echo === Load Testing Complete ===
echo Total Tests: %TOTAL_TESTS%
set /a PASSED_TESTS=%TOTAL_TESTS%-%FAILED_TESTS%
echo Passed: %PASSED_TESTS%

if %FAILED_TESTS% gtr 0 (
    echo Failed: %FAILED_TESTS%
    echo Some tests failed. Please review the results and system performance.
    set EXIT_CODE=1
) else (
    echo All tests passed successfully!
    set EXIT_CODE=0
)

echo Results saved to: %RESULTS_DIR%
echo HTML Report: %REPORT_FILE%

exit /b %EXIT_CODE%

REM Function to run a load test scenario
:run_test
set TEST_NAME=%~1
set TEST_FILE=%~2
set DESCRIPTION=%~3

echo.
echo === Running %TEST_NAME% ===
echo Description: %DESCRIPTION%

set OUTPUT_FILE=%RESULTS_DIR%\%TEST_NAME%_results.json

REM Set environment variables for the test
set START_TIME=%date:~-4,4%%date:~-10,2%%date:~-7,2%%time:~0,2%%time:~3,2%%time:~6,2%000

REM Run the test and capture results
k6 run --out json="%OUTPUT_FILE%" "%TEST_FILE%"
if errorlevel 1 (
    echo Failed: %TEST_NAME% failed
    set /a FAILED_TESTS+=1
) else (
    echo Success: %TEST_NAME% completed successfully
)

set /a TOTAL_TESTS+=1
goto :eof

REM Function to generate HTML report
:generate_report
echo.
echo === Generating Load Test Report ===

echo ^<!DOCTYPE html^> > "%REPORT_FILE%"
echo ^<html^> >> "%REPORT_FILE%"
echo ^<head^> >> "%REPORT_FILE%"
echo     ^<title^>VerifyWise Load Test Report^</title^> >> "%REPORT_FILE%"
echo     ^<style^> >> "%REPORT_FILE%"
echo         body { font-family: Arial, sans-serif; margin: 20px; } >> "%REPORT_FILE%"
echo         .header { background-color: #f0f0f0; padding: 20px; border-radius: 5px; } >> "%REPORT_FILE%"
echo         .test-section { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; } >> "%REPORT_FILE%"
echo         .success { background-color: #d4edda; border-color: #c3e6cb; } >> "%REPORT_FILE%"
echo         .failure { background-color: #f8d7da; border-color: #f5c6cb; } >> "%REPORT_FILE%"
echo         .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; } >> "%REPORT_FILE%"
echo         .metric { background-color: #f8f9fa; padding: 10px; border-radius: 3px; } >> "%REPORT_FILE%"
echo         .metric-value { font-size: 1.2em; font-weight: bold; color: #007bff; } >> "%REPORT_FILE%"
echo     ^</style^> >> "%REPORT_FILE%"
echo ^</head^> >> "%REPORT_FILE%"
echo ^<body^> >> "%REPORT_FILE%"
echo     ^<div class="header"^> >> "%REPORT_FILE%"
echo         ^<h1^>VerifyWise Microservices Load Test Report^</h1^> >> "%REPORT_FILE%"
echo         ^<p^>^<strong^>Environment:^</strong^> %ENVIRONMENT%^</p^> >> "%REPORT_FILE%"
echo         ^<p^>^<strong^>Test Date:^</strong^> %date% %time%^</p^> >> "%REPORT_FILE%"
echo         ^<p^>^<strong^>Test Duration:^</strong^> Approximately 45 minutes^</p^> >> "%REPORT_FILE%"
echo     ^</div^> >> "%REPORT_FILE%"

REM Add test summary
echo     ^<div class="test-section"^> >> "%REPORT_FILE%"
echo         ^<h2^>Test Summary^</h2^> >> "%REPORT_FILE%"
echo         ^<p^>Total Tests: %TOTAL_TESTS%^</p^> >> "%REPORT_FILE%"
set /a PASSED_TESTS=%TOTAL_TESTS%-%FAILED_TESTS%
echo         ^<p^>Passed: %PASSED_TESTS%^</p^> >> "%REPORT_FILE%"
echo         ^<p^>Failed: %FAILED_TESTS%^</p^> >> "%REPORT_FILE%"
echo         ^<h3^>Recommendations^</h3^> >> "%REPORT_FILE%"
echo         ^<ul^> >> "%REPORT_FILE%"
echo             ^<li^>Monitor error rates - should be below 5%% for normal operations^</li^> >> "%REPORT_FILE%"
echo             ^<li^>Response times should be acceptable for user experience^</li^> >> "%REPORT_FILE%"
echo             ^<li^>System should recover gracefully after stress and spike tests^</li^> >> "%REPORT_FILE%"
echo             ^<li^>Consider scaling if performance degrades significantly^</li^> >> "%REPORT_FILE%"
echo         ^</ul^> >> "%REPORT_FILE%"
echo     ^</div^> >> "%REPORT_FILE%"

echo ^</body^> >> "%REPORT_FILE%"
echo ^</html^> >> "%REPORT_FILE%"

echo HTML report generated: %REPORT_FILE%
goto :eof