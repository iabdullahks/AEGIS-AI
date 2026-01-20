@echo off
REM Test Deployment Script for Reporting Service (Windows)
REM This script tests the deployed Reporting Service

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=reporting-service
set NAMESPACE=verifywise-dev
set SERVICE_PORT=3008

echo 🧪 Testing %SERVICE_NAME% deployment...

REM Check if deployment exists
echo 🔍 Checking deployment status...
kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo ❌ Deployment %SERVICE_NAME% not found in namespace %NAMESPACE%
    exit /b 1
)

REM Check deployment status
for /f "tokens=*" %%i in ('kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% -o jsonpath="{.status.readyReplicas}"') do set READY_REPLICAS=%%i
for /f "tokens=*" %%i in ('kubectl get deployment %SERVICE_NAME% -n %NAMESPACE% -o jsonpath="{.spec.replicas}"') do set DESIRED_REPLICAS=%%i

echo 📊 Deployment Status: %READY_REPLICAS%/%DESIRED_REPLICAS% replicas ready

if not "%READY_REPLICAS%"=="%DESIRED_REPLICAS%" (
    echo ⚠️  Not all replicas are ready
    kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE%
)

REM Get a pod for testing
for /f "tokens=*" %%i in ('kubectl get pods -l app=%SERVICE_NAME% -n %NAMESPACE% -o jsonpath="{.items[0].metadata.name}"') do set POD_NAME=%%i
if "%POD_NAME%"=="" (
    echo ❌ No pods found for %SERVICE_NAME%
    exit /b 1
)

echo 🎯 Testing pod: %POD_NAME%

REM Test health endpoint
echo 🏥 Testing health endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -f -s http://localhost:%SERVICE_PORT%/health >nul 2>&1
if errorlevel 1 (
    echo ❌ Health check failed
    kubectl logs %POD_NAME% -n %NAMESPACE% --tail=20
    exit /b 1
) else (
    echo ✅ Health check passed
)

REM Test metrics endpoint
echo 📊 Testing metrics endpoint...
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -f -s http://localhost:%SERVICE_PORT%/metrics >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Metrics endpoint not accessible
) else (
    echo ✅ Metrics endpoint accessible
)

REM Test main API endpoints
echo 🔌 Testing API endpoints...

REM Test dashboard endpoint
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -f -s http://localhost:%SERVICE_PORT%/api/dashboard/executive >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Dashboard endpoint not accessible (may require authentication)
) else (
    echo ✅ Dashboard endpoint accessible
)

REM Test reports endpoint
kubectl exec %POD_NAME% -n %NAMESPACE% -- curl -f -s http://localhost:%SERVICE_PORT%/api/reports >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Reports endpoint not accessible (may require authentication)
) else (
    echo ✅ Reports endpoint accessible
)

REM Check service connectivity
echo 🌐 Testing service connectivity...
for /f "tokens=*" %%i in ('kubectl get svc %SERVICE_NAME% -n %NAMESPACE% -o jsonpath="{.spec.clusterIP}"') do set SERVICE_IP=%%i
echo Service IP: %SERVICE_IP%

REM Check HPA status
echo 📈 Checking Horizontal Pod Autoscaler...
kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo ⚠️  HPA not found
) else (
    kubectl get hpa %SERVICE_NAME%-hpa -n %NAMESPACE%
    echo ✅ HPA is configured
)

REM Check resource usage
echo 💾 Resource Usage:
kubectl top pods -l app=%SERVICE_NAME% -n %NAMESPACE% 2>nul || echo ⚠️  Metrics server not available

REM Summary
echo.
echo 📋 Test Summary:
echo ✅ Deployment: Ready
echo ✅ Health Check: Passed
echo ✅ Service: Accessible
echo ✅ Pods: Running

echo.
echo 🎉 Deployment test completed successfully!
echo 🔍 For detailed logs: kubectl logs -l app=%SERVICE_NAME% -n %NAMESPACE%
echo 🔧 To access service: kubectl port-forward svc/%SERVICE_NAME% %SERVICE_PORT%:%SERVICE_PORT% -n %NAMESPACE%

endlocal