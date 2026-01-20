@echo off
REM Deploy API Gateway with JWT Validation
REM This script deploys the enhanced API Gateway with JWT validation and feature flags

setlocal enabledelayedexpansion

set NAMESPACE=verifywise-dev
set SCRIPT_DIR=%~dp0
set INFRA_DIR=%SCRIPT_DIR%..\infrastructure

echo ==========================================
echo Deploying API Gateway with JWT Validation
echo ==========================================

REM Check if namespace exists
kubectl get namespace %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo Error: Namespace %NAMESPACE% does not exist
    echo Please run setup-minikube.bat first
    exit /b 1
)

REM Apply ConfigMaps
echo.
echo Applying ConfigMaps...
kubectl apply -f "%INFRA_DIR%\api-gateway-with-jwt.yaml"

REM Apply Secrets
echo.
echo Applying Secrets...
echo WARNING: Using default secrets. Update these in production!
kubectl apply -f "%INFRA_DIR%\api-gateway-deployment-jwt.yaml"

REM Apply Deployment and Service
echo.
echo Deploying API Gateway...
kubectl apply -f "%INFRA_DIR%\api-gateway-deployment-jwt.yaml"

REM Wait for deployment to be ready
echo.
echo Waiting for API Gateway to be ready...
kubectl wait --for=condition=available --timeout=120s deployment/api-gateway-jwt -n %NAMESPACE%

REM Get service information
echo.
echo ==========================================
echo API Gateway Deployment Complete!
echo ==========================================
echo.
echo Service Information:
kubectl get svc api-gateway-jwt -n %NAMESPACE%

echo.
echo Pod Status:
kubectl get pods -n %NAMESPACE% -l app=api-gateway,version=jwt-enabled

echo.
echo ==========================================
echo Configuration:
echo ==========================================
echo Feature Flags:
kubectl get configmap feature-flags -n %NAMESPACE% -o yaml

echo.
echo ==========================================
echo Testing the API Gateway:
echo ==========================================
echo.
echo 1. Get the API Gateway URL:
echo    minikube service api-gateway-jwt -n %NAMESPACE% --url
echo.
echo 2. Test health endpoint:
echo    curl http://localhost:PORT/health
echo.
echo 3. Test Auth Service routing (login):
echo    curl -X POST http://localhost:PORT/api/auth/login ^
echo      -H "Content-Type: application/json" ^
echo      -d "{\"email\":\"test@example.com\",\"password\":\"password\"}"
echo.
echo 4. Test JWT validation (protected endpoint):
echo    curl http://localhost:PORT/api/users ^
echo      -H "Authorization: Bearer YOUR_JWT_TOKEN"
echo.
echo ==========================================
echo Feature Flag Management:
echo ==========================================
echo.
echo To toggle Auth Service routing:
echo   kubectl edit configmap feature-flags -n %NAMESPACE%
echo   Change 'auth-service-enabled' to 'true' or 'false'
echo.
echo To update JWT secret:
echo   kubectl edit secret auth-service-secrets -n %NAMESPACE%
echo.
echo ==========================================

endlocal
