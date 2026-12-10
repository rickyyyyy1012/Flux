<#
.SYNOPSIS
  Fetches improvements, rebuilds Flux and starts the new build.

.DESCRIPTION
  One command for the usual desktop test: pull the branch, install packages
  when they are missing or out of date, build the UI and the host, stop a
  running Flux and start the fresh executable. The log path is printed at the
  end. A failed build stops the script before the running app is closed.
#>
param(
    [string]$Branch = 'improvements'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "==> Fetching $Branch"
git fetch origin $Branch
if ((git rev-parse --abbrev-ref HEAD) -ne $Branch) {
    git checkout $Branch
}
git pull --ff-only origin $Branch

Write-Host '==> Checking interface packages'
Push-Location (Join-Path $root 'flux-ui')
try {
    $modules = Join-Path (Get-Location) 'node_modules'
    $marker = Join-Path $modules '.package-lock.json'
    $lock = Join-Path (Get-Location) 'package-lock.json'
    $needsInstall = -not (Test-Path $modules)
    if (-not $needsInstall -and (Test-Path $lock)) {
        $needsInstall = -not (Test-Path $marker) -or
            (Get-Item $lock).LastWriteTimeUtc -gt (Get-Item $marker).LastWriteTimeUtc
    }
    if ($needsInstall) {
        Write-Host '==> Installing packages'
        if (Test-Path $lock) { npm ci } else { npm install }
        if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
    }
    else {
        Write-Host '==> Packages are current'
    }

    Write-Host '==> Building the interface'
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'The UI build failed.' }
}
finally {
    Pop-Location
}

Write-Host '==> Closing a running Flux'
Get-Process Flux -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 1

Write-Host '==> Building the host'
dotnet build (Join-Path $root 'Flux.Host\Flux.Host.csproj') -c Release
if ($LASTEXITCODE -ne 0) { throw 'The host build failed.' }

$exe = Join-Path $root 'Flux.Host\bin\Release\net8.0-windows10.0.19041.0\Flux.exe'
if (-not (Test-Path $exe)) { throw "Flux.exe was not found at $exe." }

Write-Host '==> Starting Flux'
Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe)

$logFolder = Join-Path $env:LOCALAPPDATA 'Flux\logs'
$logFile = Join-Path $logFolder ("flux-{0}.log" -f (Get-Date -Format 'yyyy-MM-dd'))
Write-Host ''
Write-Host 'Flux is running.'
Write-Host "Log file: $logFile"
if (-not (Test-Path $logFile)) {
    Write-Host "The log file appears on the first start. Folder: $logFolder"
}
