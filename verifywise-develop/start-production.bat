@echo off
echo Starting VerifyWise in Production Mode...
echo.

REM Check if Docker is running
docker info >nul 2>&1
if errorlevel 1 (
    echo ERROR: Docker is not running!
    echo Please start Docker Desktop and try again.
    pause
    exit /b 1
)

echo Docker is running. Starting services...
echo.

REM Start the services
docker-compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.prod up -d

echo.
echo Checking service status...
docker-compose -f docker-compose.yml -f docker-compose.prod.yml ps

echo.
echo ========================================
echo VerifyWise is starting up!
echo ========================================
echo Frontend: http://localhost:8080
echo Backend:  http://localhost:3000
echo.
echo To view logs: docker-compose -f docker-compose.yml -f docker-compose.prod.yml logs -f
echo To stop: docker-compose -f docker-compose.yml -f docker-compose.prod.yml down
echo.
pause
