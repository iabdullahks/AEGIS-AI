@echo off
REM Build and Push Notification Service Docker Image
REM This script builds the Docker image and pushes it to a container registry

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=notification-service
set IMAGE_NAME=%SERVICE_NAME%
set VERSION=%1
if "%VERSION%"=="" set VERSION=latest
if "%DOCKER_REGISTRY%"=="" (
    set REGISTRY=localhost:5000
) else (
    set REGISTRY=%DOCKER_REGISTRY%
)
set FULL_IMAGE_NAME=%REGISTRY%/%IMAGE_NAME%:%VERSION%

echo Building and pushing %SERVICE_NAME%...
echo Image: %FULL_IMAGE_NAME%

REM Navigate to service directory
cd /d "%~dp0\.."

REM Build the Docker image
echo Building Docker image...
docker build -t "%IMAGE_NAME%:%VERSION%" -t "%IMAGE_NAME%:latest" .

if errorlevel 1 (
    echo Docker build failed!
    exit /b 1
)

echo Docker image built successfully!

REM Tag for registry
echo Tagging image for registry...
docker tag "%IMAGE_NAME%:%VERSION%" "%FULL_IMAGE_NAME%"
docker tag "%IMAGE_NAME%:latest" "%REGISTRY%/%IMAGE_NAME%:latest"

REM Push to registry
echo Pushing image to registry...
docker push "%FULL_IMAGE_NAME%"
docker push "%REGISTRY%/%IMAGE_NAME%:latest"

if errorlevel 1 (
    echo Docker push failed!
    echo Note: If using a local registry, make sure it's running:
    echo   docker run -d -p 5000:5000 --name registry registry:2
    exit /b 1
)

echo Docker image pushed successfully!
echo.
echo Image details:
echo   Name: %FULL_IMAGE_NAME%
echo.
echo Build and push complete!

endlocal
