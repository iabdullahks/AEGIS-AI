@echo off
REM Build and Push Auth Service Docker Image (Windows)
REM This script builds the Docker image and pushes it to a container registry

setlocal enabledelayedexpansion

REM Configuration
set SERVICE_NAME=auth-service
if "%VERSION%"=="" set VERSION=latest
if "%DOCKER_REGISTRY%"=="" set DOCKER_REGISTRY=localhost:5000
set IMAGE_NAME=%DOCKER_REGISTRY%/%SERVICE_NAME%:%VERSION%

echo ========================================
echo Building and Pushing Auth Service
echo ========================================
echo.

REM Check if Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo Error: Docker is not running
    exit /b 1
)

REM Navigate to service directory
cd /d "%~dp0.."

echo Service Directory: %CD%
echo Image Name: %IMAGE_NAME%
echo.

REM Build Docker image
echo Step 1: Building Docker image...
docker build -t "%SERVICE_NAME%:%VERSION%" -t "%IMAGE_NAME%" .

if errorlevel 1 (
    echo Failed to build Docker image
    exit /b 1
)

echo Docker image built successfully
echo.

REM Push to registry
echo Step 2: Pushing image to registry...
docker push "%IMAGE_NAME%"

if errorlevel 1 (
    echo Failed to push image
    exit /b 1
)

echo Image pushed successfully to %IMAGE_NAME%
echo.

echo ========================================
echo Build and Push Complete!
echo ========================================
echo.
echo Image: %IMAGE_NAME%
echo.
echo Next steps:
echo   1. Deploy to Kubernetes: scripts\deploy-k8s.bat
echo   2. Verify deployment: kubectl get pods -n verifywise-services
echo.

endlocal
