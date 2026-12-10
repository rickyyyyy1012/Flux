# Builds the Flux UI, publishes the .NET host, then compiles the installer.
# Usage: powershell -ExecutionPolicy Bypass -File installer\build-installer.ps1

$ErrorActionPreference = 'Stop'

$installerDir = $PSScriptRoot
$root = Split-Path -Parent $installerDir
$uiDir = Join-Path $root 'flux-ui'
$hostProject = Join-Path $root 'Flux.Host\Flux.Host.csproj'
$appDir = Join-Path $installerDir 'app'
$issFile = Join-Path $installerDir 'Flux.iss'
$licenseFile = Join-Path $root 'LICENSE'
$noticesFile = Join-Path $root 'THIRD-PARTY-NOTICES.md'
$licensePage = Join-Path $installerDir 'license.txt'

function Find-Iscc {
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'),
        'C:\Program Files (x86)\Inno Setup 6\ISCC.exe',
        'C:\Program Files\Inno Setup 6\ISCC.exe'
    )
    foreach ($path in $candidates) {
        if (Test-Path $path) { return $path }
    }
    $command = Get-Command iscc.exe -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    throw 'Inno Setup was not found. Install it with: winget install JRSoftware.InnoSetup'
}

Write-Host '1/4 Building the UI bundle (npm run build)...'
Push-Location $uiDir
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE." }
}
finally {
    Pop-Location
}

Write-Host '2/4 Publishing the host (self-contained, win-x64)...'
if (Test-Path $appDir) { Remove-Item $appDir -Recurse -Force }
dotnet publish $hostProject -c Release -r win-x64 --self-contained true -p:DebugType=none -o $appDir
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE." }

Write-Host '3/4 Copying the licence files...'
# The .iss installs these two files next to Flux.exe. Stop early with a clear
# message if either one is missing, instead of failing inside the compiler.
foreach ($file in @($licenseFile, $noticesFile)) {
    if (-not (Test-Path $file)) { throw "Missing licence file: $file" }
}
# The wizard shows license.txt on its licence page. Inno Setup reads only .txt
# or .rtf there, so copy the repo LICENSE under a .txt name for the page.
Copy-Item $licenseFile $licensePage -Force

Write-Host '4/4 Compiling the installer...'
$iscc = Find-Iscc
& $iscc $issFile
if ($LASTEXITCODE -ne 0) { throw "ISCC failed with exit code $LASTEXITCODE." }

$output = Join-Path $installerDir 'output'
$setup = Get-ChildItem $output -Filter 'FluxSetup-*.exe' | Sort-Object LastWriteTime | Select-Object -Last 1
Write-Host ''
Write-Host ('Installer: ' + $setup.FullName)
Write-Host ('Size:      ' + [math]::Round($setup.Length / 1MB, 1) + ' MB')
Write-Host ''
Write-Host 'Test install (silent):   ' -NoNewline
Write-Host ('"' + $setup.FullName + '" /VERYSILENT /SUPPRESSMSGBOXES')
Write-Host 'Test uninstall (silent): "%LOCALAPPDATA%\Programs\Flux\unins000.exe" /VERYSILENT /SUPPRESSMSGBOXES'
