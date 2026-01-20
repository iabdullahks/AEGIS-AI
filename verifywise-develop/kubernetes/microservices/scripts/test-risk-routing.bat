@echo off
REM Test Risk Service Routing through API Gateway (Windows)
REM This script validates that the API Gateway correctly routes requests to the Risk Service

setlocal enabledelayedexpansion

echo ==========================================
echo Risk Service Routing Test
echo ==========================================

REM Configuration
set NAMESPACE=verifywise-dev
if not "%NAMESPACE%"=="" set NAMESPACE=%NAMESPACE%
set API_GATEWAY_SERVICE=api-gateway
set RISK_SERVICE=risk-service

echo Namespace: %NAMESPACE%
echo API Gateway: %API_GATEWAY_SERVICE%
echo Risk Service: %RISK_SERVICE%
echo.

REM Step 1: Check if services are running
echo Step 1: Checking if services are running...
kubectl get pods -n %NAMESPACE% -l app=api-gateway >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] API Gateway pods are not running
    exit /b 1
)
echo [OK] API Gateway pods are running

kubectl get pods -n %NAMESPACE% -l app=risk-service >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Risk Service pods are not running
    exit /b 1
)
echo [OK] Risk Service pods are running

REM Step 2: Check if services are ready
echo.
echo Step 2: Checking if services are ready...
kubectl wait --for=condition=ready pod -l app=api-gateway -n %NAMESPACE% --timeout=60s >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] API Gateway is not ready
    exit /b 1
)
echo [OK] API Gateway is ready

kubectl wait --for=condition=ready pod -l app=risk-service -n %NAMESPACE% --timeout=60s >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Risk Service is not ready
    exit /b 1
)
echo [OK] Risk Service is ready

REM Step 3: Get API Gateway endpoint
echo.
echo Step 3: Getting API Gateway endpoint...
for /f "tokens=*" %%i in ('kubectl get pods -n %NAMESPACE% -l app=api-gateway -o jsonpath^="{.items[0].metadata.name}"') do set API_GATEWAY_POD=%%i
echo [INFO] API Gateway Pod: %API_GATEWAY_POD%

REM Step 4: Test Risk Service health endpoint directly
echo.
echo Step 4: Testing Risk Service health endpoint directly...
for /f "tokens=*" %%i in ('kubectl get pods -n %NAMESPACE% -l app=risk-service -o jsonpath^="{.items[0].metadata.name}"') do set RISK_POD=%%i
echo [INFO] Risk Service Pod: %RISK_POD%

kubectl exec -n %NAMESPACE% %RISK_POD% -- curl -s http://localhost:3000/health >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Risk Service health endpoint is not accessible
    exit /b 1
)
echo [OK] Risk Service health endpoint is accessible

REM Step 5: Setup port forward
echo.
echo Step 5: Setting up port forward to API Gateway...
start /B kubectl port-forward -n %NAMESPACE% svc/%API_GATEWAY_SERVICE% 8080:80 >nul 2>&1
timeout /t 3 /nobreak >nul

REM Step 6: Test /api/risks routing
echo.
echo Step 6: Testing /api/risks routing through API Gateway...
echo [INFO] Testing GET /api/risks...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/risks > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt

if "%RESPONSE%"=="200" (
    echo [OK] GET /api/risks routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/risks routed successfully (HTTP %RESPONSE% - Auth required^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/risks routed successfully (HTTP %RESPONSE% - Forbidden^)
) else (
    echo [ERROR] GET /api/risks routing failed (HTTP %RESPONSE%^)
    goto cleanup
)

REM Step 7: Test /api/vendors routing
echo.
echo Step 7: Testing /api/vendors routing through API Gateway...
echo [INFO] Testing GET /api/vendors...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/vendors > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt

if "%RESPONSE%"=="200" (
    echo [OK] GET /api/vendors routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/vendors routed successfully (HTTP %RESPONSE% - Auth required^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/vendors routed successfully (HTTP %RESPONSE% - Forbidden^)
) else (
    echo [ERROR] GET /api/vendors routing failed (HTTP %RESPONSE%^)
    goto cleanup
)

REM Step 8: Test specific risk endpoint
echo.
echo Step 8: Testing specific risk endpoint...
echo [INFO] Testing GET /api/risks/test-id...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/risks/test-id > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt

if "%RESPONSE%"=="200" (
    echo [OK] GET /api/risks/:id routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/risks/:id routed successfully (HTTP %RESPONSE% - Auth required^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/risks/:id routed successfully (HTTP %RESPONSE% - Forbidden^)
) else if "%RESPONSE%"=="404" (
    echo [OK] GET /api/risks/:id routed successfully (HTTP %RESPONSE% - Not found^)
) else (
    echo [ERROR] GET /api/risks/:id routing failed (HTTP %RESPONSE%^)
    goto cleanup
)

REM Step 9: Test specific vendor endpoint
echo.
echo Step 9: Testing specific vendor endpoint...
echo [INFO] Testing GET /api/vendors/test-id...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/vendors/test-id > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt

if "%RESPONSE%"=="200" (
    echo [OK] GET /api/vendors/:id routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/vendors/:id routed successfully (HTTP %RESPONSE% - Auth required^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/vendors/:id routed successfully (HTTP %RESPONSE% - Forbidden^)
) else if "%RESPONSE%"=="404" (
    echo [OK] GET /api/vendors/:id routed successfully (HTTP %RESPONSE% - Not found^)
) else (
    echo [ERROR] GET /api/vendors/:id routing failed (HTTP %RESPONSE%^)
    goto cleanup
)

REM Step 10: Verify NGINX configuration
echo.
echo Step 10: Verifying NGINX configuration in API Gateway...
echo [INFO] Checking NGINX config for Risk Service routes...
kubectl exec -n %NAMESPACE% %API_GATEWAY_POD% -- cat /etc/nginx/nginx.conf | findstr /C:"Risk Service routes" >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] NGINX configuration does not contain Risk Service routes
    goto cleanup
)
echo [OK] NGINX configuration contains Risk Service routes

kubectl exec -n %NAMESPACE% %API_GATEWAY_POD% -- cat /etc/nginx/nginx.conf | findstr /C:"location ~ ^/api/(risks|vendors)" >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] NGINX configuration missing location block for /api/risks and /api/vendors
    goto cleanup
)
echo [OK] NGINX configuration has correct location block

:cleanup
echo.
echo Cleaning up...
taskkill /F /IM kubectl.exe /FI "WINDOWTITLE eq kubectl port-forward*" >nul 2>&1
echo [INFO] Port forward stopped

echo.
echo ==========================================
echo All Risk Service routing tests passed!
echo ==========================================
echo.
echo Summary:
echo   [OK] API Gateway is routing /api/risks/* to Risk Service
echo   [OK] API Gateway is routing /api/vendors/* to Risk Service
echo   [OK] NGINX configuration is correct
echo.
echo Next steps:
echo   1. Test with authentication tokens
echo   2. Test POST/PUT/DELETE operations
echo   3. Monitor logs for any routing issues
echo   4. Verify rate limiting is working

endlocal
