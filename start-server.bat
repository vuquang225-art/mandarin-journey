@echo off
REM Chay Mandarin Journey tren may: http://localhost:8080
cd /d "%~dp0"
start "" http://localhost:8080
python -m http.server 8080 || py -m http.server 8080
pause
