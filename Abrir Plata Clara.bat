@echo off
cd /d "%~dp0"
set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if not exist "%NODE_EXE%" (
  echo No se encontro Node.js en "%NODE_EXE%".
  echo Instala Node.js o ajusta NODE_EXE en este archivo.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 2 /nobreak ^>nul ^& start http://127.0.0.1:4174/"
set "PORT=4174"
"%NODE_EXE%" server.mjs
pause

