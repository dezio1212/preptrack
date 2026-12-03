@echo off
cd /d "%~dp0"
echo Menjalankan PrepTrack...
docker compose up -d
if errorlevel 1 (
  echo.
  echo Gagal menjalankan PrepTrack. Pastikan Docker Desktop sudah berjalan.
  pause
  exit /b 1
)
start "" http://127.0.0.1:3790
