param([switch]$SetupOnly)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$projectRoot = Split-Path -Parent $PSScriptRoot
$runtimeRoot = Join-Path $projectRoot '.runtime'

function Get-Sha256([string]$Path) {
    $stream = [IO.File]::OpenRead($Path)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') }
    finally { $stream.Dispose(); $sha.Dispose() }
}

function Test-NodeVersion([string]$Path) {
    if (-not $Path -or -not (Test-Path -LiteralPath $Path)) { return $false }
    try {
        $versionText = & $Path --version
        return ($LASTEXITCODE -eq 0 -and [version]($versionText.TrimStart('v')) -ge [version]'20.9.0')
    } catch { return $false }
}

function Install-Runtime([string]$Url, [string]$FolderName, [string]$Destination, [string]$Sha256 = '') {
    $downloadId = [guid]::NewGuid().ToString('N')
    $archive = Join-Path $runtimeRoot "$downloadId.zip"
    $staging = Join-Path $runtimeRoot $downloadId
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($curl) {
        & $curl.Source --fail --location --connect-timeout 15 --max-time 300 --retry 2 --output $archive $Url
        if ($LASTEXITCODE -ne 0) { throw 'The runtime download failed. Check your connection and retry run.bat.' }
    } else {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $archive -TimeoutSec 300
    }
    if ($Sha256 -and (Get-Sha256 $archive) -ne $Sha256) {
        throw 'The downloaded archive failed its SHA256 check. Please retry.'
    }
    Expand-Archive -LiteralPath $archive -DestinationPath $staging
    Move-Item -LiteralPath (Join-Path $staging $FolderName) -Destination $Destination
    Remove-Item -LiteralPath $archive
    Remove-Item -LiteralPath $staging
}

Push-Location $projectRoot
try {
    New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
    $nodePath = Join-Path $runtimeRoot 'node\node.exe'
    if (-not (Test-NodeVersion $nodePath)) {
        $systemNode = Get-Command node.exe -ErrorAction SilentlyContinue
        if ($systemNode -and (Test-NodeVersion $systemNode.Source)) {
            $nodePath = $systemNode.Source
        } else {
            $architecture = $env:PROCESSOR_ARCHITECTURE
            if ($env:PROCESSOR_ARCHITEW6432) { $architecture = $env:PROCESSOR_ARCHITEW6432 }
            $nodeArch = switch ($architecture) {
                'AMD64' { 'x64' }
                'ARM64' { 'arm64' }
                default { throw 'A 64-bit version of Windows is required.' }
            }
            Write-Host 'Downloading Node.js LTS into .runtime (no administrator access required)...'
            $releases = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -TimeoutSec 30
            $release = $releases | Where-Object { $_.lts -and $_.files -contains "win-$nodeArch-zip" } | Select-Object -First 1
            if (-not $release) { throw 'No compatible Node.js LTS download was found.' }
            $folderName = "node-$($release.version)-win-$nodeArch"
            $baseUrl = "https://nodejs.org/dist/$($release.version)"
            $checksums = (Invoke-WebRequest -UseBasicParsing -Uri "$baseUrl/SHASUMS256.txt" -TimeoutSec 30).Content
            $checksumLine = $checksums -split "`n" | Where-Object { $_.Trim().EndsWith("  $folderName.zip") } | Select-Object -First 1
            if (-not $checksumLine) { throw 'The Node.js download checksum was not found.' }
            $checksum = ($checksumLine -split '\s+')[0]
            Install-Runtime "$baseUrl/$folderName.zip" $folderName (Split-Path -Parent $nodePath) $checksum
        }
    }
    $env:PATH = "$(Split-Path -Parent $nodePath);$env:PATH"

    $bunPath = Join-Path $runtimeRoot 'bun\bun.exe'
    if (-not (Test-Path -LiteralPath $bunPath)) {
        $systemBun = Get-Command bun.exe -ErrorAction SilentlyContinue
        $userBun = Join-Path $env:USERPROFILE '.bun\bin\bun.exe'
        if ($systemBun) {
            $bunPath = $systemBun.Source
        } elseif (Test-Path -LiteralPath $userBun) {
            $bunPath = $userBun
        } else {
            Write-Host 'Downloading Bun into .runtime...'
            $bunFolder = 'bun-windows-x64-baseline'
            Install-Runtime "https://github.com/oven-sh/bun/releases/latest/download/$bunFolder.zip" $bunFolder (Split-Path -Parent $bunPath)
        }
    }
    $env:PATH = "$(Split-Path -Parent $bunPath);$env:PATH"
    & $nodePath --version
    & $bunPath --version
    if ($LASTEXITCODE -ne 0) { throw 'Bun could not run on this computer.' }
    if ($SetupOnly) { exit 0 }

    $lockHash = Get-Sha256 (Join-Path $projectRoot 'bun.lock')
    $installStamp = Join-Path $runtimeRoot 'dependencies-lock.txt'
    $installedHash = if (Test-Path -LiteralPath $installStamp) { (Get-Content -LiteralPath $installStamp -Raw).Trim() } else { '' }
    if ($installedHash -ne $lockHash -or -not (Test-Path -LiteralPath 'node_modules\next\package.json')) {
        Write-Host 'Installing dependencies. This may take a few minutes...'
        & $bunPath install --frozen-lockfile
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Check the messages above and retry run.bat.' }
        Set-Content -LiteralPath $installStamp -Value $lockHash -Encoding ASCII
    }

    Write-Host "`nStarting Reframe. Open the Local URL printed below (default: http://localhost:3000)."
    Write-Host 'Press Ctrl+C to stop the server.'
    & $bunPath run dev
    exit $LASTEXITCODE
} catch {
    Write-Host "`n[ERROR] $($_.Exception.Message)" -ForegroundColor Red
    exit 1
} finally {
    Pop-Location
}
