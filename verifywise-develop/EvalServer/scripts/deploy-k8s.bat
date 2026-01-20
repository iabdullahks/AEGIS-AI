@echo off
REM Deploy Evaluation Service to Kubernetes
REM This script deploys the Evaluation Service to a Kubernetes cluster

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=evaluation-service
set NAMESPACE=verifywise-services
set MANIFEST_DIR=%~dp0..\k8s

echo ==========================================
echo Deploying Evaluation Service to Kubernetes
echo ==========================================
echo Service: %SERVICE_NAME%
echo Namespace: %NAMESPACE%
echo ==========================================

REM Check if kubectl is available
where kubectl >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ kubectl not found. Please install kubectl first.
    exit /b 1
)

REM Check if cluster is accessible
kubectl cluster-info >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ✗ Cannot connect to Kubernetes cluster
    echo   Please ensure your cluster is running and kubectl is configured
    exit /b 1
)

echo ✓ Connected to Kubernetes cluster

REM Create namespace if it doesn't exist
echo Creating namespace if needed...
kubectl create namespace %NAMESPACE% --dry-run=client -o yaml | kubectl apply -f -

REM Apply Kubernetes manifests
echo Applying Kubernetes manifests...
kubectl apply -f %MANIFEST_DIR%\deployment.yaml

if %ERRORLEVEL% neq 0 (
    echo ✗ Failed to apply manifests
    exit /b 1
)

echo ✓ Manifests applied successfully

REM Wait for deployment to be ready
echo Waiting for deployment to be ready...
kubectl rollout status deployment/%SERVICE_NAME% -n %NAMESPACE% --timeout=5m

if %ERRORLEVEL% neq 0 (
    echo ✗ Deployment failed to become ready
    exit /b 1
)

echo ✓ Deployment is ready

REM Get deployment status
echo.
echo ==========================================
echo Deployment Status
echo ==========================================
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE%
echo.
kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
echo.
kubectl get svc %SERVICE_NAME% -n %NAMESPACE%
echo.
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%

echo.
echo ==========================================
echo Deployment Complete!
echo ==========================================
echo Service: %SERVICE_NAME%
echo Namespace: %NAMESPACE%
echo.
echo Useful commands:
echo   View logs: kubectl logs -f deployment/%SERVICE_NAME% -n %NAMESPACE%
echo   View pods: kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
echo   Describe service: kubectl describe svc %SERVICE_NAME% -n %NAMESPACE%
echo   Port forward: kubectl port-forward svc/%SERVICE_NAME% 8000:8000 -n %NAMESPACE%
echo ==========================================

endlocal
