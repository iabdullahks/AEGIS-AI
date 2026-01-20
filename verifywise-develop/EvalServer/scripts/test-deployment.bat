@echo off
REM Test Evaluation Service Deployment
REM This script tests the deployed Evaluation Service in Kubernetes

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=evaluation-service
set NAMESPACE=verifywise-services
set SERVICE_PORT=8000

echo ==========================================
echo Testing Evaluation Service Deployment
echo ==========================================
echo Service: %SERVICE_NAME%
echo Namespace: %NAMESPACE%
echo ==========================================

REM Check if kubectl is available
where kubectl >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ kubectl not found
    exit /b 1
)

REM Check if service exists
echo Checking if service exists...
kubectl get svc %SERVICE_NAME% -n %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ Service not found in namespace %NAMESPACE%
    exit /b 1
)

echo ✓ Service exists

REM Check if pods are running
echo Checking pod status...
for /f %%i in ('kubectl get pods -n %NAMESPACE% -l app^=%SERVICE_NAME% --field-selector^=status.phase^=Running -o json ^| jq ".items | length"') do set POD_COUNT=%%i

if "%POD_COUNT%"=="0" (
    echo ✗ No running pods found
    kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
    exit /b 1
)

echo ✓ Found %POD_COUNT% running pod(s)

REM Get a pod name
for /f %%i in ('kubectl get pods -n %NAMESPACE% -l app^=%SERVICE_NAME% --field-selector^=status.phase^=Running -o jsonpath^="{.items[0].metadata.name}"') do set POD_NAME=%%i
echo Testing pod: %POD_NAME%

REM Test health endpoint
echo.
echo Testing health endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -s http://localhost:%SERVICE_PORT%/health > temp_health.txt 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ Health check failed
    del temp_health.txt 2>nul
    exit /b 1
)

echo ✓ Health check passed
type temp_health.txt
del temp_health.txt

REM Test ready endpoint
echo.
echo Testing ready endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -s http://localhost:%SERVICE_PORT%/ready > temp_ready.txt 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ Ready check failed
    del temp_ready.txt 2>nul
    exit /b 1
)

echo ✓ Ready check passed
type temp_ready.txt
del temp_ready.txt

REM Test metrics endpoint
echo.
echo Testing metrics endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -s http://localhost:%SERVICE_PORT%/metrics > temp_metrics.txt 2>nul
if %ERRORLEVEL% neq 0 (
    echo ⚠ Metrics endpoint not responding (this may be expected)
) else (
    echo ✓ Metrics endpoint responding
)
del temp_metrics.txt 2>nul

REM Test root endpoint
echo.
echo Testing root endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -s http://localhost:%SERVICE_PORT%/ > temp_root.txt 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ Root endpoint failed
    del temp_root.txt 2>nul
    exit /b 1
)

echo ✓ Root endpoint passed
type temp_root.txt
del temp_root.txt

REM Check HPA status
echo.
echo Checking HPA status...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%

REM Display recent logs
echo.
echo Recent logs from %POD_NAME%:
echo ==========================================
kubectl logs %POD_NAME% -n %NAMESPACE% --tail=20

echo.
echo ==========================================
echo All Tests Passed!
echo ==========================================
echo Service: %SERVICE_NAME%
echo Namespace: %NAMESPACE%
echo Running Pods: %POD_COUNT%
echo.
echo To access the service locally:
echo   kubectl port-forward svc/%SERVICE_NAME% %SERVICE_PORT%:%SERVICE_PORT% -n %NAMESPACE%
echo   Then visit: http://localhost:%SERVICE_PORT%
echo ==========================================

endlocal
