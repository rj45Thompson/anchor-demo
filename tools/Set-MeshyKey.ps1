<#
.SYNOPSIS
  Put MESHY_API_KEY into the Meshy MCP server's config on this Windows machine.

.DESCRIPTION
  Several sessions have hit the same wall: "the Meshy MCP tools have no
  MESHY_API_KEY". This sets it, on the machine where the MCP server actually
  runs. Nothing about it reaches a cloud session.

  The key is read with Read-Host -AsSecureString, so it is not echoed to the
  screen and does not land in PSReadLine history the way a pasted literal
  would. It is written only into the config file the MCP server reads.

  Run it, paste the key at the prompt, restart Claude. That is the whole job.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\Set-MeshyKey.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\Set-MeshyKey.ps1 -ServerName meshy-ai -WhatIf
#>
[CmdletBinding(SupportsShouldProcess)]
param(
  # The key under "mcpServers" in the config. Defaults to anything matching meshy.
  [string]$ServerName,

  # A config file to edit instead of searching the usual places.
  [string]$ConfigPath,

  # The key itself, for a non-interactive run (an agent session driving this).
  # Prefer leaving it off and typing it at the hidden prompt: a value passed here
  # can be captured by PSReadLine history and by any transcript of the session.
  [string]$Key
)

$ErrorActionPreference = 'Stop'

function Find-Configs {
  $paths = @(
    (Join-Path $env:APPDATA 'Claude\claude_desktop_config.json'),
    (Join-Path $env:USERPROFILE '.claude.json'),
    (Join-Path $env:USERPROFILE '.claude\settings.json'),
    (Join-Path $env:USERPROFILE '.cursor\mcp.json'),
    (Join-Path $PWD '.mcp.json')
  )
  $paths | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
}

if ($ConfigPath) {
  if (-not (Test-Path -LiteralPath $ConfigPath)) { throw "No such file: $ConfigPath" }
  $candidates = @($ConfigPath)
} else {
  $candidates = @(Find-Configs)
  if (-not $candidates) {
    Write-Host 'No MCP config found in the usual places:' -ForegroundColor Yellow
    Write-Host '  %APPDATA%\Claude\claude_desktop_config.json'
    Write-Host '  %USERPROFILE%\.claude.json   %USERPROFILE%\.claude\settings.json'
    Write-Host '  %USERPROFILE%\.cursor\mcp.json   .\.mcp.json'
    Write-Host 'Pass the right one with -ConfigPath.'
    exit 1
  }
}

# Pick the file that actually declares a Meshy server.
$target = $null
$serverKey = $null
foreach ($file in $candidates) {
  try { $json = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json } catch { continue }
  if (-not $json.mcpServers) { continue }
  $names = $json.mcpServers.PSObject.Properties.Name
  $match = if ($ServerName) { $names | Where-Object { $_ -eq $ServerName } }
           else { $names | Where-Object { $_ -match 'meshy' } }
  if ($match) { $target = $file; $serverKey = @($match)[0]; break }
}

if (-not $target) {
  Write-Host 'Found config files, but none declares a Meshy MCP server:' -ForegroundColor Yellow
  $candidates | ForEach-Object {
    try {
      $j = Get-Content -LiteralPath $_ -Raw | ConvertFrom-Json
      $n = if ($j.mcpServers) { ($j.mcpServers.PSObject.Properties.Name) -join ', ' } else { '(no mcpServers)' }
      Write-Host ("  {0}`n    servers: {1}" -f $_, $n)
    } catch { Write-Host ("  {0}`n    (unreadable JSON)" -f $_) }
  }
  Write-Host 'Add the server first, or name it with -ServerName.'
  exit 1
}

Write-Host ("Config : {0}" -f $target) -ForegroundColor Cyan
Write-Host ("Server : {0}" -f $serverKey) -ForegroundColor Cyan

if ($Key) {
  $plain = $Key
  Write-Host 'Key supplied on the command line. Clearing it from PSReadLine history.' -ForegroundColor Yellow
  try { Clear-History -ErrorAction SilentlyContinue } catch {}
  try {
    $hist = (Get-PSReadLineOption).HistorySavePath
    if ($hist -and (Test-Path -LiteralPath $hist)) {
      (Get-Content -LiteralPath $hist) |
        Where-Object { $_ -notmatch [regex]::Escape($plain) } |
        Set-Content -LiteralPath $hist
    }
  } catch { Write-Host '  could not scrub PSReadLine history; check it yourself.' -ForegroundColor Yellow }
} else {
  $secure = Read-Host -Prompt 'Paste the Meshy API key (hidden, not saved to history)' -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

if ([string]::IsNullOrWhiteSpace($plain)) { throw 'No key entered. Nothing changed.' }
$plain = $plain.Trim()
Write-Host ("Key    : {0} characters, starts {1}..." -f $plain.Length, $plain.Substring(0, [Math]::Min(4, $plain.Length)))

$doc = Get-Content -LiteralPath $target -Raw | ConvertFrom-Json
$srv = $doc.mcpServers.$serverKey
if (-not $srv.PSObject.Properties.Name.Contains('env')) {
  $srv | Add-Member -NotePropertyName env -NotePropertyValue ([pscustomobject]@{}) -Force
}
$had = $srv.env.PSObject.Properties.Name -contains 'MESHY_API_KEY'
$srv.env | Add-Member -NotePropertyName MESHY_API_KEY -NotePropertyValue $plain -Force

$verb = if ($had) { 'Replace MESHY_API_KEY' } else { 'Add MESHY_API_KEY' }
if ($PSCmdlet.ShouldProcess($target, $verb)) {
  $backup = "$target.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
  Copy-Item -LiteralPath $target -Destination $backup
  $doc | ConvertTo-Json -Depth 32 | Set-Content -LiteralPath $target -Encoding UTF8

  # Prove it landed, without printing the value.
  $check = Get-Content -LiteralPath $target -Raw | ConvertFrom-Json
  $len = $check.mcpServers.$serverKey.env.MESHY_API_KEY.Length
  Write-Host ''
  $did = if ($had) { 'Replaced' } else { 'Added' }
  Write-Host ("{0} MESHY_API_KEY ({1} chars) in {2}" -f $did, $len, $serverKey) -ForegroundColor Green
  Write-Host ("Backup : {0}" -f $backup)
  Write-Host ''
  Write-Host 'Now restart Claude so the MCP server picks it up. The key is in a' -ForegroundColor Yellow
  Write-Host 'plaintext config file, so do not commit that file or paste it anywhere.' -ForegroundColor Yellow
}
