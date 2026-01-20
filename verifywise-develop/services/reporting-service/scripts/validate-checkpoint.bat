@echo off
echo Starting Reporting Service Checkpoint Validation...
echo.

REM Set default service URL if not provided
if "%REPORTING_SERVICE_URL%"=="" set REPORTING_SERVICE_URL=http://localhost:3008

echo Testing Reporting Service at: %REPORTING_SERVICE_URL%
echo.

REM Run the validation script
cd /d "%~dp0\.."
npx ts-node scripts/validate-checkpoint.ts

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ✅ Reporting Service validation completed successfully!
) else (
    echo.
    echo ❌ Reporting Service validation failed!
    exit /b 1
)

pause