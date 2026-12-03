@echo off
title Stop Tech Lead Command Center
echo Stopping Tech Lead Command Center Backend and Frontend servers...
taskkill /FI "WINDOWTITLE eq Tech Lead Hub Backend*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Tech Lead Hub Frontend*" /T /F >nul 2>nul
echo Servers stopped.
timeout /t 2 /nobreak >nul
