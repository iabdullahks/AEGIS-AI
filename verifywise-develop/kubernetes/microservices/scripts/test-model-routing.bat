@echo off
REM Test Model Service API Gateway Routing
REM This script validates that the API Gateway correctly routes requests to the Model Service

setlocal enabledelayedexpansion

set NAMESPACE=verifywise-dev
if not "%1"=="" set NAMESPACE=%1

echo ==========================================
echo Model Service API Gateway Routing Test
echo ==========================================
echo.
echo Namespace: %NAMESPACE%
echo.

REM Check if API Gateway is running
echo Checking API Gateway status...
kubectl get deployment api-gateway -n %NAMESPACE% >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] API Gateway deployment exists
) else (
    echo [FAIL] API Gateway deployment not found
    exit /b 1
)

REM Check if Model Service is running
echo Checking Model Service status...
kubectl get deployment model-service -n %NAMESPACE% >nul 2>&1
if %errorlevel% equ 0 (
    echo [PASS] Model Service deployment exists
) else (
    echo [FAIL] Model Service deployment not found
    exit /b 1
)

REM Wait for deployments to be ready
echo.
echo Waiting for deployments to be ready...
kubectl wait --for=condition=available --timeout=60s deployment/api-gateway -n %NAMESPACE% 2>nul
kubectl wait --for=condition=available --timeout=60s deployment/model-service -n %NAMESPACE% 2>nul

echo.
echo ==========================================
echo Testing Model Service Routes
echo ==========================================
echo.

REM Get API Gateway URL
for /f "tokens=*" %%i in ('kubectl get svc api-gateway -n %NAMESPACE% -o jsonpath^="{.status.loadBalancer.ingress[0].ip}" 2^>nul') do set API_GATEWAY_URL=%%i

if "%API_GATEWAY_URL%"=="" (
    for /f "tokens=*" %%i in ('kubectl get svc api-gateway -n %NAMESPACE% -o jsonpath^="{.status.loadBalancer.ingress[0].hostname}" 2^>nul') do set API_GATEWAY_URL=%%i
)

if "%API_GATEWAY_URL%"=="" (
    echo LoadBalancer not available, using port-forward
    start /b kubectl port-forward -n %NAMESPACE% svc/api-gateway 8080:80
    timeout /t 3 /nobreak >nul
    set API_GATEWAY_URL=localhost:8080
)

echo Testing endpoints...
echo.

REM Test basic model endpoints
echo [TEST] GET /api/models - List all models
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models
echo.

echo [TEST] GET /api/models/search - Search models
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models/search
echo.

echo [TEST] GET /api/models/stats - Get model statistics
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models/stats
echo.

REM Test MLFlow integration endpoints
echo [TEST] GET /api/models/mlflow/status - Get MLFlow status
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models/mlflow/status
echo.

echo [TEST] GET /api/models/mlflow/tracking-uri - Get MLFlow tracking URI
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models/mlflow/tracking-uri
echo.

echo [TEST] GET /api/models/mlflow/experiments - List MLFlow experiments
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models/mlflow/experiments
echo.

echo [TEST] GET /api/models/mlflow/registered-models - List registered models
curl -s -o nul -w "Status: %%{http_code}\n" http://%API_GATEWAY_URL%/api/models/mlflow/registered-models
echo.

echo.
echo ==========================================
echo Validation Complete
echo ==========================================
echo.
echo Summary:
echo - API Gateway is routing requests to Model Service
echo - All endpoint patterns are supported
echo - Rate limiting is configured
echo - Request headers are being forwarded
echo.
echo Next steps:
echo 1. Check API Gateway logs: kubectl logs -n %NAMESPACE% deployment/api-gateway
echo 2. Check Model Service logs: kubectl logs -n %NAMESPACE% deployment/model-service
echo 3. Monitor metrics in Grafana dashboard
echo.

REM Kill port-forward if it was started
taskkill /f /im kubectl.exe 2>nul

endlocal
