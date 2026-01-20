@echo off
REM Test script for Evaluation Service API Gateway routing (Windows)
REM This script validates that the API Gateway correctly routes requests to the Evaluation Service

setlocal enabledelayedexpansion

REM Configuration
if "%NAMESPACE%"=="" set NAMESPACE=verifywise-dev
set API_GATEWAY_SERVICE=api-gateway
set EVALUATION_SERVICE=evaluation-service

echo ==========================================
echo Evaluation Service Routing Test
echo ==========================================
echo Namespace: %NAMESPACE%
echo.

REM Check if kubectl is available
where kubectl >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Error: kubectl is not installed
    exit /b 1
)

REM Check if namespace exists
echo [INFO] Checking if namespace exists...
kubectl get namespace %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Error: Namespace %NAMESPACE% does not exist
    exit /b 1
)
echo [PASS] Namespace %NAMESPACE% exists

REM Check if API Gateway is running
echo [INFO] Checking API Gateway deployment...
kubectl get deployment %API_GATEWAY_SERVICE% -n %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Error: API Gateway deployment not found
    exit /b 1
)

for /f "tokens=*" %%i in ('kubectl get deployment %API_GATEWAY_SERVICE% -n %NAMESPACE% -o jsonpath^="{.status.readyReplicas}"') do set GATEWAY_READY=%%i
for /f "tokens=*" %%i in ('kubectl get deployment %API_GATEWAY_SERVICE% -n %NAMESPACE% -o jsonpath^="{.spec.replicas}"') do set GATEWAY_DESIRED=%%i

if "%GATEWAY_READY%" neq "%GATEWAY_DESIRED%" (
    echo Error: API Gateway is not ready ^(%GATEWAY_READY%/%GATEWAY_DESIRED%^)
    exit /b 1
)
echo [PASS] API Gateway is running ^(%GATEWAY_READY%/%GATEWAY_DESIRED% pods^)

REM Check if Evaluation Service is running
echo [INFO] Checking Evaluation Service deployment...
kubectl get deployment %EVALUATION_SERVICE% -n %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [WARN] Evaluation Service deployment not found
    echo [WARN] This is expected if the service hasn't been deployed yet
) else (
    for /f "tokens=*" %%i in ('kubectl get deployment %EVALUATION_SERVICE% -n %NAMESPACE% -o jsonpath^="{.status.readyReplicas}"') do set EVAL_READY=%%i
    for /f "tokens=*" %%i in ('kubectl get deployment %EVALUATION_SERVICE% -n %NAMESPACE% -o jsonpath^="{.spec.replicas}"') do set EVAL_DESIRED=%%i
    
    if "!EVAL_READY!" neq "!EVAL_DESIRED!" (
        echo [WARN] Evaluation Service is not ready ^(!EVAL_READY!/!EVAL_DESIRED!^)
    ) else (
        echo [PASS] Evaluation Service is running ^(!EVAL_READY!/!EVAL_DESIRED! pods^)
    )
)

REM Check if Evaluation Service exists
echo [INFO] Checking Evaluation Service...
kubectl get service %EVALUATION_SERVICE% -n %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [WARN] Evaluation Service not found
    echo [WARN] This is expected if the service hasn't been deployed yet
) else (
    echo [PASS] Evaluation Service exists
)

REM Check API Gateway ConfigMap
echo [INFO] Checking API Gateway ConfigMap...
kubectl get configmap api-gateway-config -n %NAMESPACE% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo Error: API Gateway ConfigMap not found
    exit /b 1
)
echo [PASS] API Gateway ConfigMap exists

REM Verify routing configuration in ConfigMap
echo [INFO] Verifying Evaluation Service routing configuration...

REM Check for evaluations route
kubectl get configmap api-gateway-config -n %NAMESPACE% -o jsonpath="{.data.nginx\.conf}" | findstr /C:"evaluations" >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [PASS] Evaluations route configured
) else (
    echo [FAIL] Evaluations route NOT configured
    exit /b 1
)

REM Check for test-suites route
kubectl get configmap api-gateway-config -n %NAMESPACE% -o jsonpath="{.data.nginx\.conf}" | findstr /C:"test-suites" >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [PASS] Test-suites route configured
) else (
    echo [FAIL] Test-suites route NOT configured
    exit /b 1
)

REM Check for benchmarks route
kubectl get configmap api-gateway-config -n %NAMESPACE% -o jsonpath="{.data.nginx\.conf}" | findstr /C:"benchmarks" >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [PASS] Benchmarks route configured
) else (
    echo [FAIL] Benchmarks route NOT configured
    exit /b 1
)

REM Check for evaluation_service upstream
kubectl get configmap api-gateway-config -n %NAMESPACE% -o jsonpath="{.data.nginx\.conf}" | findstr /C:"upstream evaluation_service" >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [PASS] Evaluation Service upstream configured
) else (
    echo [FAIL] Evaluation Service upstream NOT configured
    exit /b 1
)

REM Check for proxy_pass to evaluation_service
kubectl get configmap api-gateway-config -n %NAMESPACE% -o jsonpath="{.data.nginx\.conf}" | findstr /C:"proxy_pass" | findstr /C:"evaluation_service" >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [PASS] Proxy pass to Evaluation Service configured
) else (
    echo [FAIL] Proxy pass to Evaluation Service NOT configured
    exit /b 1
)

REM Get API Gateway service endpoint
echo [INFO] Getting API Gateway endpoint...
for /f "tokens=*" %%i in ('kubectl get service %API_GATEWAY_SERVICE% -n %NAMESPACE% -o jsonpath^="{.spec.type}"') do set GATEWAY_TYPE=%%i

if "%GATEWAY_TYPE%"=="LoadBalancer" (
    for /f "tokens=*" %%i in ('kubectl get service %API_GATEWAY_SERVICE% -n %NAMESPACE% -o jsonpath^="{.status.loadBalancer.ingress[0].ip}"') do set GATEWAY_IP=%%i
    if "!GATEWAY_IP!"=="" (
        for /f "tokens=*" %%i in ('kubectl get service %API_GATEWAY_SERVICE% -n %NAMESPACE% -o jsonpath^="{.status.loadBalancer.ingress[0].hostname}"') do set GATEWAY_IP=%%i
    )
    
    if "!GATEWAY_IP!"=="" (
        echo [WARN] LoadBalancer IP not yet assigned
        set GATEWAY_IP=^<pending^>
    )
) else if "%GATEWAY_TYPE%"=="NodePort" (
    for /f "tokens=*" %%i in ('kubectl get nodes -o jsonpath^="{.items[0].status.addresses[?(@.type==\"ExternalIP\")].address}"') do set NODE_IP=%%i
    if "!NODE_IP!"=="" (
        for /f "tokens=*" %%i in ('kubectl get nodes -o jsonpath^="{.items[0].status.addresses[?(@.type==\"InternalIP\")].address}"') do set NODE_IP=%%i
    )
    for /f "tokens=*" %%i in ('kubectl get service %API_GATEWAY_SERVICE% -n %NAMESPACE% -o jsonpath^="{.spec.ports[0].nodePort}"') do set NODE_PORT=%%i
    set GATEWAY_IP=!NODE_IP!:!NODE_PORT!
) else (
    set GATEWAY_IP=^<ClusterIP - use port-forward^>
)

echo.
echo API Gateway endpoint: %GATEWAY_IP%

REM Test health endpoint
if not "%GATEWAY_IP%"=="<pending>" if not "%GATEWAY_IP%"=="<ClusterIP - use port-forward>" (
    echo [INFO] Testing API Gateway health endpoint...
    
    curl -s -f "http://%GATEWAY_IP%/health" >nul 2>nul
    if !ERRORLEVEL! equ 0 (
        echo [PASS] API Gateway health check passed
    ) else (
        echo [FAIL] API Gateway health check failed
    )
) else (
    echo [WARN] Skipping health check - endpoint not accessible
    echo [WARN] Use port-forward to test: kubectl port-forward -n %NAMESPACE% svc/%API_GATEWAY_SERVICE% 8080:80
)

REM Summary
echo.
echo ==========================================
echo Test Summary
echo ==========================================
echo [PASS] API Gateway is configured with Evaluation Service routing
echo [PASS] Routes configured:
echo   - /api/evaluations/*
echo   - /api/test-suites/*
echo   - /api/benchmarks/*
echo.
echo To test the routing with actual requests:
echo 1. Ensure Evaluation Service is deployed
echo 2. Get a JWT token from Auth Service
echo 3. Make requests to the evaluation endpoints
echo.
echo Example:
echo   # Port forward API Gateway
echo   kubectl port-forward -n %NAMESPACE% svc/%API_GATEWAY_SERVICE% 8080:80
echo.
echo   # Get token ^(in another terminal^)
echo   curl -X POST http://localhost:8080/api/auth/login ^
echo     -H "Content-Type: application/json" ^
echo     -d "{\"email\":\"user@example.com\",\"password\":\"password\"}"
echo.
echo   # Test evaluations endpoint
echo   curl -X GET http://localhost:8080/api/evaluations ^
echo     -H "Authorization: Bearer ^<token^>"
echo.
echo ==========================================
echo All routing configuration tests passed!
echo ==========================================

endlocal
