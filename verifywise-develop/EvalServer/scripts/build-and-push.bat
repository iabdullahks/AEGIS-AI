@echo off
REM Build and Push Evaluation Service Docker Image
REM This script builds the Docker image and pushes it to a container registry

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=evaluation-service
set IMAGE_NAME=%SERVICE_NAME%
set VERSION=%1
if "%VERSION%"=="" set VERSION=latest
if "%DOCKER_REGISTRY%"=="" (
    set REGISTRY=localhost:5000
) else (
    set REGISTRY=%DOCKER_REGISTRY%
)
set FULL_IMAGE_NAME=%REGISTRY%/%IMAGE_NAME%:%VERSION%

echo ==========================================
echo Building Evaluation Service Docker Image
echo ==========================================
echo Service: %SERVICE_NAME%
echo Image: %FULL_IMAGE_NAME%
echo Version: %VERSION%
echo ==========================================

REM Navigate to project root
cd /d "%~dp0..\.."

REM Build the Docker image
echo Building Docker image...
docker build ^
  -f EvalServer/Dockerfile ^
  -t %IMAGE_NAME%:%VERSION% ^
  -t %IMAGE_NAME%:latest ^
  -t %FULL_IMAGE_NAME% ^
  .

if %ERRORLEVEL% neq 0 (
    echo ✗ Docker build failed
    exit /b 1
)

echo ✓ Docker image built successfully

REM Push to registry if not localhost
if not "%REGISTRY%"=="localhost:5000" (
    echo Pushing image to registry...
    docker push %FULL_IMAGE_NAME%
    
    if %ERRORLEVEL% neq 0 (
        echo ✗ Docker push failed
        exit /b 1
    )
    
    if not "%VERSION%"=="latest" (
        docker tag %IMAGE_NAME%:%VERSION% %REGISTRY%/%IMAGE_NAME%:latest
        docker push %REGISTRY%/%IMAGE_NAME%:latest
    )
    
    echo ✓ Image pushed to registry successfully
) else (
    echo ⚠ Skipping push to localhost registry
    echo   To push to a remote registry, set DOCKER_REGISTRY environment variable
)

echo.
echo ==========================================
echo Build Complete!
echo ==========================================
echo Image: %FULL_IMAGE_NAME%
echo.
echo Next steps:
echo   1. Deploy to Kubernetes: scripts\deploy-k8s.bat
echo   2. Test deployment: scripts\test-deployment.bat
echo ==========================================

endlocal
