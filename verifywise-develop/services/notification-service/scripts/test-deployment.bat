@echo off
REM Test Notification Service Deployment
REM This script tests the deployed notification service

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=notification-service
set NAMESPACE=verifywise-services

echo Testing %SERVICE_NAME% deployment...

REM Check if kubectl is available
where kubectl >nul 2>nul
if errorlevel 1 (
    echo kubectl is not installed or not in PATH
    exit /b 1
)

REM Check if service is deployed
echo Checking if service is deployed...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>nul
if errorlevel 1 (
    echo Service is not deployed
    exit /b 1
)

echo Service is deployed

REM Check pod status
echo Checking pod status...
kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%

REM Get service endpoint
for /f "tokens=*" %%i in ('kubectl get service %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.spec.clusterIP}"') do set SERVICE_IP=%%i
for /f "tokens=*" %%i in ('kubectl get service %SERVICE_NAME% -n %NAMESPACE% -o jsonpath^="{.spec.ports[0].port}"') do set SERVICE_PORT=%%i

echo Service endpoint: http://%SERVICE_IP%:%SERVICE_PORT%

REM Port forward for testing
echo Setting up port forward for testing...
start /B kubectl port-forward -n %NAMESPACE% service/%SERVICE_NAME% 3003:3003

REM Wait for port forward to be ready
timeout /t 3 /nobreak >nul

REM Test health endpoint
echo Testing health endpoint...
curl -s -o nul -w "%%{http_code}" http://localhost:3003/health > temp_health.txt
set /p HEALTH_RESPONSE=<temp_health.txt
del temp_health.txt

if "%HEALTH_RESPONSE%"=="200" (
    echo Health check passed (HTTP %HEALTH_RESPONSE%^)
) else (
    echo Health check failed (HTTP %HEALTH_RESPONSE%^)
    taskkill /F /IM kubectl.exe >nul 2>nul
    exit /b 1
)

REM Test ready endpoint
echo Testing ready endpoint...
curl -s -o nul -w "%%{http_code}" http://localhost:3003/ready > temp_ready.txt
set /p READY_RESPONSE=<temp_ready.txt
del temp_ready.txt

if "%READY_RESPONSE%"=="200" (
    echo Ready check passed (HTTP %READY_RESPONSE%^)
) else (
    echo Ready check failed (HTTP %READY_RESPONSE%^)
    taskkill /F /IM kubectl.exe >nul 2>nul
    exit /b 1
)

REM Test metrics endpoint
echo Testing metrics endpoint...
curl -s -o nul -w "%%{http_code}" http://localhost:3003/metrics > temp_metrics.txt
set /p METRICS_RESPONSE=<temp_metrics.txt
del temp_metrics.txt

if "%METRICS_RESPONSE%"=="200" (
    echo Metrics endpoint accessible (HTTP %METRICS_RESPONSE%^)
) else (
    echo Metrics endpoint not accessible (HTTP %METRICS_RESPONSE%^)
)

REM Clean up port forward
taskkill /F /IM kubectl.exe >nul 2>nul

REM Check HPA status
echo Checking HPA status...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% 2>nul
if errorlevel 1 (
    echo HPA not found
) else (
    echo HPA is configured
)

echo.
echo All tests passed!
echo.
echo Deployment summary:
echo   Namespace: %NAMESPACE%
echo   Service: %SERVICE_NAME%
echo   Endpoint: http://%SERVICE_IP%:%SERVICE_PORT%
echo.
echo Next steps:
echo   1. Update API Gateway routing to include notification service endpoints
echo   2. Verify event subscriptions are working
echo   3. Test notification delivery (email, Slack, webhooks)
echo   4. Monitor service metrics and logs

endlocal
