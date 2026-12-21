@echo off
setlocal
cd /d "%~dp0"
set "STUDIO_DESKTOP_URL=http://127.0.0.1:5210/"
set "ELECTRON_RUN_AS_NODE="
if not exist ".logs" mkdir ".logs"
"%~dp0node_modules\electron\dist\electron.exe" "%~dp0desktop\main.mjs" 1>"%~dp0.logs\desktop-validation-out.log" 2>"%~dp0.logs\desktop-validation-error.log"
if errorlevel 1 (
  echo Material workbench could not start. See .logs\desktop-validation-error.log
  pause
)
endlocal
