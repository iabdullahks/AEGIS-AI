@echo off
echo Stopping VerifyWise services...
docker-compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.prod down
echo.
echo Services stopped.
pause
