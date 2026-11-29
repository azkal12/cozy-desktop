@echo off
rem Double-click to open Cozy Desktop.
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Installing dependencies for the first time...
  call npm install
)
if not exist "dist\index.html" (
  echo Building the app for the first time...
  call npm run build
)
start "" "node_modules\electron\dist\electron.exe" .
