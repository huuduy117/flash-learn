@echo off
REM ============================================
REM  Start Interview Demo Servers (Batch Version)
REM ============================================
REM Run from project root: D:\backup data\project X

cd /d "D:\backup data\project X"

echo ============================================
echo   Starting Interview Demo Servers
echo ============================================
echo.

REM Check if backend dependencies are installed
if not exist "backend\node_modules" (
    echo Installing backend dependencies...
    cd backend
    npm install
    cd ..
)

REM Check if frontend dependencies are installed
if not exist "frontend\node_modules" (
    echo Installing frontend dependencies...
    cd frontend
    npm install
    cd ..
)

echo Starting Backend (Express + TypeScript) on http://localhost:5000...
start "BACKEND SERVER (Port 5000)" cmd /k "cd /d D:\backup data\project X\backend && npm run dev"

REM Small delay to let backend start
timeout /t 3 /nobreak >nul

echo Starting Frontend (Next.js) on http://localhost:3001...
start "FRONTEND SERVER (Port 3001)" cmd /k "cd /d D:\backup data\project X\frontend && npm run dev"

echo.
echo ============================================
echo   Servers Started!
echo ============================================
echo.
echo Backend:  http://localhost:5000
echo Frontend: http://localhost:3001
echo.
echo Two command windows have opened:
echo   1. Backend server (Express + TypeScript)
echo   2. Frontend server (Next.js on port 3001)
echo.
echo Press Ctrl+C in each window to stop the servers.
echo.
echo Good luck with your interview tomorrow! ^_^
echo.
pause