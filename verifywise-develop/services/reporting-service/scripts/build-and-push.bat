@echo off
REM Build and Push Script for Reporting Service (Windows)
REM This script builds the Docker image and pushes it to the registry

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=reporting-service
set REGISTRY=verifywise
set VERSION=%1
if "%VERSION%"=="" set VERSION=latest
set IMAGE_NAME=%REGISTRY%/%SERVICE_NAME%:%VERSION%

echo 🏗️  Building and pushing %SERVICE_NAME%...
echo 📦 Image: %IMAGE_NAME%

REM Navigate to service directory
cd /d "%~dp0\.."

REM Build the Docker image
echo 🔨 Building Docker image...
docker build -t %IMAGE_NAME% .
if errorlevel 1 (
    echo ❌ Docker build failed
    exit /b 1
)

REM Tag as latest if version is not latest
if not "%VERSION%"=="latest" (
    docker tag %IMAGE_NAME% %REGISTRY%/%SERVICE_NAME%:latest
)

REM Push to registry
echo 📤 Pushing to registry...
docker push %IMAGE_NAME%
if errorlevel 1 (
    echo ❌ Docker push failed
    exit /b 1
)

if not "%VERSION%"=="latest" (
    docker push %REGISTRY%/%SERVICE_NAME%:latest
)

echo ✅ Successfully built and pushed %IMAGE_NAME%

REM Display image info
echo 📋 Image Information:
docker images %REGISTRY%/%SERVICE_NAME%

echo 🎉 Build and push completed successfully!

endlocal