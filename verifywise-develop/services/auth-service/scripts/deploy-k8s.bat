@echo off
REM Deploy Auth Service to Kubernetes (Windows)
REM This script deploys the Auth Service to a Kubernetes cluster

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=auth-service
if "%NAMESPACE%"=="" set NAMESPACE=verifywise-services
if "%ENVIRONMENT%"=="" set ENVIRONMENT=development

echo ========================================
echo Deploying Auth Service to Kubernetes
echo ========================================
echo.

REM Check if kubectl is installed
kubectl version --client >nul 2>&1
if errorlevel 1 (
    echo Error: kubectl is not installed
    exit /b 1
)

REM Check if kubectl can connect to cluster
kubectl cluster-info >nul 2>&1
if errorlevel 1 (
    echo Error: Cannot connect to Kubernetes cluster
    echo Please ensure your kubeconfig is properly configured
    exit /b 1
)

REM Navigate to service directory
cd /d "%~dp0.."
set K8S_DIR=%CD%\k8s

echo Service Directory: %CD%
echo Kubernetes Manifests: %K8S_DIR%
echo Namespace: %NAMESPACE%
echo Environment: %ENVIRONMENT%
echo.

REM Check if manifests exist
if not exist "%K8S_DIR%" (
    echo Error: Kubernetes manifests directory not found
    exit /b 1
)

REM Create namespace if it doesn't exist
echo Step 1: Creating namespace (if not exists)...
kubectl create namespace %NAMESPACE% --dry-run=client -o yaml | kubectl apply -f -
echo Namespace ready
echo.

REM Apply ConfigMap and Secrets
echo Step 2: Applying ConfigMap and Secrets...
kubectl apply -f "%K8S_DIR%\deployment.yaml" --namespace=%NAMESPACE%
echo ConfigMap and Secrets applied
echo.

REM Deploy the service
echo Step 3: Deploying Auth Service...
kubectl apply -f "%K8S_DIR%\deployment.yaml" --namespace=%NAMESPACE%
echo Deployment applied
echo.

REM Wait for deployment to be ready
echo Step 4: Waiting for deployment to be ready...
kubectl rollout status deployment/%SERVICE_NAME% --namespace=%NAMESPACE% --timeout=300s

if errorlevel 1 (
    echo Deployment failed or timed out
    echo.
    echo Checking pod status:
    kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
    echo.
    echo Recent events:
    kubectl get events -n %NAMESPACE% --sort-by=.lastTimestamp
    exit /b 1
)

echo Deployment is ready
echo.

REM Display deployment information
echo ========================================
echo Deployment Complete!
echo ========================================
echo.

echo Deployment Status:
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE%
echo.

echo Pods:
kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
echo.

echo Service:
kubectl get service %SERVICE_NAME% -n %NAMESPACE%
echo.

echo HPA:
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%
echo.

echo Useful commands:
echo   View logs:        kubectl logs -f deployment/%SERVICE_NAME% -n %NAMESPACE%
echo   Describe pods:    kubectl describe pods -l app=%SERVICE_NAME% -n %NAMESPACE%
echo   Scale deployment: kubectl scale deployment/%SERVICE_NAME% --replicas=3 -n %NAMESPACE%
echo   Delete service:   kubectl delete -f %K8S_DIR%\deployment.yaml -n %NAMESPACE%
echo.

echo Deployment successful!

endlocal
