@echo off
title HospitalOS - Platform Super Admin Portal
cd /d "%~dp0"
echo ===================================================================
echo   HospitalOS Platform Super Admin Portal (Cloud Control Plane)
echo   Standalone Web Interface for Multi-Hospital Onboarding & Oversight
echo ===================================================================
echo.
echo Master Admin Credentials:
echo   Email:    superadmin@hospitalos.cloud
echo   Password: superadmin123
echo.

netstat -ano | findstr ":3000 " >nul 2>&1
if %ERRORLEVEL% equ 0 (
  echo [Info] HospitalOS server is running on port 3000.
  echo Opening Admin Portal at http://localhost:3000/admin.html ...
  start "" "http://localhost:3000/admin.html"
  exit /b 0
)

netstat -ano | findstr ":3001 " >nul 2>&1
if %ERRORLEVEL% equ 0 (
  echo [Info] Admin Portal server is already running on port 3001.
  echo Opening Admin Portal at http://localhost:3001/admin.html ...
  start "" "http://localhost:3001/admin.html"
  exit /b 0
)

echo Starting Admin Portal server on port 3001...
start "" http://localhost:3001/admin.html
call npm run portal
