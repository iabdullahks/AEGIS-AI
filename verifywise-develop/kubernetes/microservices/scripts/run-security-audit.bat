@echo off
REM Comprehensive Security Audit Runner Script for Windows
REM Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8

setlocal enabledelayedexpansion

echo 🔒 Microservices Security Audit
echo ==================================
echo.

REM Get script directory
set "SCRIPT_DIR=%~dp0"
set "PROJECT_ROOT=%SCRIPT_DIR%..\..\.."

echo Checking prerequisites...

REM Check if kubectl is available
kubectl version --client >nul 2>&1
if errorlevel 1 (
    echo ❌ kubectl is not installed or not in PATH
    echo Please install kubectl to run Kubernetes security checks
    exit /b 1
)

REM Check if Node.js is available
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed
    exit /b 1
)

REM Check if npx is available
npx --version >nul 2>&1
if errorlevel 1 (
    echo ❌ npx is not available
    exit /b 1
)

REM Check if ts-node is available
npx ts-node --version >nul 2>&1
if errorlevel 1 (
    echo ⚠️  ts-node not found, installing...
    npm install -g ts-node typescript
)

echo ✅ Prerequisites check passed
echo.

REM Set environment variables if not already set
if not defined API_GATEWAY_URL set "API_GATEWAY_URL=http://localhost:8080"
if not defined TEST_USER_EMAIL set "TEST_USER_EMAIL=test@verifywise.com"
if not defined TEST_USER_PASSWORD set "TEST_USER_PASSWORD=TestPassword123!"

echo Configuration:
echo API Gateway URL: %API_GATEWAY_URL%
echo Test User Email: %TEST_USER_EMAIL%
echo.

REM Check if Kubernetes cluster is accessible
echo Checking Kubernetes cluster access...
kubectl cluster-info >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Kubernetes cluster not accessible
    echo Kubernetes-specific security tests will be skipped
) else (
    echo ✅ Kubernetes cluster is accessible
    
    REM Check if verifywise-dev namespace exists
    kubectl get namespace verifywise-dev >nul 2>&1
    if errorlevel 1 (
        echo ⚠️  verifywise-dev namespace not found
        echo Some Kubernetes-specific tests may fail
    ) else (
        echo ✅ verifywise-dev namespace found
    )
)

echo.

REM Create reports directory
set "REPORTS_DIR=%SCRIPT_DIR%..\reports"
if not exist "%REPORTS_DIR%" mkdir "%REPORTS_DIR%"

echo Starting comprehensive security audit...
echo.

REM Change to script directory for execution
cd /d "%SCRIPT_DIR%"

REM Run the comprehensive security audit
npx ts-node run-security-audit.ts
if errorlevel 1 (
    echo.
    echo ❌ Security audit failed or found critical issues
    echo.
    echo Please review the audit results and address critical security issues before proceeding.
    echo.
    echo Reports available at:
    echo   📄 %REPORTS_DIR%\comprehensive-security-audit-report.json
    echo   📄 %REPORTS_DIR%\security-audit-summary.md
    echo.
    exit /b 1
) else (
    echo.
    echo 🎉 Security audit completed successfully!
    echo.
    echo Reports generated:
    echo   📄 Detailed JSON report: %REPORTS_DIR%\comprehensive-security-audit-report.json
    echo   📄 Summary Markdown report: %REPORTS_DIR%\security-audit-summary.md
    echo.
    echo Next steps:
    echo   1. Review the detailed reports
    echo   2. Address any critical security issues
    echo   3. Implement recommended security improvements
    echo   4. Schedule regular security audits
    echo.
    exit /b 0
)

endlocal