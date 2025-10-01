@echo off
title Stopping Snake Battle Royale
echo.
echo ========================================
echo   Stopping Snake Battle Royale
echo ========================================
echo.

echo Stopping game server...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000') do (
    echo Killing server process %%a
    taskkill /PID %%a /F >nul 2>&1
)

echo Stopping ngrok tunnels...
taskkill /IM ngrok.exe /F >nul 2>&1

echo Closing game windows...
taskkill /FI "WINDOWTITLE eq Game Server*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq ngrok Tunnel*" /F >nul 2>&1

echo.
echo ========================================
echo   All services stopped successfully!
echo ========================================
echo.
echo You can now run start-multiplayer.bat to restart everything.
echo.
pause

