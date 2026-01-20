@echo off
REM Kubernetes Deployment Script for Project Service (Windows)
REM This script deploys the Project Service to Kubernetes

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=project-service
set NAMESPACE=verifywise
set DEPLOYMENT_FILE=k8s\deployment.yaml

echo Deploying %SERVICE_NAME% to Kubernetes...

REM Navigate to service directory
cd /d "%~dp0\.."

REM Check if kubectl is available
kubectl version --client >nul 2>&1
if errorlevel 1 (
    echo Error: kubectl is not installed or not in PATH
    exit /b 1
)

REM Check if deployment file exists
if not exist "%DEPLOYMENT_FILE%" (
    echo Error: Deployment file %DEPLOYMENT_FILE% not found
    exit /b 1
)

REM Create namespace if it doesn't exist
echo Creating namespace if it doesn't exist...
kubectl create namespace %NAMESPACE% --dry-run=client -o yaml | kubectl apply -f -
if errorlevel 1 (
    echo Failed to create namespace
    exit /b 1
)

REM Apply the deployment
echo Applying Kubernetes manifests...
kubectl apply -f %DEPLOYMENT_FILE%
if errorlevel 1 (
    echo Failed to apply Kubernetes manifests
    exit /b 1
)

REM Wait for deployment to be ready
echo Waiting for deployment to be ready...
kubectl wait --for=condition=available --timeout=300s deployment/%SERVICE_NAME% -n %NAMESPACE%
if errorlevel 1 (
    echo Deployment failed to become ready
    exit /b 1
)

REM Get deployment status
echo Deployment status:
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE%
kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE%
kubectl get service %SERVICE_NAME% -n %NAMESPACE%
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%

echo Successfully deployed %SERVICE_NAME% to Kubernetes
echo Service is available at: http://project-service.%NAMESPACE%.svc.cluster.local:3003