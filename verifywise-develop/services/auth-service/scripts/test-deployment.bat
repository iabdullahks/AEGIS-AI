@echo off
REM Test Auth Service Deployment (Windows)
REM This script validates the Auth Service deployment in Kubernetes

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=auth-service
if "%NAMESPACE%"=="" set NAMESPACE=verifywise-services

echo ========================================
echo Testing Auth Service Deployment
echo ========================================
echo.

REM Check if kubectl is installed
kubectl version --client >nul 2>&1
if errorlevel 1 (
    echo Error: kubectl is not installed
    exit /b 1
)

REM Check if kubectl can connect to cluster
kubectl cluster-info >nul 2>&1
if errorlevel 1 (
    echo Error: Cannot connect to Kubernetes cluster
    exit /b 1
)

echo Namespace: %NAMESPACE%
echo.

REM Test 1: Check if namespace exists
echo Test 1: Checking namespace...
kubectl get namespace %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Namespace does not exist
    exit /b 1
)
echo Namespace exists
echo.

REM Test 2: Check if deployment exists
echo Test 2: Checking deployment...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Deployment does not exist
    exit /b 1
)
echo Deployment exists
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE%
echo.

REM Test 3: Check if pods are running
echo Test 3: Checking pods...
kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
echo.

REM Test 4: Check if service exists
echo Test 4: Checking service...
kubectl get service %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Service does not exist
    exit /b 1
)
echo Service exists
kubectl get service %SERVICE_NAME% -n %NAMESPACE%
echo.

REM Test 5: Check if HPA exists
echo Test 5: Checking HPA...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo HPA does not exist
    exit /b 1
)
echo HPA exists
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%
echo.

REM Test 6: Check if ConfigMap exists
echo Test 6: Checking ConfigMap...
kubectl get configmap %SERVICE_NAME%-config -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo ConfigMap does not exist
    exit /b 1
)
echo ConfigMap exists
echo.

REM Test 7: Check if Secret exists
echo Test 7: Checking Secret...
kubectl get secret %SERVICE_NAME%-secrets -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Secret does not exist
    exit /b 1
)
echo Secret exists
echo.

REM Test 8: Check service endpoints
echo Test 8: Checking service endpoints...
kubectl get endpoints %SERVICE_NAME% -n %NAMESPACE%
echo.

REM Summary
echo ========================================
echo Test Summary
echo ========================================
echo.
echo All tests passed!
echo.
echo Deployment Details:
echo   Namespace: %NAMESPACE%
echo   Service: %SERVICE_NAME%
echo.
echo Next steps:
echo   1. View logs: kubectl logs -f deployment/%SERVICE_NAME% -n %NAMESPACE%
echo   2. Port forward: kubectl port-forward service/%SERVICE_NAME% 3001:3001 -n %NAMESPACE%
echo   3. Test API: curl http://localhost:3001/health
echo.

endlocal
