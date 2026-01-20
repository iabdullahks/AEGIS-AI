@echo off
REM Test Reporting Service Routing Script for Windows
REM This script tests API Gateway routing to the Reporting Service

setlocal enabledelayedexpansion

REM Configuration
if "%NAMESPACE%"=="" set NAMESPACE=verifywise-dev
set API_GATEWAY_SERVICE=api-gateway
set TIMEOUT=30

echo [INFO] Starting Reporting Service routing tests
echo [INFO] Namespace: %NAMESPACE%

REM Check if namespace exists
kubectl get namespace %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Namespace %NAMESPACE% does not exist
    exit /b 1
)

REM Check if API Gateway is running
echo [INFO] Checking API Gateway deployment
kubectl get deployment %API_GATEWAY_SERVICE% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] API Gateway deployment not found
    exit /b 1
) else (
    echo [SUCCESS] API Gateway deployment exists
)

echo [INFO] Checking API Gateway service
kubectl get service %API_GATEWAY_SERVICE% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] API Gateway service not found
    exit /b 1
) else (
    echo [SUCCESS] API Gateway service exists
)

echo [INFO] Waiting for API Gateway pods to be ready
kubectl wait --for=condition=ready pod -l app=%API_GATEWAY_SERVICE% -n %NAMESPACE% --timeout=60s
if errorlevel 1 (
    echo [ERROR] API Gateway pods not ready
    exit /b 1
) else (
    echo [SUCCESS] API Gateway pods are ready
)

REM Check if Reporting Service is running
echo [INFO] Checking Reporting Service deployment
kubectl get deployment reporting-service -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Reporting Service deployment not found
    exit /b 1
) else (
    echo [SUCCESS] Reporting Service deployment exists
)

echo [INFO] Checking Reporting Service service
kubectl get service reporting-service -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Reporting Service service not found
    exit /b 1
) else (
    echo [SUCCESS] Reporting Service service exists
)

echo [INFO] Waiting for Reporting Service pods to be ready
kubectl wait --for=condition=ready pod -l app=reporting-service -n %NAMESPACE% --timeout=60s
if errorlevel 1 (
    echo [ERROR] Reporting Service pods not ready
    exit /b 1
) else (
    echo [SUCCESS] Reporting Service pods are ready
)

REM Test API Gateway health endpoint
echo [INFO] Testing API Gateway health endpoint
kubectl port-forward service/%API_GATEWAY_SERVICE% -n %NAMESPACE% 8080:80 >nul 2>&1 &
set PORT_FORWARD_PID=%!

timeout /t 3 /nobreak >nul

curl -s -o nul -w "%%{http_code}" --connect-timeout %TIMEOUT% "http://localhost:8080/health" > temp_response.txt
set /p RESPONSE_CODE=<temp_response.txt
del temp_response.txt

if "%RESPONSE_CODE%"=="200" (
    echo [SUCCESS] Health endpoint returned 200
) else (
    echo [ERROR] Health endpoint returned %RESPONSE_CODE% (expected 200)
)

REM Test Reporting Service routing endpoints
echo [INFO] Testing Reporting Service routing endpoints

REM Test dashboard endpoints (may return 401 without auth, but should route correctly)
echo [INFO] Testing /api/dashboard/executive
curl -s -o nul -w "%%{http_code}" --connect-timeout %TIMEOUT% "http://localhost:8080/api/dashboard/executive" > temp_response.txt
set /p RESPONSE_CODE=<temp_response.txt
del temp_response.txt

if "%RESPONSE_CODE%"=="401" (
    echo [SUCCESS] /api/dashboard/executive returned 401 (routing works)
) else (
    echo [INFO] /api/dashboard/executive returned %RESPONSE_CODE%
)

echo [INFO] Testing /api/reports
curl -s -o nul -w "%%{http_code}" --connect-timeout %TIMEOUT% "http://localhost:8080/api/reports" > temp_response.txt
set /p RESPONSE_CODE=<temp_response.txt
del temp_response.txt

if "%RESPONSE_CODE%"=="401" (
    echo [SUCCESS] /api/reports returned 401 (routing works)
) else (
    echo [INFO] /api/reports returned %RESPONSE_CODE%
)

echo [INFO] Testing /api/activity-logs
curl -s -o nul -w "%%{http_code}" --connect-timeout %TIMEOUT% "http://localhost:8080/api/activity-logs" > temp_response.txt
set /p RESPONSE_CODE=<temp_response.txt
del temp_response.txt

if "%RESPONSE_CODE%"=="401" (
    echo [SUCCESS] /api/activity-logs returned 401 (routing works)
) else (
    echo [INFO] /api/activity-logs returned %RESPONSE_CODE%
)

echo [INFO] Testing /api/metrics/summary
curl -s -o nul -w "%%{http_code}" --connect-timeout %TIMEOUT% "http://localhost:8080/api/metrics/summary" > temp_response.txt
set /p RESPONSE_CODE=<temp_response.txt
del temp_response.txt

if "%RESPONSE_CODE%"=="401" (
    echo [SUCCESS] /api/metrics/summary returned 401 (routing works)
) else (
    echo [INFO] /api/metrics/summary returned %RESPONSE_CODE%
)

REM Test non-existent endpoint (should return 404)
echo [INFO] Testing /api/nonexistent (should return 404)
curl -s -o nul -w "%%{http_code}" --connect-timeout %TIMEOUT% "http://localhost:8080/api/nonexistent" > temp_response.txt
set /p RESPONSE_CODE=<temp_response.txt
del temp_response.txt

if "%RESPONSE_CODE%"=="404" (
    echo [SUCCESS] /api/nonexistent returned 404 (correct)
) else (
    echo [ERROR] /api/nonexistent returned %RESPONSE_CODE% (expected 404)
)

REM Clean up port-forward
taskkill /f /im kubectl.exe >nul 2>&1

echo [SUCCESS] All Reporting Service routing tests completed!

endlocal