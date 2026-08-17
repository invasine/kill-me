@echo off
setlocal
cd /d "%~dp0"
if not exist backups mkdir backups
for /f "tokens=1-3 delims=/ " %%a in ("%date%") do set d=%%c-%%a-%%b
for /f "tokens=1-2 delims=: " %%a in ("%time%") do set t=%%a%%b
set FILE=backups\clinic_%d%_%t%.sql
echo Creating PostgreSQL backup...
docker compose exec -T db pg_dump -U clinic -d clinic > "%FILE%"
if errorlevel 1 (
  echo BACKUP FAILED
  pause
  exit /b 1
)
echo BACKUP COMPLETE: %FILE%
pause
