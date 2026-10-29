$ErrorActionPreference = "Stop"

$repositoryUrl = "https://github.com/SteveTambo/wrhseaifront.git"
$repositoryRoot = Join-Path $env:LOCALAPPDATA "WRHSE\buyer-mcp"
$packageDirectory = Join-Path $repositoryRoot "tools\wrhse-buyer-mcp"
$serverName = "wrhse-buyer"

foreach ($name in @("WRHSE_BUYER_AGENT_KEY", "WRHSE_BUYER_SOLANA_SECRET_KEY")) {
  $value = [Environment]::GetEnvironmentVariable($name, "Process")
  if ([string]::IsNullOrWhiteSpace($value)) {
    throw "Required environment variable $name is not available to this PowerShell process. Restart PowerShell after setting it, then rerun the installer."
  }
}

$nodeVersionText = (& node --version 2>$null)
if ($LASTEXITCODE -ne 0 -or $nodeVersionText -notmatch "^v(\d+)\.") {
  throw "Node.js 22 or newer is required. Install Node.js, reopen PowerShell, and rerun the installer."
}
if ([int]$Matches[1] -lt 22) {
  throw "Node.js 22 or newer is required. The detected version is $nodeVersionText."
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw "Git is required to download the buyer MCP. Install Git, reopen PowerShell, and rerun the installer."
}

if (Test-Path (Join-Path $repositoryRoot ".git")) {
  $remoteUrl = (& git -C $repositoryRoot remote get-url origin)
  if ($LASTEXITCODE -ne 0 -or $remoteUrl.TrimEnd("/") -ne $repositoryUrl) {
    throw "The existing install folder is not the WRHSE buyer MCP repository: $repositoryRoot"
  }
  & git -C $repositoryRoot pull --ff-only origin main
  if ($LASTEXITCODE -ne 0) {
    throw "Could not update the buyer MCP repository."
  }
} elseif (Test-Path $repositoryRoot) {
  throw "The install folder already exists and is not a Git checkout: $repositoryRoot"
} else {
  $parentDirectory = Split-Path $repositoryRoot -Parent
  New-Item -ItemType Directory -Path $parentDirectory -Force | Out-Null
  & git clone --filter=blob:none --sparse --depth 1 $repositoryUrl $repositoryRoot
  if ($LASTEXITCODE -ne 0) {
    throw "Could not download the buyer MCP repository."
  }
}

& git -C $repositoryRoot sparse-checkout set tools/wrhse-buyer-mcp
if ($LASTEXITCODE -ne 0) {
  throw "Could not select the buyer MCP package from the repository."
}

Push-Location $packageDirectory
try {
  & npm ci
  if ($LASTEXITCODE -ne 0) {
    throw "Could not install buyer MCP dependencies."
  }
} finally {
  Pop-Location
}

if ($env:COPILOT_HOME) {
  $copilotHome = $env:COPILOT_HOME
} else {
  $copilotHome = Join-Path $HOME ".copilot"
}
$configPath = Join-Path $copilotHome "mcp-config.json"
New-Item -ItemType Directory -Path $copilotHome -Force | Out-Null

if (Test-Path $configPath) {
  $config = Get-Content -Raw -Path $configPath | ConvertFrom-Json
} else {
  $config = [pscustomobject]@{}
}

if ($null -eq $config -or $config -isnot [pscustomobject]) {
  throw "The Copilot MCP config must contain a JSON object: $configPath"
}

$serversProperty = $config.PSObject.Properties["mcpServers"]
if ($null -eq $serversProperty) {
  $config | Add-Member -MemberType NoteProperty -Name mcpServers -Value ([pscustomobject]@{})
  $servers = $config.mcpServers
} elseif ($null -eq $serversProperty.Value) {
  $serversProperty.Value = [pscustomobject]@{}
  $servers = $serversProperty.Value
} else {
  $servers = $serversProperty.Value
}

if ($servers -isnot [pscustomobject]) {
  throw "The mcpServers setting must be a JSON object in $configPath"
}

$serverConfig = [pscustomobject]@{
  type    = "stdio"
  command = "node"
  args    = @((Join-Path $packageDirectory "src\main.js"))
  cwd     = $packageDirectory
}
$existingServer = $servers.PSObject.Properties[$serverName]
if ($null -ne $existingServer) {
  $answer = Read-Host "A '$serverName' server already exists in $configPath. Replace its configuration? (y/N)"
  if ($answer -notmatch "^(y|yes)$") {
    Write-Host "Kept the existing '$serverName' configuration. The buyer MCP files are installed at $packageDirectory."
    exit 0
  }
}

$servers | Add-Member -MemberType NoteProperty -Name $serverName -Value $serverConfig -Force
$json = ConvertTo-Json -InputObject $config -Depth 100
$temporaryConfigPath = "$configPath.tmp"
$encoding = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($temporaryConfigPath, $json, $encoding)

if (Test-Path $configPath) {
  $backupPath = "$configPath.bak-$(Get-Date -Format yyyyMMddHHmmss)"
  Copy-Item -Path $configPath -Destination $backupPath
  Write-Host "Backed up the existing Copilot MCP config to $backupPath"
}
Move-Item -Path $temporaryConfigPath -Destination $configPath -Force

Write-Host ""
Write-Host "WRHSE buyer MCP installed and registered as '$serverName'."
Write-Host "Restart VS Code so Copilot inherits your environment variables, then start the server from the MCP servers list."
Write-Host "Install folder: $packageDirectory"
