<#
.SYNOPSIS
  Put a local Qwen agent on this Windows machine: runtime, weights, smoke test.

.DESCRIPTION
  Installs llama-cpp-python, downloads a Qwen GGUF, and proves it answers. After
  this, tools\qwen_agent.py drives Qwen with PowerShell, file read and file write
  on this machine, which is the point: a cloud session cannot reach a desktop, so
  the agent has to live here.

  -Gpu installs the CUDA build instead of the CPU one. On a machine with an
  NVIDIA card that is the difference between a few tokens a second and tens of
  them, so take it if you have one.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\Install-QwenAgent.ps1 -Gpu

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\Install-QwenAgent.ps1 -Size 8B
#>
[CmdletBinding()]
param(
  # 4B is roughly twice as fast; 8B follows instructions more reliably.
  [ValidateSet('4B', '8B')][string]$Size = '4B',

  # Install the CUDA wheel. Needs an NVIDIA card and its driver.
  [switch]$Gpu,

  [string]$ModelDir = (Join-Path $env:USERPROFILE 'models'),

  # Skip the download if the file is already there.
  [switch]$SkipModel
)

$ErrorActionPreference = 'Stop'

$MODELS = @{
  '4B' = @{
    File = 'Qwen3-4B-Instruct-Q4_K_M.gguf'
    Url  = 'https://huggingface.co/bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
    Size = '2.5 GB'
  }
  '8B' = @{
    File = 'Qwen3-8B-Q4_K_M.gguf'
    Url  = 'https://huggingface.co/bartowski/Qwen_Qwen3-8B-GGUF/resolve/main/Qwen_Qwen3-8B-Q4_K_M.gguf'
    Size = '5.0 GB'
  }
}
$model = $MODELS[$Size]

function Step($n, $text) { Write-Host "`n[$n] $text" -ForegroundColor Cyan }

Step 1 'Checking Python'
$py = $null
foreach ($c in @('python', 'python3', 'py')) {
  try {
    $v = & $c --version 2>&1
    if ($LASTEXITCODE -eq 0) { $py = $c; Write-Host "  $c -> $v"; break }
  } catch {}
}
if (-not $py) {
  Write-Host '  No Python found. Install it from https://www.python.org/downloads/ (tick "Add to PATH"), then rerun.' -ForegroundColor Yellow
  exit 1
}

Step 2 ("Installing llama-cpp-python ({0})" -f $(if ($Gpu) { 'CUDA' } else { 'CPU' }))
if ($Gpu) {
  # Prebuilt CUDA wheels. If this fails the CPU build below still works, just slower.
  & $py -m pip install --upgrade --quiet llama-cpp-python `
      --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cu124
  if ($LASTEXITCODE -ne 0) {
    Write-Host '  CUDA wheel failed; falling back to the CPU build.' -ForegroundColor Yellow
    & $py -m pip install --upgrade --quiet llama-cpp-python
  }
} else {
  & $py -m pip install --upgrade --quiet llama-cpp-python
}
& $py -c "import llama_cpp; print('  llama_cpp', llama_cpp.__version__)"
if ($LASTEXITCODE -ne 0) { throw 'llama-cpp-python did not import after install.' }

Step 3 "Weights: $($model.File) ($($model.Size))"
if (-not (Test-Path -LiteralPath $ModelDir)) { New-Item -ItemType Directory -Path $ModelDir | Out-Null }
$dest = Join-Path $ModelDir $model.File
if ((Test-Path -LiteralPath $dest) -and ($SkipModel -or (Get-Item $dest).Length -gt 1GB)) {
  Write-Host ("  already present, {0:N1} GB" -f ((Get-Item $dest).Length / 1GB))
} else {
  Write-Host "  downloading to $dest"
  $before = $ProgressPreference; $ProgressPreference = 'SilentlyContinue'
  try { Invoke-WebRequest -Uri $model.Url -OutFile $dest -UseBasicParsing }
  finally { $ProgressPreference = $before }
  Write-Host ("  done, {0:N1} GB" -f ((Get-Item $dest).Length / 1GB))
}

Step 4 'Smoke test'
$test = @'
import sys, time
from llama_cpp import Llama
t0 = time.time()
llm = Llama(model_path=sys.argv[1], n_ctx=4096, n_threads=None, verbose=False)
load = time.time() - t0
t1 = time.time()
out = llm.create_chat_completion(
    messages=[{"role": "user", "content": "Reply with one short sentence: what is PowerShell? /no_think"}],
    max_tokens=80, temperature=0.2)
gen = time.time() - t1
txt = out["choices"][0]["message"]["content"]
if "<think>" in txt:
    head, _, rest = txt.partition("<think>")
    _, closed, tail = rest.partition("</think>")
    txt = (head + tail) if closed else head
n = out.get("usage", {}).get("completion_tokens", 0)
print("  " + txt.strip()[:200])
print(f"  loaded in {load:.0f}s, {n} tokens in {gen:.0f}s = {n/gen:.1f} tok/s" if gen > 0 else "")
'@
$tmp = Join-Path $env:TEMP 'qwen_smoke.py'
Set-Content -LiteralPath $tmp -Value $test -Encoding UTF8
& $py $tmp $dest
$smoke = $LASTEXITCODE
Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
if ($smoke -ne 0) { throw 'The model did not answer. Check the messages above.' }

Write-Host "`nReady." -ForegroundColor Green
Write-Host @"
  Model : $dest

  Run the agent from the anchor-demo checkout:

    `$env:LLAMA_MODEL = '$dest'
    $py tools\qwen_agent.py "list the mcpServers in my Claude config"

  It prints commands without running them until you add --go. It has shell,
  read_file and write_file, and refuses destructive commands whatever the
  model asks. Pass a secret by name, never by value:

    `$env:SOME_API_KEY = '...'
    $py tools\qwen_agent.py --go --secret SOME_API_KEY "set that key in the MCP config"

  The agent tells the model the variable exists and to reference it as
  `$env:SOME_API_KEY; the value never enters the model's context or the log.
"@
if (-not $Gpu) {
  Write-Host "  Tip: if this machine has an NVIDIA card, rerun with -Gpu. On CPU this is a" -ForegroundColor Yellow
  Write-Host "  few tokens a second; on a GPU it is tens, which is the difference between" -ForegroundColor Yellow
  Write-Host "  usable and not for anything long." -ForegroundColor Yellow
}
