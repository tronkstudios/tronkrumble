@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instala Node.js 22 LTS primero.& pause & exit /b 1)
if not exist node_modules call npm install
if errorlevel 1 (pause & exit /b 1)
call npm run dev -- --open
pause
