@echo off
REM Test Policy Service Routing through API Gateway
REM This script validates that the API Gateway correctly routes requests to the Policy Service

setlocal enabledelayedexpansion

REM Configuration
set NAMESPACE=verifywise-dev
set API_GATEWAY_SERVICE=api-gateway
set POLICY_SERVICE=policy-service

echo ==========================================
echo Policy Service Routing Test
echo ==========================================
echo Namespace: %NAMESPACE%
echo API Gateway: %API_GATEWAY_SERVICE%
echo Policy Service: %POLICY_SERVICE%
echo.

REM Step 1: Check if services are running
echo Step 1: Checking if services are running...
kubectl get pods -n %NAMESPACE% -l app=api-gateway >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] API Gateway pods are not running
    exit /b 1
)
echo [OK] API Gateway pods are running

kubectl get pods -n %NAMESPACE% -l app=policy-service >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Policy Service pods are not running
    exit /b 1
)
echo [OK] Policy Service pods are running

REM Step 2: Check if services are ready
echo.
echo Step 2: Checking if services are ready...
kubectl wait --for=condition=ready pod -l app=api-gateway -n %NAMESPACE% --timeout=60s >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] API Gateway is not ready
    exit /b 1
)
echo [OK] API Gateway is ready

kubectl wait --for=condition=ready pod -l app=policy-service -n %NAMESPACE% --timeout=60s >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Policy Service is not ready
    exit /b 1
)
echo [OK] Policy Service is ready

REM Step 3: Get API Gateway endpoint
echo.
echo Step 3: Getting API Gateway endpoint...
for /f "tokens=*" %%i in ('kubectl get pods -n %NAMESPACE% -l app=api-gateway -o jsonpath^="{.items[0].metadata.name}"') do set API_GATEWAY_POD=%%i
echo [INFO] API Gateway Pod: %API_GATEWAY_POD%

REM Step 4: Test Policy Service health endpoint directly
echo.
echo Step 4: Testing Policy Service health endpoint directly...
for /f "tokens=*" %%i in ('kubectl get pods -n %NAMESPACE% -l app=policy-service -o jsonpath^="{.items[0].metadata.name}"') do set POLICY_POD=%%i
echo [INFO] Policy Service Pod: %POLICY_POD%

kubectl exec -n %NAMESPACE% %POLICY_POD% -- curl -s http://localhost:3000/health >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Policy Service health endpoint is not accessible
    exit /b 1
)
echo [OK] Policy Service health endpoint is accessible

REM Step 5: Test routing through API Gateway - /api/policies
echo.
echo Step 5: Testing /api/policies routing through API Gateway...
echo [INFO] Setting up port forward to API Gateway...
start /B kubectl port-forward -n %NAMESPACE% svc/%API_GATEWAY_SERVICE% 8080:80 >nul 2>&1
timeout /t 3 /nobreak >nul

echo [INFO] Testing GET /api/policies...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/policies > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt
if "%RESPONSE%"=="200" (
    echo [OK] GET /api/policies routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/policies routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/policies routed successfully (HTTP %RESPONSE%^)
) else (
    echo [ERROR] GET /api/policies routing failed (HTTP %RESPONSE%^)
    taskkill /F /IM kubectl.exe >nul 2>&1
    exit /b 1
)

REM Step 6: Test routing through API Gateway - /api/policy-templates
echo.
echo Step 6: Testing /api/policy-templates routing through API Gateway...
echo [INFO] Testing GET /api/policy-templates...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/policy-templates > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt
if "%RESPONSE%"=="200" (
    echo [OK] GET /api/policy-templates routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/policy-templates routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/policy-templates routed successfully (HTTP %RESPONSE%^)
) else (
    echo [ERROR] GET /api/policy-templates routing failed (HTTP %RESPONSE%^)
    taskkill /F /IM kubectl.exe >nul 2>&1
    exit /b 1
)

REM Step 7: Test routing through API Gateway - /api/compliance-frameworks
echo.
echo Step 7: Testing /api/compliance-frameworks routing through API Gateway...
echo [INFO] Testing GET /api/compliance-frameworks...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/compliance-frameworks > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt
if "%RESPONSE%"=="200" (
    echo [OK] GET /api/compliance-frameworks routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/compliance-frameworks routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/compliance-frameworks routed successfully (HTTP %RESPONSE%^)
) else (
    echo [ERROR] GET /api/compliance-frameworks routing failed (HTTP %RESPONSE%^)
    taskkill /F /IM kubectl.exe >nul 2>&1
    exit /b 1
)

REM Step 8: Test specific policy endpoint
echo.
echo Step 8: Testing specific policy endpoint...
echo [INFO] Testing GET /api/policies/test-id...
curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/policies/test-id > temp_response.txt 2>nul
set /p RESPONSE=<temp_response.txt
del temp_response.txt
if "%RESPONSE%"=="200" (
    echo [OK] GET /api/policies/:id routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="401" (
    echo [OK] GET /api/policies/:id routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="403" (
    echo [OK] GET /api/policies/:id routed successfully (HTTP %RESPONSE%^)
) else if "%RESPONSE%"=="404" (
    echo [OK] GET /api/policies/:id routed successfully (HTTP %RESPONSE%^)
) else (
    echo [ERROR] GET /api/policies/:id routing failed (HTTP %RESPONSE%^)
    taskkill /F /IM kubectl.exe >nul 2>&1
    exit /b 1
)

REM Step 9: Verify NGINX configuration
echo.
echo Step 9: Verifying NGINX configuration in API Gateway...
echo [INFO] Checking NGINX config for Policy Service routes...
kubectl exec -n %NAMESPACE% %API_GATEWAY_POD% -- cat /etc/nginx/nginx.conf | findstr /C:"Policy Service routes" >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] NGINX configuration does not contain Policy Service routes
    taskkill /F /IM kubectl.exe >nul 2>&1
    exit /b 1
)
echo [OK] NGINX configuration contains Policy Service routes

kubectl exec -n %NAMESPACE% %API_GATEWAY_POD% -- cat /etc/nginx/nginx.conf | findstr /C:"location ~ ^/api/(policies|policy-templates|compliance-frameworks)" >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] NGINX configuration does not have correct location block
    taskkill /F /IM kubectl.exe >nul 2>&1
    exit /b 1
)
echo [OK] NGINX configuration has correct location block for Policy Service endpoints

REM Cleanup
echo.
echo Cleaning up...
taskkill /F /IM kubectl.exe >nul 2>&1
echo [INFO] Port forward stopped

echo.
echo ==========================================
echo All Policy Service routing tests passed!
echo ==========================================
echo.
echo Summary:
echo   - API Gateway is routing /api/policies/* to Policy Service
echo   - API Gateway is routing /api/policy-templates/* to Policy Service
echo   - API Gateway is routing /api/compliance-frameworks/* to Policy Service
echo   - NGINX configuration is correct
echo.
echo Next steps:
echo   1. Test with authentication tokens
echo   2. Test POST/PUT/DELETE operations
echo   3. Monitor logs for any routing issues
echo   4. Verify rate limiting is working

endlocal
