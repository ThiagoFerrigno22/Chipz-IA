@echo off
cd /d "%~dp0"
node maintenance.mjs restore
pause
