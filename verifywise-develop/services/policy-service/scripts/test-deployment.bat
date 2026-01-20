@echo off
REM Test Policy Service Kubernetes deployment
REM Usage: scripts\test-deployment.bat

setlocal enabledelayedexpansion

set NAMESPACE=verifywise
set SERVICE_NAME=policy-service
set FAILED=0

echo ==========================================
echo Testing Policy Service Deployment
echo ==========================================

REM Check if namespace exists
echo Checking namespace...
kubectl get namespace %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo X Namespace %NAMESPACE% does not exist
    exit /b 1
)
echo √ Namespace exists

REM Check deployment
echo.
echo Checking deployment...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo X Deployment %SERVICE_NAME% does not exist
    exit /b 1
)

for /f "tokens=*" %%i in ('kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.spec.replicas}"') do set DESIRED=%%i
for /f "tokens=*" %%i in ('kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.status.readyReplicas}"') do set READY=%%i

if not "%READY%"=="%DESIRED%" (
    echo X Deployment not ready: %READY%/%DESIRED% replicas
    exit /b 1
)
echo √ Deployment ready: %READY%/%DESIRED% replicas

REM Check service
echo.
echo Checking service...
kubectl get service %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo X Service %SERVICE_NAME% does not exist
    exit /b 1
)
echo √ Service exists

REM Check HPA
echo.
echo Checking HPA...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo X HPA %SERVICE_NAME%-hpa does not exist
    exit /b 1
)
echo √ HPA exists

REM Check pods
echo.
echo Checking pods...
for /f "tokens=*" %%i in ('kubectl get pods -l app^=%SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.items[*].metadata.name}"') do set PODS=%%i

if "%PODS%"=="" (
    echo X No pods found
    exit /b 1
)

for %%P in (%PODS%) do (
    for /f "tokens=*" %%S in ('kubectl get pod %%P -n %NAMESPACE% -o jsonpath^="{.status.phase}"') do set STATUS=%%S
    if not "!STATUS!"=="Running" (
        echo X Pod %%P is not running: !STATUS!
        set FAILED=1
    ) else (
        echo √ Pod %%P is running
    )
)

if %FAILED%==1 exit /b 1

REM Test health endpoint
echo.
echo Testing health endpoint...
for /f "tokens=1" %%P in ("%PODS%") do set FIRST_POD=%%P
kubectl exec %FIRST_POD% -n %NAMESPACE% -- wget -q -O- http://localhost:3000/health >nul 2>&1
if errorlevel 1 (
    echo X Health endpoint not responding
    exit /b 1
)
echo √ Health endpoint responding

REM Display resource usage
echo.
echo ==========================================
echo Resource Usage:
kubectl top pods -l app=%SERVICE_NAME% -n %NAMESPACE% 2>nul
if errorlevel 1 (
    echo Metrics not available (metrics-server may not be installed^)
)

echo.
echo ==========================================
echo √ All deployment tests passed!
echo ==========================================

endlocal
