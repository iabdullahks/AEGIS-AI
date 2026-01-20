@echo off
REM Kubernetes Deployment Script for Reporting Service (Windows)
REM This script deploys the Reporting Service to Kubernetes

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=reporting-service
set NAMESPACE=verifywise-dev
set CONTEXT=%1

echo 🚀 Deploying %SERVICE_NAME% to Kubernetes...

REM Navigate to service directory
cd /d "%~dp0\.."

REM Set kubectl context if provided
if not "%CONTEXT%"=="" (
    echo 🔧 Setting kubectl context to: %CONTEXT%
    kubectl config use-context %CONTEXT%
)

REM Create namespace if it doesn't exist
echo 📁 Ensuring namespace exists...
kubectl create namespace %NAMESPACE% --dry-run=client -o yaml | kubectl apply -f -

REM Apply Kubernetes manifests
echo 📋 Applying Kubernetes manifests...
kubectl apply -f k8s/deployment.yaml -n %NAMESPACE%
if errorlevel 1 (
    echo ❌ Failed to apply Kubernetes manifests
    exit /b 1
)

REM Wait for deployment to be ready
echo ⏳ Waiting for deployment to be ready...
kubectl rollout status deployment/%SERVICE_NAME% -n %NAMESPACE% --timeout=300s
if errorlevel 1 (
    echo ❌ Deployment rollout failed
    exit /b 1
)

REM Get deployment status
echo 📊 Deployment Status:
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE%
kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE%
kubectl get svc %SERVICE_NAME% -n %NAMESPACE%

REM Get HPA status
echo 📈 Horizontal Pod Autoscaler Status:
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%

REM Show service endpoints
echo 🌐 Service Endpoints:
kubectl get endpoints %SERVICE_NAME% -n %NAMESPACE%

REM Test health endpoint
echo 🏥 Testing health endpoint...
for /f "tokens=*" %%i in ('kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE% -o jsonpath="{.items[0].metadata.name}"') do set POD_NAME=%%i
if not "%POD_NAME%"=="" (
    echo Testing health check on pod: %POD_NAME%
    kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -f http://localhost:3008/health
)

echo ✅ Deployment completed successfully!
echo 🔍 To check logs, run: kubectl logs -l app=%SERVICE_NAME% -n %NAMESPACE%
echo 🔧 To port-forward, run: kubectl port-forward svc/%SERVICE_NAME% 3008:3008 -n %NAMESPACE%

endlocal