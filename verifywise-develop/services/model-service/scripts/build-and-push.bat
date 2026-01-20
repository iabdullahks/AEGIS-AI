@echo off
REM Build and push Docker image for Model Service
REM Usage: scripts\build-and-push.bat [tag]

setlocal

REM Configuration
set SERVICE_NAME=model-service
if "%DOCKER_REGISTRY%"=="" (
    set REGISTRY=verifywise
) else (
    set REGISTRY=%DOCKER_REGISTRY%
)

if "%1"=="" (
    set TAG=latest
) else (
    set TAG=%1
)

set IMAGE_NAME=%REGISTRY%/%SERVICE_NAME%:%TAG%

echo ==========================================
echo Building and Pushing Model Service
echo ==========================================
echo Service: %SERVICE_NAME%
echo Registry: %REGISTRY%
echo Tag: %TAG%
echo Full Image: %IMAGE_NAME%
echo ==========================================

REM Build Docker image
echo Building Docker image...
docker build -t %IMAGE_NAME% -f Dockerfile .
if errorlevel 1 (
    echo Error: Docker build failed
    exit /b 1
)

REM Tag as latest if not already
if not "%TAG%"=="latest" (
    docker tag %IMAGE_NAME% %REGISTRY%/%SERVICE_NAME%:latest
)

REM Push to registry
echo Pushing image to registry...
docker push %IMAGE_NAME%
if errorlevel 1 (
    echo Error: Docker push failed
    exit /b 1
)

if not "%TAG%"=="latest" (
    docker push %REGISTRY%/%SERVICE_NAME%:latest
)

echo ==========================================
echo Build and push completed successfully!
echo Image: %IMAGE_NAME%
echo ==========================================

endlocal
