@echo off
REM Toggle Feature Flag Script for Windows
REM This script toggles the Auth Service feature flag between enabled and disabled states
REM Requirements: 10.4

setlocal enabledelayedexpansion

REM Configuration
set NAMESPACE=verifywise-dev
set CONFIGMAP_NAME=feature-flags
set FLAG_KEY=auth-service-enabled

REM Check if kubectl is available
where kubectl >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] kubectl is not installed or not in PATH
    exit /b 1
)

REM Parse command line argument
set COMMAND=%1
if "%COMMAND%"=="" set COMMAND=status

REM Execute command
if /i "%COMMAND%"=="status" goto :show_status
if /i "%COMMAND%"=="enable" goto :enable_auth_service
if /i "%COMMAND%"=="disable" goto :disable_auth_service
if /i "%COMMAND%"=="toggle" goto :toggle_flag
if /i "%COMMAND%"=="help" goto :usage
if /i "%COMMAND%"=="--help" goto :usage
if /i "%COMMAND%"=="-h" goto :usage

echo [ERROR] Unknown command: %COMMAND%
goto :usage

:show_status
echo [INFO] Current Feature Flag Status:
echo   Namespace: %NAMESPACE%
echo   ConfigMap: %CONFIGMAP_NAME%
echo   Flag Key: %FLAG_KEY%

for /f "delims=" %%i in ('kubectl get configmap %CONFIGMAP_NAME% -n %NAMESPACE% -o jsonpath^="{.data.%FLAG_KEY%}"') do set CURRENT_VALUE=%%i

if "%CURRENT_VALUE%"=="true" (
    echo   Current Value: %CURRENT_VALUE% ^(Auth Service ENABLED^)
) else (
    echo   Current Value: %CURRENT_VALUE% ^(Auth Service DISABLED - using monolith^)
)
goto :eof

:enable_auth_service
echo [INFO] Enabling Auth Service...

kubectl patch configmap %CONFIGMAP_NAME% -n %NAMESPACE% --type merge -p "{\"data\":{\"%FLAG_KEY%\":\"true\"}}"
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to update ConfigMap
    exit /b 1
)

REM Verify the change
timeout /t 2 /nobreak >nul
for /f "delims=" %%i in ('kubectl get configmap %CONFIGMAP_NAME% -n %NAMESPACE% -o jsonpath^="{.data.%FLAG_KEY%}"') do set NEW_VALUE=%%i

if "%NEW_VALUE%"=="true" (
    echo [SUCCESS] Feature flag is now set to: %NEW_VALUE%
) else (
    echo [ERROR] Feature flag verification failed
    exit /b 1
)

echo [INFO] Restarting API Gateway pods to apply changes...
kubectl rollout restart deployment/api-gateway-jwt -n %NAMESPACE% 2>nul
if %ERRORLEVEL% neq 0 (
    kubectl rollout restart deployment/api-gateway -n %NAMESPACE% 2>nul
)

echo [INFO] Waiting for API Gateway rollout to complete...
kubectl rollout status deployment/api-gateway-jwt -n %NAMESPACE% --timeout=60s 2>nul
if %ERRORLEVEL% neq 0 (
    kubectl rollout status deployment/api-gateway -n %NAMESPACE% --timeout=60s 2>nul
)

echo [SUCCESS] Auth Service is now ENABLED
echo [INFO] Requests to /api/auth/* and /api/users/* will be routed to Auth Service
goto :eof

:disable_auth_service
echo [INFO] Disabling Auth Service...

kubectl patch configmap %CONFIGMAP_NAME% -n %NAMESPACE% --type merge -p "{\"data\":{\"%FLAG_KEY%\":\"false\"}}"
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to update ConfigMap
    exit /b 1
)

REM Verify the change
timeout /t 2 /nobreak >nul
for /f "delims=" %%i in ('kubectl get configmap %CONFIGMAP_NAME% -n %NAMESPACE% -o jsonpath^="{.data.%FLAG_KEY%}"') do set NEW_VALUE=%%i

if "%NEW_VALUE%"=="false" (
    echo [SUCCESS] Feature flag is now set to: %NEW_VALUE%
) else (
    echo [ERROR] Feature flag verification failed
    exit /b 1
)

echo [INFO] Restarting API Gateway pods to apply changes...
kubectl rollout restart deployment/api-gateway-jwt -n %NAMESPACE% 2>nul
if %ERRORLEVEL% neq 0 (
    kubectl rollout restart deployment/api-gateway -n %NAMESPACE% --timeout=60s 2>nul
)

echo [INFO] Waiting for API Gateway rollout to complete...
kubectl rollout status deployment/api-gateway-jwt -n %NAMESPACE% --timeout=60s 2>nul
if %ERRORLEVEL% neq 0 (
    kubectl rollout status deployment/api-gateway -n %NAMESPACE% --timeout=60s 2>nul
)

echo [SUCCESS] Auth Service is now DISABLED
echo [INFO] Requests to /api/auth/* and /api/users/* will be routed to Monolith Backend
goto :eof

:toggle_flag
for /f "delims=" %%i in ('kubectl get configmap %CONFIGMAP_NAME% -n %NAMESPACE% -o jsonpath^="{.data.%FLAG_KEY%}"') do set CURRENT_VALUE=%%i

if "%CURRENT_VALUE%"=="true" (
    goto :disable_auth_service
) else (
    goto :enable_auth_service
)

:usage
echo Usage: %~nx0 [COMMAND]
echo.
echo Commands:
echo     status      Show current feature flag status
echo     enable      Enable Auth Service ^(route to microservice^)
echo     disable     Disable Auth Service ^(route to monolith^)
echo     toggle      Toggle between enabled and disabled
echo     help        Show this help message
echo.
echo Examples:
echo     %~nx0 status
echo     %~nx0 enable
echo     %~nx0 disable
echo     %~nx0 toggle
echo.
goto :eof
