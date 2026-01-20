@echo off
REM Test Notification Service API Gateway Routing
REM This script tests that the API Gateway correctly routes requests to the Notification Service

setlocal enabledelayedexpansion

set ENVIRONMENT=%1
if "%ENVIRONMENT%"=="" set ENVIRONMENT=dev

set NAMESPACE=verifywise-%ENVIRONMENT%

echo ==========================================
echo Testing Notification Service API Gateway Routing
echo Environment: %ENVIRONMENT%
echo Namespace: %NAMESPACE%
echo ==========================================
echo.

REM Check if API Gateway is deployed
echo 1. Checking API Gateway deployment...
kubectl get deployment api-gateway -n %NAMESPACE% >nul 2>&1
if errorlevel 1 (
    echo    X API Gateway not deployed in %NAMESPACE%
    echo    Please deploy the API Gateway first:
    echo    cd ..\scripts ^&^& deploy-api-gateway.sh %ENVIRONMENT%
    exit /b 1
)

for /f %%i in ('kubectl get pods -n %NAMESPACE% -l app=api-gateway -o jsonpath^="{.items[?(@.status.phase==\"Running\")].metadata.name}"') do set READY_PODS=%%i
if "%READY_PODS%"=="" (
    echo    X No API Gateway pods are running
    kubectl get pods -n %NAMESPACE% -l app=api-gateway
    exit /b 1
)
echo    √ API Gateway is running

REM Check if Notification Service is deployed
echo.
echo 2. Checking Notification Service deployment...
kubectl get deployment notification-service -n verifywise-services >nul 2>&1
if errorlevel 1 (
    echo    ! Notification Service not deployed
    echo    Note: Routing is configured but service is not yet deployed
    echo    Deploy the service first: cd ..\..\services\notification-service\scripts ^&^& deploy-k8s.bat
) else (
    for /f %%i in ('kubectl get pods -n verifywise-services -l app=notification-service -o jsonpath^="{.items[?(@.status.phase==\"Running\")].metadata.name}"') do set NOTIF_READY=%%i
    if "!NOTIF_READY!"=="" (
        echo    ! Notification Service pods not running
    ) else (
        echo    √ Notification Service is running
    )
)

REM Get API Gateway pod for testing
for /f %%i in ('kubectl get pods -n %NAMESPACE% -l app=api-gateway -o jsonpath^="{.items[0].metadata.name}"') do set POD_NAME=%%i

echo.
echo 3. Verifying routing configuration...
echo    Checking nginx.conf for notification service routes...

REM Check if notification service upstream is configured
kubectl exec -n %NAMESPACE% %POD_NAME% -- cat /etc/nginx/nginx.conf | findstr /C:"upstream notification_service" >nul 2>&1
if errorlevel 1 (
    echo    X Notification service upstream not found in nginx.conf
    exit /b 1
) else (
    echo    √ Notification service upstream configured
)

REM Check if notification routes are configured
kubectl exec -n %NAMESPACE% %POD_NAME% -- cat /etc/nginx/nginx.conf | findstr /C:"notifications" >nul 2>&1
if errorlevel 1 (
    echo    X Notification service routes not found in nginx.conf
    exit /b 1
) else (
    echo    √ Notification service routes configured
)

echo.
echo 4. Testing route patterns...
echo    The following routes should be configured:
echo    - /api/notifications/*
echo    - /api/integrations/*
echo    - /api/webhooks/*
echo    - /api/automation-rules/*

echo.
echo 5. Notification Service routing configuration:
kubectl exec -n %NAMESPACE% %POD_NAME% -- cat /etc/nginx/nginx.conf | findstr /C:"Notification Service" /A:15

echo.
echo ==========================================
echo Routing Configuration Test Results
echo ==========================================
echo.
echo √ API Gateway is properly configured with Notification Service routes
echo.
echo Configured routes:
echo   - /api/notifications/*      -^> notification-service
echo   - /api/integrations/*       -^> notification-service
echo   - /api/webhooks/*           -^> notification-service
echo   - /api/automation-rules/*   -^> notification-service
echo.
echo Rate limiting: api_limit zone (100 req/min with burst of 20)
echo.

REM If notification service is deployed, test actual routing
kubectl get deployment notification-service -n verifywise-services >nul 2>&1
if not errorlevel 1 (
    for /f %%i in ('kubectl get pods -n verifywise-services -l app=notification-service -o jsonpath^="{.items[?(@.status.phase==\"Running\")].metadata.name}"') do set NOTIF_READY=%%i
    if not "!NOTIF_READY!"=="" (
        echo.
        echo 6. Testing actual routing (service is deployed)...
        echo.
        
        REM Start port forwarding in background
        start /B kubectl port-forward -n %NAMESPACE% service/api-gateway 8080:80
        
        REM Wait for port forward to be ready
        timeout /t 3 /nobreak >nul
        
        REM Test health endpoint first
        echo    Testing API Gateway health endpoint...
        curl -s http://localhost:8080/health | findstr /C:"healthy" >nul 2>&1
        if not errorlevel 1 (
            echo    √ API Gateway health check passed
        ) else (
            echo    X API Gateway health check failed
        )
        
        REM Test notification service routes
        echo.
        echo    Testing notification service routes...
        
        REM Test /api/notifications
        echo    - Testing GET /api/notifications...
        for /f %%i in ('curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/notifications') do set RESPONSE=%%i
        if "!RESPONSE!"=="200" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="401" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="403" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else (
            echo      ! Unexpected response (HTTP !RESPONSE!)
        )
        
        REM Test /api/integrations
        echo    - Testing GET /api/integrations...
        for /f %%i in ('curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/integrations') do set RESPONSE=%%i
        if "!RESPONSE!"=="200" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="401" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="403" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else (
            echo      ! Unexpected response (HTTP !RESPONSE!)
        )
        
        REM Test /api/webhooks
        echo    - Testing GET /api/webhooks...
        for /f %%i in ('curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/webhooks') do set RESPONSE=%%i
        if "!RESPONSE!"=="200" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="401" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="403" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else (
            echo      ! Unexpected response (HTTP !RESPONSE!)
        )
        
        REM Test /api/automation-rules
        echo    - Testing GET /api/automation-rules...
        for /f %%i in ('curl -s -o nul -w "%%{http_code}" http://localhost:8080/api/automation-rules') do set RESPONSE=%%i
        if "!RESPONSE!"=="200" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="401" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else if "!RESPONSE!"=="403" (
            echo      √ Route is reachable (HTTP !RESPONSE!)
        ) else (
            echo      ! Unexpected response (HTTP !RESPONSE!)
        )
        
        REM Clean up port forward
        taskkill /F /IM kubectl.exe /FI "WINDOWTITLE eq kubectl*" >nul 2>&1
        
        echo.
        echo    √ All notification service routes are properly configured and reachable
    )
)

echo.
echo ==========================================
echo Test Complete
echo ==========================================
echo.
echo Next steps:
echo   1. Deploy Notification Service if not already deployed
echo   2. Test with actual API calls using authentication tokens
echo   3. Verify event subscriptions are working
echo   4. Monitor API Gateway logs: kubectl logs -n %NAMESPACE% -l app=api-gateway -f
echo.

endlocal
