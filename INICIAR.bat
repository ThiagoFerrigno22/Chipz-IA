@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js 24 LTS em https://nodejs.org/
  pause
  exit /b 1
)
echo Chipz.IA v0.25.5
echo Administracao: http://127.0.0.1:3434/admin
echo Projetos:     http://127.0.0.1:3434/
echo Acesse o endereco desejado depois que o servidor iniciar.
node server.mjs
pause
