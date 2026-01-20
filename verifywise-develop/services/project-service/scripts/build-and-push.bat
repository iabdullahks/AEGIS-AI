@echo off
REM Build and Push Script for Project Service (Windows)
REM This script builds the Docker image and pushes it to the registry

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=project-service
set REGISTRY=verifywise
set VERSION=%1
if "%VERSION%"=="" set VERSION=latest
set IMAGE_NAME=%REGISTRY%/%SERVICE_NAME%:%VERSION%

echo Building and pushing %SERVICE_NAME% Docker image...
echo Image: %IMAGE_NAME%

REM Navigate to service directory
cd /d "%~dp0\.."

REM Build Docker image
echo Building Docker image...
docker build -t %IMAGE_NAME% .
if errorlevel 1 (
    echo Failed to build Docker image
    exit /b 1
)

REM Tag as latest if version is not latest
if not "%VERSION%"=="latest" (
    docker tag %IMAGE_NAME% %REGISTRY%/%SERVICE_NAME%:latest
    if errorlevel 1 (
        echo Failed to tag Docker image
        exit /b 1
    )
)

REM Push to registry
echo Pushing Docker image to registry...
docker push %IMAGE_NAME%
if errorlevel 1 (
    echo Failed to push Docker image
    exit /b 1
)

if not "%VERSION%"=="latest" (
    docker push %REGISTRY%/%SERVICE_NAME%:latest
    if errorlevel 1 (
        echo Failed to push latest Docker image
        exit /b 1
    )
)

echo Successfully built and pushed %IMAGE_NAME%
echo Image is ready for deployment to Kubernetes