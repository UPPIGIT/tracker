@echo off
setlocal
title Tech Lead Command Center - Automated Setup (Windows)

echo ============================================================================
echo   Tech Lead Command Center - Full Setup ^& Dependency Installer
echo ============================================================================
echo.

:: 1. Verify Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js LTS ^(v18+ or v20+^) from https://nodejs.org/
    echo or run in PowerShell: winget install OpenJS.NodeJS.LTS
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo [OK] Detected Node.js version: %NODE_VER%

:: 2. Check / Start Local MongoDB Service (Windows)
echo.
echo [STEP 1/4] Checking Local MongoDB Service...
sc query MongoDB >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] MongoDB Windows Service found. Ensuring it is running...
    net start MongoDB >nul 2>nul
    echo [OK] MongoDB service is active on mongodb://127.0.0.1:27017
) else (
    echo [WARNING] MongoDB Windows Service was not found on this machine.
    echo To install MongoDB Community Server automatically via winget, run:
    echo     winget install MongoDB.Server
    echo Or download from: https://www.mongodb.com/try/download/community
    echo ^(Or use Docker: docker compose up -d^)
)

:: 3. Ensure backend/.env exists
echo.
echo [STEP 2/4] Verifying backend/.env configuration...
if not exist "%~dp0backend\.env" (
    echo Creating default backend/.env...
    (
        echo PORT=5000
        echo MONGO_URI=mongodb://127.0.0.1:27017/tech_lead_hub
    ) > "%~dp0backend\.env"
    echo [OK] Created backend/.env
) else (
    echo [OK] backend/.env already exists.
)

:: 4. Install Backend Dependencies
echo.
echo [STEP 3/4] Installing Backend dependencies...
cd /d "%~dp0backend"
call npm.cmd install
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to install backend dependencies.
    pause
    exit /b 1
)
echo [OK] Backend dependencies installed.

:: 5. Install Frontend Dependencies
echo.
echo [STEP 4/4] Installing Frontend dependencies...
cd /d "%~dp0frontend"
call npm.cmd install
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to install frontend dependencies.
    pause
    exit /b 1
)
echo [OK] Frontend dependencies installed.

cd /d "%~dp0"
echo.
echo ============================================================================
echo   SETUP COMPLETE!
echo   - To start the application anytime, double-click: start_app.bat
echo   - To stop both servers cleanly, double-click    : stop_app.bat
echo   - Frontend URL : http://localhost:5173
echo   - Backend API  : http://localhost:5000/api/health
echo ============================================================================
pause
