@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\desktop.ps1" -Action Start
set "TRIVIA_EXIT=%ERRORLEVEL%"
echo.
pause
exit /b %TRIVIA_EXIT%
