@echo off
setlocal
cd /d "%~dp0"
echo Starting Doctor Hosni Clinic...
docker compose up -d --build
if errorlevel 1 (
  echo.
  echo START FAILED.
  pause
  exit /b 1
)
echo.
docker compose ps
echo.
echo Open http://localhost:3000
pause
