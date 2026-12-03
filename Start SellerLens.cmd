@echo off
setlocal
cd /d "%~dp0"
title SellerLens
echo Starting SellerLens. Keep this window open while using the app.
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" "scripts\start.py" %*
) else (
  python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>nul
  if errorlevel 1 (
    py -3 "scripts\start.py" %*
  ) else (
    python "scripts\start.py" %*
  )
)
if errorlevel 1 (
  echo.
  echo SellerLens could not start. The message above explains what happened.
  pause
  exit /b 1
)
