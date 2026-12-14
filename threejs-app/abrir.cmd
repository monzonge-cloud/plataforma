@echo off
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist node_modules call npm install
echo Para cerrar el servidor, cerra esta ventana.
call npx vite --open
pause
