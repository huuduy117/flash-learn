@echo off
REM ============================================
REM  Stop Demo Servers (Batch Version)
REM ============================================
REM Kills processes on ports 5000 (backend) and 3001 (frontend)

echo ============================================
echo   Stopping Demo Servers
echo ============================================
echo.

REM Function to kill process on a port
:KillPort
set PORT=%1
set NAME=%2

echo Checking port %PORT% (%NAME%)...

REM Find and kill process using the port
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do (
    echo   Found process PID: %%a
    taskkill /PID %%a /F >nul 2>&1
    if not errorlevel 1 (
        echo   [OK] Stopped %NAME% (PID: %%a)
    ) else (
        echo   [FAIL] Could not stop %NAME% (PID: %%a)
    )
)

REM Check if nothing was found
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do (
    goto :PortCheckDone
)
echo   No process found on port %PORT%

:PortCheckDone
echo.

GOTO :EOF

REM Kill backend (port 5000)
call :KillPort 5000 "Backend (Express)"

REM Kill frontend (port 3001)
call :KillPort 3001 "Frontend (Next.js)"

echo ============================================
echo   Cleanup complete!
echo ============================================
echo.
pause