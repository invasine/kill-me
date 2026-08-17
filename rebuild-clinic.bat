@echo off
setlocal
cd /d "%~dp0"
docker compose build --no-cache --progress=plain app
if errorlevel 1 (
  echo.
  echo BUILD FAILED. PostgreSQL volume was NOT removed.
  pause
  exit /b 1
)
docker compose up -d
docker compose ps
pause
