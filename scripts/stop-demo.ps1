#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Stop demo servers running on ports 5000 (backend) and 3001 (frontend)
.DESCRIPTION
    Finds and kills processes using the demo server ports.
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

function Stop-Port($port, $name) {
    Write-Colored "Checking port $port ($name)..." $cyan

    # Find process using the port
    $connections = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue

    if ($connections) {
        foreach ($conn in $connections) {
            $process = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
            if ($process) {
                Write-Colored "  Found: $($process.ProcessName) (PID: $($process.Id))" $yellow
                try {
                    Stop-Process -Id $process.Id -Force -ErrorAction Stop
                    Write-Colored "  [OK] Stopped $name (PID: $($process.Id))" $green
                } catch {
                    $errMsg = $_.Exception.Message
                    Write-Colored "  [FAIL] Failed to stop ${name}: $errMsg" $red
                }
            }
        }
    } else {
        Write-Colored "  No process found on port $port" $green
    }
}

Write-Colored "============================================" $cyan
Write-Colored "  Stopping Demo Servers" $cyan
Write-Colored "============================================"
Write-Host ""

Stop-Port 5000 "Backend (Express)"
Write-Host ""
Stop-Port 3001 "Frontend (Next.js)"

Write-Host ""
Write-Colored "============================================" $cyan

# Also try to kill any node/npm processes related to the project
$nodeProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object {
    $_.Path -like "*project X*" -or $_.Path -like "*project*X*"
}

if ($nodeProcesses) {
    Write-Colored "Cleaning up related Node.js processes..." $yellow
    foreach ($proc in $nodeProcesses) {
        $pidText = $proc.Id
        try {
            Stop-Process -Id $pidText -Force -ErrorAction Stop
            Write-Colored "  [OK] Stopped Node.js (PID: $pidText)" $green
        } catch {
            $errMsg = $_.Exception.Message
            Write-Colored "  [FAIL] Failed to stop Node.js (PID: ${pidText}): $errMsg" $red
        }
    }
}

Write-Colored "  Done!" $green
Write-Colored "============================================" $cyan
