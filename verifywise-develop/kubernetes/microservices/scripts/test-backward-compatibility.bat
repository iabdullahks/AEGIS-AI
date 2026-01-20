@echo off
REM Backward Compatibility Test Script for Windows
REM 
REM This script runs comprehensive backward compatibility tests for the microservices migration.
REM It validates that all existing frontend API calls continue to work correctly.
REM
REM Requirements: 1.3, 10.3

setlocal enabledelayedexpansion

REM Configuration
if "%API_GATEWAY_URL%"=="" set API_GATEWAY_URL=http://localhost:8080
if "%NAMESPACE%"=="" set NAMESPACE=verifywise-dev
if "%TIMEOUT%"=="" set TIMEOUT=300

echo 🚀 Starting Backward Compatibility Tests
echo API Gateway URL: %API_GATEWAY_URL%
echo Kubernetes Namespace: %NAMESPACE%
echo Timeout: %TIMEOUT%s
echo.

REM Check prerequisites
echo 🔍 Checking prerequisites...

where kubectl >nul 2>&1
if errorlevel 1 (
    echo ❌ kubectl is not installed
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo ❌ npm is not installed
    exit /b 1
)

echo ✅ All prerequisites are available

REM Check if API Gateway is accessible
echo 🔍 Checking API Gateway accessibility...
curl -s --max-time 10 "%API_GATEWAY_URL%/health" >nul 2>&1
if errorlevel 1 (
    echo ❌ API Gateway is not accessible at %API_GATEWAY_URL%
    echo Please ensure the API Gateway is running and accessible.
    exit /b 1
)
echo ✅ API Gateway is accessible

REM Check Kubernetes connectivity
echo 🔍 Checking Kubernetes connectivity...
kubectl get namespace "%NAMESPACE%" >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Kubernetes namespace '%NAMESPACE%' is not accessible
    echo Some tests may not work properly without Kubernetes access.
) else (
    echo ✅ Kubernetes namespace '%NAMESPACE%' is accessible
)

REM Get script directory
set SCRIPT_DIR=%~dp0
set TEST_DIR=%SCRIPT_DIR%..\tests

REM Install dependencies if needed
if exist "%TEST_DIR%\package.json" (
    echo 📦 Installing test dependencies...
    pushd "%TEST_DIR%"
    npm install --silent
    popd
)

REM Run the comprehensive backward compatibility validation
echo 🧪 Running comprehensive backward compatibility tests...
echo.

REM Set environment variables
set API_GATEWAY_URL=%API_GATEWAY_URL%
set NAMESPACE=%NAMESPACE%

REM Run the TypeScript validation script
where ts-node >nul 2>&1
if not errorlevel 1 (
    timeout /t %TIMEOUT% ts-node "%SCRIPT_DIR%validate-backward-compatibility.ts"
    set TEST_EXIT_CODE=!errorlevel!
) else (
    where npx >nul 2>&1
    if not errorlevel 1 (
        timeout /t %TIMEOUT% npx ts-node "%SCRIPT_DIR%validate-backward-compatibility.ts"
        set TEST_EXIT_CODE=!errorlevel!
    ) else (
        echo ❌ Neither ts-node nor npx is available
        echo Please install ts-node globally: npm install -g ts-node
        exit /b 1
    )
)

REM Handle test results
if !TEST_EXIT_CODE! equ 0 (
    echo.
    echo 🎉 All backward compatibility tests passed!
    echo    The microservices migration maintains full backward compatibility.
    exit /b 0
) else (
    echo.
    echo ❌ Some backward compatibility tests failed!
    echo    Review the test output above and fix issues before proceeding.
    exit /b 1
)