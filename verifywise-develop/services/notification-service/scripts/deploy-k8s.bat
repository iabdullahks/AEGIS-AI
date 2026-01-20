@echo off
REM Deploy Notification Service to Kubernetes
REM This script deploys the notification service to a Kubernetes cluster

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=notification-service
set NAMESPACE=verifywise-services
set ENVIRONMENT=%1
if "%ENVIRONMENT%"=="" set ENVIRONMENT=development

echo Deploying %SERVICE_NAME% to Kubernetes...
echo Environment: %ENVIRONMENT%
echo Namespace: %NAMESPACE%

REM Navigate to service directory
cd /d "%~dp0\.."

REM Check if kubectl is available
where kubectl >nul 2>nul
if errorlevel 1 (
    echo kubectl is not installed or not in PATH
    exit /b 1
)

REM Check if cluster is accessible
echo Checking Kubernetes cluster connection...
kubectl cluster-info >nul 2>nul
if errorlevel 1 (
    echo Cannot connect to Kubernetes cluster
    echo Please ensure your kubeconfig is set up correctly
    exit /b 1
)

echo Connected to Kubernetes cluster

REM Create namespace if it doesn't exist
echo Ensuring namespace exists...
kubectl create namespace %NAMESPACE% --dry-run=client -o yaml | kubectl apply -f -

REM Apply Kubernetes manifests
echo Applying Kubernetes manifests...
kubectl apply -f k8s/deployment.yaml

if errorlevel 1 (
    echo Failed to apply Kubernetes manifests
    exit /b 1
)

echo Kubernetes manifests applied successfully

REM Wait for deployment to be ready
echo Waiting for deployment to be ready...
kubectl rollout status deployment/%SERVICE_NAME% -n %NAMESPACE% --timeout=5m

if errorlevel 1 (
    echo Deployment failed to become ready
    echo Checking pod status:
    kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
    echo Checking pod logs:
    kubectl logs -n %NAMESPACE% -l app=%SERVICE_NAME% --tail=50
    exit /b 1
)

echo Deployment is ready!

REM Display deployment information
echo.
echo Deployment Information:
echo -----------------------------------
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

echo Deployment complete!
echo.
echo Useful commands:
echo   View logs:    kubectl logs -n %NAMESPACE% -l app=%SERVICE_NAME% -f
echo   View pods:    kubectl get pods -n %NAMESPACE% -l app=%SERVICE_NAME%
echo   Describe:     kubectl describe deployment %SERVICE_NAME% -n %NAMESPACE%
echo   Scale:        kubectl scale deployment %SERVICE_NAME% -n %NAMESPACE% --replicas=3
echo   Delete:       kubectl delete -f k8s/deployment.yaml

endlocal
