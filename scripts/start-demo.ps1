#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Start both backend and frontend servers for interview demo
.DESCRIPTION
    This script starts the backend (Express + TypeScript) and frontend (Next.js) servers
    in separate windows so you can demo the full application.
.NOTES
    Run from project root: D:\backup data\project X
#>

# Set working directory to project root
Set-Location "D:\backup data\project X"

# Colors for output
$green = [ConsoleColor]::Green
$yellow = [ConsoleColor]::Yellow
$cyan = [ConsoleColor]::Cyan
$reset = [ConsoleColor]::White

function Write-Colored($message, $color) {
    $originalColor = $Host.UI.RawUI.ForegroundColor
    $Host.UI.RawUI.ForegroundColor = $color
    Write-Host $message
    $Host.UI.RawUI.ForegroundColor = $originalColor
}

Write-Colored "============================================" $cyan
Write-Colored "  Starting Interview Demo Servers" $cyan
Write-Colored "============================================" $cyan
Write-Host ""

# Check if backend dependencies are installed
if (-not (Test-Path "backend\node_modules")) {
    Write-Colored "Installing backend dependencies..." $yellow
    Set-Location "backend"
    npm install
    Set-Location ".."
}

# Check if frontend dependencies are installed
if (-not (Test-Path "frontend\node_modules")) {
    Write-Colored "Installing frontend dependencies..." $yellow
    Set-Location "frontend"
    npm install
    Set-Location ".."
}

Write-Colored "Starting Backend (Express + TypeScript) on http://localhost:5000..." $green

# Start backend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\backup data\project X\backend'; Write-Host '=== BACKEND SERVER (Port 5000) ===' -ForegroundColor Green; npm run dev" -WindowStyle Normal

# Small delay to let backend start
Start-Sleep -Seconds 3

Write-Colored "Starting Frontend (Next.js) on http://localhost:3001..." $green

# Start frontend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\backup data\project X\frontend'; Write-Host '=== FRONTEND SERVER (Port 3001) ===' -ForegroundColor Cyan; npm run dev" -WindowStyle Normal

Write-Host ""
Write-Colored "============================================" $cyan
Write-Colored "  Servers Started!" $cyan
Write-Colored "============================================" $cyan
Write-Host ""
Write-Colored "Backend:  http://localhost:5000" $green
Write-Colored "Frontend: http://localhost:3001" $green
Write-Host ""
Write-Colored "Two PowerShell windows have opened:" $yellow
Write-Colored "  1. Backend server (Express + TypeScript)" $yellow
Write-Colored "  2. Frontend server (Next.js on port 3001)" $yellow
Write-Host ""
Write-Colored "Press Ctrl+C in each window to stop the servers." $yellow
Write-Host ""
