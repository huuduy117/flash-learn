#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Test if demo servers are running correctly
.DESCRIPTION
    Quick health check for both backend and frontend
#>

$green = [ConsoleColor]::Green
$red = [ConsoleColor]::Red
$yellow = [ConsoleColor]::Yellow
$cyan = [ConsoleColor]::Cyan

function Write-Colored($message, $color) {
    $originalColor = $Host.UI.RawUI.ForegroundColor
    $Host.UI.RawUI.ForegroundColor = $color
    Write-Host $message
    $Host.UI.RawUI.ForegroundColor = $originalColor
}

function Test-Endpoint($url, $name) {
    try {
        $response = Invoke-WebRequest -Uri $url -TimeoutSec 5 -UseBasicParsing
        if ($response.StatusCode -eq 200) {
            Write-Colored "  [OK]   $name ($url)" $green
            return $true
        } else {
            Write-Colored "  [FAIL] $name ($url) - HTTP $($response.StatusCode)" $red
            return $false
        }
    } catch {
        Write-Colored "  [FAIL] $name ($url) - $($_.Exception.Message)" $red
        return $false
    }
}

Write-Colored "============================================" $cyan
Write-Colored "  Demo Server Health Check" $cyan
Write-Colored "============================================" $cyan
Write-Host ""

$backendOk = Test-Endpoint "http://localhost:5000/api/health" "Backend Health"
$frontendOk = Test-Endpoint "http://localhost:3001" "Frontend"

Write-Host ""
Write-Colored "============================================" $cyan

if ($backendOk -and $frontendOk) {
    Write-Colored "  ALL SYSTEMS GO!" $green
    Write-Colored "============================================" $cyan
    Write-Host ""
    Write-Colored "Ready for interview demo!" $green
} else {
    Write-Colored "  SOME SERVICES DOWN" $yellow
    Write-Colored "============================================" $cyan
    Write-Host ""
    if (-not $backendOk) {
        Write-Colored "Start backend:  cd backend;  npm run dev" $yellow
    }
    if (-not $frontendOk) {
        Write-Colored "Start frontend: cd frontend; npm run dev" $yellow
    }
}
