@echo off
REM Test Deployment Script for Project Service (Windows)
REM This script tests the deployed Project Service in Kubernetes

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=project-service
set NAMESPACE=verifywise
set SERVICE_PORT=3003

echo Testing %SERVICE_NAME% deployment in Kubernetes...

REM Check if kubectl is available
kubectl version --client >nul 2>&1
if errorlevel 1 (
    echo Error: kubectl is not installed or not in PATH
    exit /b 1
)

REM Check if deployment exists
echo Checking deployment status...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Error: Deployment %SERVICE_NAME% not found in namespace %NAMESPACE%
    exit /b 1
)

REM Check deployment status
for /f "tokens=*" %%i in ('kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.status.readyReplicas}"') do set READY_REPLICAS=%%i
for /f "tokens=*" %%i in ('kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.spec.replicas}"') do set DESIRED_REPLICAS=%%i

echo Deployment status: %READY_REPLICAS%/%DESIRED_REPLICAS% replicas ready

if not "%READY_REPLICAS%"=="%DESIRED_REPLICAS%" (
    echo Warning: Not all replicas are ready
    kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE%
)

REM Test service connectivity
echo Testing service connectivity...
for /f "tokens=*" %%i in ('kubectl get service %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.spec.clusterIP}"') do set SERVICE_IP=%%i
echo Service IP: %SERVICE_IP%

REM Port forward to test the service
echo Setting up port forward to test the service...
start /b kubectl port-forward service/%SERVICE_NAME% %SERVICE_PORT%:%SERVICE_PORT% -n %NAMESPACE%

REM Wait for port forward to be ready
timeout /t 5 /nobreak >nul

REM Test health endpoint
echo Testing health endpoint...
curl -f http://localhost:%SERVICE_PORT%/health >nul 2>&1
if errorlevel 1 (
    echo X Health endpoint is not responding
    set HEALTH_TEST_FAILED=1
) else (
    echo √ Health endpoint is responding
    for /f "tokens=*" %%i in ('curl -s http://localhost:%SERVICE_PORT%/health') do echo Health response: %%i
)

REM Test metrics endpoint
echo Testing metrics endpoint...
curl -f http://localhost:%SERVICE_PORT%/metrics >nul 2>&1
if errorlevel 1 (
    echo X Metrics endpoint is not responding
    set METRICS_TEST_FAILED=1
) else (
    echo √ Metrics endpoint is responding
)

REM Test API endpoints
echo Testing API endpoints...
curl -f http://localhost:%SERVICE_PORT%/api/projects >nul 2>&1
if errorlevel 1 (
    echo X Projects API endpoint is not responding
    set API_TEST_FAILED=1
) else (
    echo √ Projects API endpoint is responding
)

REM Clean up port forward
taskkill /f /im kubectl.exe >nul 2>&1

REM Check HPA status
echo Checking HPA status...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo X HPA is not configured
    set HPA_TEST_FAILED=1
) else (
    kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%
    echo √ HPA is configured
)

REM Summary
echo.
echo === Test Summary ===
if not defined HEALTH_TEST_FAILED if not defined METRICS_TEST_FAILED if not defined API_TEST_FAILED if not defined HPA_TEST_FAILED (
    echo √ All tests passed - Project Service is deployed and working correctly
    exit /b 0
) else (
    echo X Some tests failed - Please check the deployment
    exit /b 1
)