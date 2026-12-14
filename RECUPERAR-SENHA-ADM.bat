@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js nao encontrado. Use o mesmo computador que executa a Chipz.
  pause
  exit /b 1
)
if not exist "maintenance.mjs" (
  echo Extraia os tres arquivos deste pacote na pasta que contem INICIAR.bat.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0recuperar-admin.ps1"
set "resultado=%ERRORLEVEL%"
pause
exit /b %resultado%
