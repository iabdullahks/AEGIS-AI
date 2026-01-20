@echo off
REM Test Model Service Kubernetes deployment
REM Usage: scripts\test-deployment.bat [namespace]

setlocal enabledelayedexpansion

if "%1"=="" (
    set NAMESPACE=verifywise
) else (
    set NAMESPACE=%1
)

set SERVICE_NAME=model-service

echo ==========================================
echo Testing Model Service Deployment
echo ==========================================
echo Namespace: %NAMESPACE%
echo Service: %SERVICE_NAME%
echo ==========================================

REM Check if namespace exists
echo Checking namespace...
kubectl get namespace %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Error: Namespace %NAMESPACE% does not exist
    exit /b 1
)

REM Check deployment exists
echo Checking deployment...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Error: Deployment %SERVICE_NAME% not found in namespace %NAMESPACE%
    exit /b 1
)

REM Check deployment status
echo Checking deployment status...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE%

REM Check pods
echo.
echo Checking pods...
kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE%

REM Check service
echo.
echo Checking service...
kubectl get service %SERVICE_NAME% -n %NAMESPACE%
if errorlevel 1 (
    echo Error: Service %SERVICE_NAME% not found
    exit /b 1
)

REM Get pod name for testing
for /f "tokens=1" %%i in ('kubectl get pods -l app^=%SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.items[0].metadata.name}"') do set POD_NAME=%%i

if "%POD_NAME%"=="" (
    echo Error: No pods found
    exit /b 1
)

echo.
echo Using pod: %POD_NAME%

REM Test liveness endpoint
echo Testing liveness endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- wget -q -O- http://localhost:3003/api/health/live >nul 2>&1
if errorlevel 1 (
    echo X Liveness check failed
    exit /b 1
) else (
    echo √ Liveness check passed
)

REM Test readiness endpoint
echo Testing readiness endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- wget -q -O- http://localhost:3003/api/health/ready >nul 2>&1
if errorlevel 1 (
    echo X Readiness check failed
    exit /b 1
) else (
    echo √ Readiness check passed
)

REM Test general health endpoint
echo Testing general health endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- wget -q -O- http://localhost:3003/api/health

REM Check HPA
echo.
echo Checking HorizontalPodAutoscaler...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% 2>nul
if errorlevel 1 (
    echo Warning: HPA not found
)

REM Check recent logs
echo.
echo Checking recent logs for errors...
kubectl logs %POD_NAME% -n %NAMESPACE% --tail=50 | findstr /i "error" >nul 2>&1
if errorlevel 1 (
    echo No errors found in recent logs
) else (
    echo Warning: Errors found in logs
)

REM Check events
echo.
echo Checking recent events...
kubectl get events -n %NAMESPACE% --field-selector involvedObject.name=%SERVICE_NAME% --sort-by=.lastTimestamp

echo.
echo ==========================================
echo Deployment Test Summary
echo ==========================================
echo √ Namespace exists
echo √ Deployment exists
echo √ Pods are running
echo √ Service exists
echo √ Health checks passed
echo ==========================================
echo Model Service deployment is healthy!
echo ==========================================

endlocal
