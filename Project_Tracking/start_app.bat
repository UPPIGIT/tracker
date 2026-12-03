@echo off
setlocal
title Tech Lead Command Center

:: Ensure dependencies are installed
if not exist "%~dp0backend\node_modules" (
    echo [INFO] Backend dependencies not found. Running setup_windows.bat first...
    call "%~dp0setup_windows.bat"
)
if not exist "%~dp0frontend\node_modules" (
    echo [INFO] Frontend dependencies not found. Running setup_windows.bat first...
    call "%~dp0setup_windows.bat"
)

:: Ensure backend/.env exists
if not exist "%~dp0backend\.env" (
    (
        echo PORT=5000
        echo MONGO_URI=mongodb://127.0.0.1:27017/tech_lead_hub
    ) > "%~dp0backend\.env"
)

:: Ensure local MongoDB Windows service is running (if installed)
sc query MongoDB >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    net start MongoDB >nul 2>nul
)

echo Starting Backend API (Port 5000) and Frontend UI (Port 5173)...
start "Tech Lead Hub Backend" /D "%~dp0backend" cmd /k npm.cmd start
start "Tech Lead Hub Frontend" /D "%~dp0frontend" cmd /k npm.cmd run dev

:: Wait briefly and open the web app in the default browser
timeout /t 3 /nobreak >nul
start "" http://localhost:5173

echo Both servers are running!
echo   Frontend UI : http://localhost:5173
echo   Backend API : http://localhost:5000/api/health
