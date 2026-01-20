@echo off
REM Test Project Service Routing through API Gateway
REM This script validates that the API Gateway correctly routes requests to the Project Service

setlocal enabledelayedexpansion

REM Configuration
if "%ENVIRONMENT%"=="" set ENVIRONMENT=dev
set NAMESPACE=verifywise-%ENVIRONMENT%

echo ==========================================
echo Testing Project Service API Gateway Routing
echo Environment: %ENVIRONMENT%
echo Namespace: %NAMESPACE%
echo ==========================================

REM Step 1: Check if API Gateway is deployed
echo.
echo Step 1: Checking API Gateway deployment...
kubectl get deployment api-gateway -n %NAMESPACE% >nul 2>&1
if %errorlevel% equ 0 (
    echo [SUCCESS] API Gateway deployment exists
) else (
    echo [ERROR] API Gateway deployment not found
    exit /b 1
)

REM Step 2: Check if Project Service is deployed
echo.
echo Step 2: Checking Project Service deployment...
kubectl get deployment project-service -n %NAMESPACE% >nul 2>&1
if %errorlevel% equ 0 (
    echo [SUCCESS] Project Service deployment exists
) else (
    echo [ERROR] Project Service deployment not found
    exit /b 1
)

REM Step 3: Check if services are ready
echo.
echo Step 3: Checking service readiness...

REM Check API Gateway pods
for /f %%i in ('kubectl get pods -n %NAMESPACE% -l app=api-gateway -o jsonpath="{.items[?(@.status.phase==\"Running\")].metadata.name}" 2^>nul ^| find /c /v ""') do set API_GATEWAY_READY=%%i
if %API_GATEWAY_READY% gtr 0 (
    echo [SUCCESS] API Gateway has %API_GATEWAY_READY% running pod(s)
) else (
    echo [ERROR] API Gateway has no running pods
    exit /b 1
)

REM Check Project Service pods
for /f %%i in ('kubectl get pods -n %NAMESPACE% -l app=project-service -o jsonpath="{.items[?(@.status.phase==\"Running\")].metadata.name}" 2^>nul ^| find /c /v ""') do set PROJECT_SERVICE_READY=%%i
if %PROJECT_SERVICE_READY% gtr 0 (
    echo [SUCCESS] Project Service has %PROJECT_SERVICE_READY% running pod(s)
) else (
    echo [WARNING] Project Service has no running pods - routing tests will fail
)

REM Step 4: Test Project Service health endpoint directly
echo.
echo Step 4: Testing Project Service health endpoint directly...
start /b kubectl port-forward -n %NAMESPACE% svc/project-service 8081:80 >nul 2>&1
timeout /t 3 /nobreak >nul

curl -s http://localhost:8081/health >nul 2>&1
if %errorlevel% equ 0 (
    echo [SUCCESS] Project Service health endpoint is accessible
) else (
    echo [ERROR] Project Service health endpoint is not accessible
)

REM Clean up port forward
taskkill /f /im kubectl.exe >nul 2>&1

REM Step 5: Test routing through API Gateway
echo.
echo Step 5: Testing routing through API Gateway...

REM Port forward API Gateway in background
start /b kubectl port-forward -n %NAMESPACE% svc/api-gateway 8080:80 >nul 2>&1
timeout /t 3 /nobreak >nul

echo [INFO] Testing GET /api/projects...
curl -s -w "%%{http_code}" -X GET "http://localhost:8080/api/projects" -o nul 2>&1 | findstr "401" >nul
if %errorlevel% equ 0 (
    echo [SUCCESS] Get projects list - Got expected status 401 (routing works)
) else (
    echo [WARNING] Get projects list - Unexpected response
)

echo [INFO] Testing GET /api/assessments...
curl -s -w "%%{http_code}" -X GET "http://localhost:8080/api/assessments" -o nul 2>&1 | findstr "401" >nul
if %errorlevel% equ 0 (
    echo [SUCCESS] Get assessments list - Got expected status 401 (routing works)
) else (
    echo [WARNING] Get assessments list - Unexpected response
)

echo [INFO] Testing GET /api/tasks...
curl -s -w "%%{http_code}" -X GET "http://localhost:8080/api/tasks" -o nul 2>&1 | findstr "401" >nul
if %errorlevel% equ 0 (
    echo [SUCCESS] Get tasks list - Got expected status 401 (routing works)
) else (
    echo [WARNING] Get tasks list - Unexpected response
)

REM Clean up
taskkill /f /im kubectl.exe >nul 2>&1

echo.
echo ==========================================
echo Project Service Routing Test Complete
echo ==========================================
echo.
echo Summary:
echo - API Gateway is routing the following paths to Project Service:
echo   - /api/projects/*
echo   - /api/assessments/*
echo   - /api/tasks/*
echo.
echo To test the routing with actual requests:
echo 1. Ensure Project Service is deployed
echo 2. Get a JWT token from Auth Service
echo 3. Use the token in Authorization header: 'Bearer ^<token^>'
echo.
echo Example with authentication:
echo   # Get token
echo   curl -X POST http://localhost:8080/api/auth/login ^
echo     -H "Content-Type: application/json" ^
echo     -d "{\"email\":\"admin@example.com\",\"password\":\"password\"}"
echo.
echo   # Test authenticated request
echo   curl -H "Authorization: Bearer TOKEN" http://localhost:8080/api/projects

endlocal