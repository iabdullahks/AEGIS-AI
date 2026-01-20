@echo off
REM Checkpoint Validation Script for Evaluation Service (Windows)
REM Task 31: Validate Evaluation Service

setlocal enabledelayedexpansion

set NAMESPACE=verifywise-services
set SERVICE_NAME=evaluation-service

echo ========================================
echo Evaluation Service - Checkpoint Validation
echo Task 31: Validate Evaluation Service
echo ========================================
echo.

REM Check if kubectl is installed
where kubectl >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] kubectl is not installed
    exit /b 1
)

REM Check if Python is installed
where python >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python is not installed
    exit /b 1
)

REM Install required Python packages
echo Installing required Python packages...
python -m pip install -q requests pika colorama 2>nul
if %ERRORLEVEL% neq 0 (
    echo [WARNING] Some packages may already be installed
)

REM Check if cluster is accessible
echo Checking Kubernetes cluster connectivity...
kubectl cluster-info >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Cannot connect to Kubernetes cluster
    exit /b 1
)
echo [OK] Kubernetes cluster is accessible

REM Check if namespace exists
echo Checking namespace: %NAMESPACE%
kubectl get namespace %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Namespace %NAMESPACE% does not exist
    exit /b 1
)
echo [OK] Namespace %NAMESPACE% exists

REM Check if service is deployed
echo Checking if %SERVICE_NAME% is deployed...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] %SERVICE_NAME% deployment not found
    exit /b 1
)
echo [OK] %SERVICE_NAME% deployment exists

REM Check pod status
echo Checking pod status...
for /f "tokens=*" %%i in ('kubectl get pods -n %NAMESPACE% -l app^=%SERVICE_NAME% -o jsonpath^="{.items[0].status.phase}" 2^>nul') do set POD_STATUS=%%i
if not "%POD_STATUS%"=="Running" (
    echo [ERROR] %SERVICE_NAME% pod is not running (status: %POD_STATUS%)
    kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
    exit /b 1
)
echo [OK] %SERVICE_NAME% pod is running

REM Get pod name
for /f "tokens=*" %%i in ('kubectl get pods -n %NAMESPACE% -l app^=%SERVICE_NAME% -o jsonpath^="{.items[0].metadata.name}"') do set POD_NAME=%%i
echo Pod name: %POD_NAME%

REM Check if RabbitMQ is accessible
echo Checking RabbitMQ connectivity...
for /f "tokens=*" %%i in ('kubectl get svc rabbitmq-service -n %NAMESPACE% -o jsonpath^="{.spec.clusterIP}" 2^>nul') do set RABBITMQ_HOST=%%i
if "%RABBITMQ_HOST%"=="" (
    echo [WARNING] RabbitMQ service not found in cluster
    echo Using localhost for RabbitMQ
    set RABBITMQ_URL=amqp://guest:guest@localhost:5672/
) else (
    set RABBITMQ_URL=amqp://guest:guest@%RABBITMQ_HOST%:5672/
    echo [OK] RabbitMQ service found: %RABBITMQ_HOST%
)

REM Port forward the service for testing
echo Setting up port forwarding...
start /B kubectl port-forward -n %NAMESPACE% svc/%SERVICE_NAME% 8000:8000
timeout /t 3 /nobreak >nul

REM Run Python validation script
echo Running comprehensive validation tests...
echo.

set EVALUATION_SERVICE_URL=http://localhost:8000
set API_GATEWAY_URL=http://localhost:8080
set RABBITMQ_URL=%RABBITMQ_URL%

python "%~dp0validate-checkpoint.py"
set VALIDATION_RESULT=%ERRORLEVEL%

REM Check recent logs for errors
echo.
echo Checking recent logs for errors...
kubectl logs -n %NAMESPACE% %POD_NAME% --tail=100 | findstr /I "error" >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [WARNING] Found error messages in recent logs
    echo Recent errors:
    kubectl logs -n %NAMESPACE% %POD_NAME% --tail=100 | findstr /I "error" | more +0
) else (
    echo [OK] No errors found in recent logs
)

REM Display resource usage
echo.
echo Resource usage:
kubectl top pod %POD_NAME% -n %NAMESPACE% 2>nul
if %ERRORLEVEL% neq 0 (
    echo [WARNING] Metrics server not available
)

REM Display HPA status
echo.
echo Horizontal Pod Autoscaler status:
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% 2>nul
if %ERRORLEVEL% neq 0 (
    echo [WARNING] HPA not found
)

REM Kill port forwarding
taskkill /F /IM kubectl.exe /FI "WINDOWTITLE eq kubectl*" >nul 2>nul

echo.
echo ========================================
echo Validation Complete
echo ========================================

exit /b %VALIDATION_RESULT%
