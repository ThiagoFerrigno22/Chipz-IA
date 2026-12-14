@echo off
cd /d "%~dp0"
echo Somente Tailscale Serve privado. Nao use Funnel ou encaminhamento de portas.
node maintenance.mjs remote
pause
