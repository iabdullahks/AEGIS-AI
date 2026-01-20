@echo off
REM Deploy Model Service to Kubernetes
REM Usage: scripts\deploy-k8s.bat [environment]

setlocal

if "%1"=="" (
    set ENVIRONMENT=development
) else (
    set ENVIRONMENT=%1
)

set NAMESPACE=verifywise

echo ==========================================
echo Deploying Model Service to Kubernetes
echo ==========================================
echo Environment: %ENVIRONMENT%
echo Namespace: %NAMESPACE%
echo ==========================================

REM Create namespace if it doesn't exist
echo Creating namespace...
kubectl create namespace %NAMESPACE% --dry-run=client -o yaml | kubectl apply -f -

REM Apply Kubernetes manifests
echo Applying Kubernetes manifests...
kubectl apply -f k8s/deployment.yaml -n %NAMESPACE%
if errorlevel 1 (
    echo Error: Failed to apply Kubernetes manifests
    exit /b 1
)

REM Wait for deployment to be ready
echo Waiting for deployment to be ready...
kubectl rollout status deployment/model-service -n %NAMESPACE% --timeout=5m
if errorlevel 1 (
    echo Error: Deployment rollout failed
    exit /b 1
)

REM Get deployment status
echo ==========================================
echo Deployment Status:
kubectl get deployment model-service -n %NAMESPACE%
echo.
echo Pods:
kubectl get pods -l app=model-service -n %NAMESPACE%
echo.
echo Service:
kubectl get service model-service -n %NAMESPACE%
echo ==========================================

echo Model Service deployed successfully!

endlocal
