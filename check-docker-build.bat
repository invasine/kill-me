@echo off
setlocal
cd /d "%~dp0"
echo === Docker build check ===
docker version
if errorlevel 1 exit /b 1
echo.
echo === Building app image with verbose output ===
docker compose build --no-cache --progress=plain app
if errorlevel 1 (
  echo.
  echo BUILD FAILED. Do not delete the PostgreSQL volume.
  exit /b 1
)
echo.
echo BUILD OK.
echo Next: docker compose up -d
