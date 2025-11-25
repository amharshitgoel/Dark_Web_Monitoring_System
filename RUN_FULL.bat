@echo off
title Dark Web Monitoring System - Full Stack
echo ==========================================
echo  Dark Web Monitoring System - Full Stack
echo ==========================================
echo.

echo [1/4] Checking for port conflicts...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000') do taskkill /PID %%a /F >nul 2>&1
echo Port 8000 cleared

echo [2/4] Installing backend dependencies...
cd backend
pip install -r requirements.txt >nul 2>&1

echo [3/4] Installing frontend dependencies...
cd ..\frontend
call npm install >nul 2>&1

echo [4/4] Checking Tor connection...
cd ..\backend
python -c "import socket; sock = socket.socket(); sock.settimeout(3); result = sock.connect_ex(('127.0.0.1', 9050)); sock.close(); print('[+] Tor detected on port 9050 - Real crawling enabled' if result == 0 else '[-] Tor not running - Using simulated data')"
echo.
echo Starting servers...
echo.
echo Backend: http://localhost:8000
echo Frontend: http://localhost:5173
echo Login: admin/admin123
echo.

echo Starting backend server...
start "Backend Server" cmd /k "cd /d %~dp0backend && python minimal_main.py"

timeout /t 3 /nobreak >nul

echo Starting frontend server...
start "Frontend Server" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ==========================================
echo  Both servers are starting...
echo  Backend:  http://localhost:8000
echo  Frontend: http://localhost:5173
echo ==========================================
echo.
echo Press any key to close this window...
pause >nul