@echo off
title HospitalOS Desktop Application
cd /d "%~dp0"

:: 1. Start local persistent application engine
start "" /min cmd /c "npx vite preview --host --port 3000"
timeout /t 1 /nobreak >nul

:: 2. Launch Dedicated Standalone Desktop Window (100% immune to Windows Smart App Control)
if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
    start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app=http://localhost:3000 --window-size=1400,900
    exit /b 0
)

if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --app=http://localhost:3000 --window-size=1400,900
    exit /b 0
)

start "" http://localhost:3000
exit /b 0
