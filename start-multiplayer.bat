@echo off
title Snake Battle Royale - Multiplayer Server
echo.
echo ========================================
echo   Snake Battle Royale - Multiplayer
echo ========================================
echo.
echo Starting game server and ngrok tunnel...
echo.

REM Check if ngrok is installed
if not exist "ngrok.exe" (
    echo ERROR: ngrok.exe not found in current folder
    echo.
    echo Please install ngrok first:
    echo 1. Run: install-ngrok.ps1
    echo 2. OR download from https://ngrok.com/download
    echo 3. Extract ngrok.exe to this folder
    echo 4. Run this script again
    echo.
    pause
    exit /b 1
)

REM Check if server is already running
netstat -an | findstr :3000 >nul
if %ERRORLEVEL% EQU 0 (
    echo WARNING: Port 3000 is already in use
    echo Stopping existing server...
    call stop-multiplayer.bat
    timeout /t 2 >nul
)

echo Starting game server...
start "Game Server" cmd /k "npm start"

echo Waiting for server to start...
timeout /t 3 >nul

echo Starting ngrok tunnel...
echo.
echo IMPORTANT: Copy the HTTPS URL (https://xxx.ngrok.io) and share it with players!
echo.
start "ngrok Tunnel" cmd /k "ngrok.exe http 3000"

echo.
echo ========================================
echo   Server and ngrok are starting...
echo ========================================
echo.
echo 1. Wait for both windows to fully load
echo 2. Copy the HTTPS URL from the ngrok window
echo 3. Share that URL with other players
echo 4. Players can join at: https://xxx.ngrok.io
echo.
echo Press any key to open the game in your browser...
pause >nul

start http://localhost:3000

echo.
echo Game opened in browser! Enjoy playing!
echo.
echo To stop everything, run: stop-multiplayer.bat
echo.
pause
