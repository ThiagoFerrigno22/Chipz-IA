@echo off
cd /d "%~dp0"
echo A Chipz iniciara ao entrar na sua conta Windows. Docker e Tailscale sao separados.
choice /C SN /M "Ativar inicializacao automatica"
if errorlevel 2 exit /b 0
powershell -NoProfile -Command "$node=(Get-Command node.exe -ErrorAction Stop).Source; $startup=[Environment]::GetFolderPath('Startup'); $ws=New-Object -ComObject WScript.Shell; $lnk=$ws.CreateShortcut((Join-Path $startup 'Chipz IA.lnk')); $lnk.TargetPath=$node; $lnk.Arguments='server.mjs'; $lnk.WorkingDirectory=(Get-Location).Path; $lnk.WindowStyle=7; $lnk.Save(); Write-Output 'Ativado para este usuario Windows.'"
pause
