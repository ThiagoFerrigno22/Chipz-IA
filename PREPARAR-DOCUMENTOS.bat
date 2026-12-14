@echo off
setlocal
cd /d "%~dp0"
where docker >nul 2>&1
if errorlevel 1 (
  if exist "%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe" set "PATH=%PATH%;%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin"
)
echo Preparando motor de documentos - download unico de bibliotecas gratuitas.
echo Abra o Docker Desktop antes de continuar.
docker --context desktop-linux build -t chipz-docs:1 "%~dp0docs-engine"
if errorlevel 1 (
  echo Falha na preparacao. Confira o Docker e a conexao.
) else (
  echo Motor de documentos pronto. Volte a Chipz e clique Verificar novamente.
)
pause
