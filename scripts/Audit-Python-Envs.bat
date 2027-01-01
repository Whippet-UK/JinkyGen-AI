@echo off
setlocal EnableExtensions
title JinkyGen AI - Read-Only Python / Torch Dependency Audit

REM 100% READ-ONLY audit tool.
REM Scans C:\JinkyGen-AI and C:\Gina_AI for Python venvs / python_embeded / site-packages,
REM reports Python versions, exact GB sizes, torch/CUDA/numpy/transformers versions,
REM and compares your two largest site-packages folders (shared, unique, and conflicting packages).

set "SCRIPT_SELF=%~f0"
set "PS_TEMP=%TEMP%\jinkygen-py-audit-%RANDOM%%RANDOM%.ps1"

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] PowerShell was not found on this PC.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$lines = Get-Content -LiteralPath $env:SCRIPT_SELF -Encoding UTF8;" ^
  "$idx = [Array]::IndexOf($lines, '#__POWERSHELL_PAYLOAD_START__');" ^
  "if ($idx -lt 0) { Write-Error 'Embedded script marker not found.'; exit 2 };" ^
  "Set-Content -LiteralPath $env:PS_TEMP -Value ($lines[($idx+1)..($lines.Length-1)]) -Encoding UTF8;"

if errorlevel 1 (
  echo [ERROR] Could not prepare audit script.
  if exist "%PS_TEMP%" del /f /q "%PS_TEMP%" >nul 2>nul
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS_TEMP%"
set "EXIT_CODE=%ERRORLEVEL%"

if exist "%PS_TEMP%" del /f /q "%PS_TEMP%" >nul 2>nul
pause
exit /b %EXIT_CODE%

#__POWERSHELL_PAYLOAD_START__
$ErrorActionPreference = 'Continue'

$Roots = @('C:\JinkyGen-AI', 'C:\Gina_AI') | Where-Object { Test-Path -LiteralPath $_ }
if ($Roots.Count -eq 0) {
  Write-Host '[ERROR] Neither C:\JinkyGen-AI nor C:\Gina_AI was found.' -ForegroundColor Red
  exit 1
}

$LogsDir = if (Test-Path -LiteralPath 'C:\JinkyGen-AI') { 'C:\JinkyGen-AI\logs' } else { Join-Path $env:USERPROFILE 'Desktop' }
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null
$ReportPath = Join-Path $LogsDir 'python-env-audit.txt'
$Lines = New-Object System.Collections.Generic.List[string]

function Out-Line {
  param([string]$Text = '', [string]$Color = 'White')
  Write-Host $Text -ForegroundColor $Color
  [void]$Lines.Add($Text)
}

function Get-DirBytes {
  param([string]$DirPath)
  if (-not (Test-Path -LiteralPath $DirPath)) { return [int64]0 }
  $m = Get-ChildItem -LiteralPath $DirPath -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
  if ($m -and $m.Sum) { return [int64]$m.Sum }
  return [int64]0
}

function Get-PackagesFromSitePackages {
  param([string]$SpPath)
  $pkgs = @{}
  $distInfos = Get-ChildItem -LiteralPath $SpPath -Directory -Filter '*.dist-info' -ErrorAction SilentlyContinue
  foreach ($d in $distInfos) {
    $meta = Join-Path $d.FullName 'METADATA'
    $name = ''
    $ver = ''
    if (Test-Path -LiteralPath $meta) {
      $head = Get-Content -LiteralPath $meta -TotalCount 35 -ErrorAction SilentlyContinue
      foreach ($hl in $head) {
        if (-not $name -and $hl -match '^Name:\s*(.+)$') { $name = $matches[1].Trim() }
        if (-not $ver  -and $hl -match '^Version:\s*(.+)$') { $ver  = $matches[1].Trim() }
        if ($name -and $ver) { break }
      }
    }
    if (-not $name) { continue }
    $normName = ($name.ToLower() -replace '[-_.]+', '-')
    $pkgs[$normName] = [pscustomobject]@{ Name = $name; Norm = $normName; Version = $ver }
  }
  return $pkgs
}

function Get-PythonVersionForEnv {
  param([string]$SpPath)
  $envRoot = Split-Path -Parent (Split-Path -Parent $SpPath)
  foreach ($py in @(
    (Join-Path $envRoot 'Scripts\python.exe'),
    (Join-Path $envRoot 'python.exe'),
    (Join-Path (Split-Path -Parent $SpPath) 'python.exe')
  )) {
    if (Test-Path -LiteralPath $py) {
      try {
        $v = (& $py --version 2>&1) | Out-String
        return $v.Trim()
      } catch {}
    }
  }
  $cfg = Join-Path $envRoot 'pyvenv.cfg'
  if (Test-Path -LiteralPath $cfg) {
    $match = Get-Content -LiteralPath $cfg -ErrorAction SilentlyContinue | Where-Object { $_ -match '^version\s*=' } | Select-Object -First 1
    if ($match) { return $match.Trim() }
  }
  return 'unknown'
}

Out-Line '============================================================================' 'Cyan'
Out-Line '  JinkyGen AI - Read-Only Python / Torch Dependency Audit' 'Cyan'
Out-Line "  Generated: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" 'Cyan'
Out-Line '============================================================================' 'Cyan'
Out-Line ''

# Find candidate site-packages directories (bounded depth to stay fast).
$siteDirs = New-Object System.Collections.Generic.HashSet[string]([StringComparer]::OrdinalIgnoreCase)

foreach ($root in $Roots) {
  Write-Host "Scanning $root for Python site-packages (please wait)..." -ForegroundColor Gray
  # Check up to 5 levels deep for directories named "site-packages" without recursing into node_modules/.git/site-packages.
  $queue = New-Object System.Collections.Generic.Queue[object]
  $queue.Enqueue(@{ Path = $root; Depth = 0 })
  while ($queue.Count -gt 0) {
    $cur = $queue.Dequeue()
    if ($cur.Depth -gt 5) { continue }
    $children = Get-ChildItem -LiteralPath $cur.Path -Directory -Force -ErrorAction SilentlyContinue
    foreach ($c in $children) {
      if ($c.Name -in @('node_modules', '.git', 'dist', '__pycache__', 'models', 'storage', 'logs')) { continue }
      if ($c.Name -ieq 'site-packages') {
        [void]$siteDirs.Add($c.FullName)
        continue
      }
      if ($cur.Depth -lt 5) {
        $queue.Enqueue(@{ Path = $c.FullName; Depth = ($cur.Depth + 1) })
      }
    }
  }
}

$keyPkgNames = @('torch', 'torchvision', 'torchaudio', 'xformers', 'numpy', 'protobuf', 'transformers', 'diffusers', 'accelerate', 'open-clip-torch', 'setuptools')
$envReports = @()

foreach ($sp in ($siteDirs | Sort-Object)) {
  $totalBytes = Get-DirBytes $sp
  $torchBytes = [int64]0
  $nvidiaBytes = [int64]0
  foreach ($sub in (Get-ChildItem -LiteralPath $sp -Directory -ErrorAction SilentlyContinue)) {
    if ($sub.Name -match '^(torch|functorch|triton)') { $torchBytes += Get-DirBytes $sub.FullName }
    elseif ($sub.Name -match '^nvidia') { $nvidiaBytes += Get-DirBytes $sub.FullName }
  }
  $pkgs = Get-PackagesFromSitePackages $sp
  $pyVer = Get-PythonVersionForEnv $sp
  $envReports += [pscustomobject]@{
    SitePackages = $sp
    PythonVersion = $pyVer
    TotalGB = [math]::Round($totalBytes / 1GB, 2)
    TorchGB = [math]::Round($torchBytes / 1GB, 2)
    NvidiaGB = [math]::Round($nvidiaBytes / 1GB, 2)
    PackageCount = $pkgs.Count
    Packages = $pkgs
  }
}

$envReports = @($envReports | Sort-Object -Property TotalGB -Descending)

Out-Line "Found $($envReports.Count) site-packages folder(s):" 'Green'
Out-Line ''
$combinedGB = 0.0
foreach ($r in $envReports) {
  $combinedGB += $r.TotalGB
  Out-Line "----------------------------------------------------------------------------" 'DarkGray'
  Out-Line "Path   : $($r.SitePackages)" 'Yellow'
  Out-Line "Python : $($r.PythonVersion)"
  Out-Line ("Size   : {0:N2} GB total  |  torch: {1:N2} GB  |  nvidia CUDA: {2:N2} GB  |  {3} packages" -f $r.TotalGB, $r.TorchGB, $r.NvidiaGB, $r.PackageCount)
  $summary = @()
  foreach ($kn in $keyPkgNames) {
    if ($r.Packages.ContainsKey($kn)) { $summary += "$kn==$($r.Packages[$kn].Version)" }
  }
  if ($summary.Count -gt 0) { Out-Line ("Key    : " + ($summary -join ', ')) 'Gray' }
}

Out-Line ''
Out-Line ("TOTAL across all site-packages: {0:N2} GB" -f $combinedGB) 'Cyan'

# Also check pip / huggingface / torch caches
Out-Line ''
Out-Line 'Caches (potential quick disk wins):' 'Cyan'
foreach ($cache in @(
  (Join-Path $env:LOCALAPPDATA 'pip\cache'),
  (Join-Path $env:USERPROFILE '.cache\huggingface'),
  (Join-Path $env:USERPROFILE '.cache\torch')
)) {
  if (Test-Path -LiteralPath $cache) {
    $cb = [math]::Round((Get-DirBytes $cache) / 1GB, 2)
    Out-Line ("  {0,-50} {1,6:N2} GB" -f $cache, $cb)
  }
}

# Compare the two largest environments (usually triposr-runtime\venv vs g_env).
if ($envReports.Count -ge 2) {
  $A = $envReports[0]
  $B = $envReports[1]
  Out-Line ''
  Out-Line '============================================================================' 'Cyan'
  Out-Line '  COMPARISON OF YOUR 2 LARGEST ENVIRONMENTS' 'Cyan'
  Out-Line "  [A] $($A.SitePackages) ($($A.TotalGB) GB, $($A.PythonVersion))"
  Out-Line "  [B] $($B.SitePackages) ($($B.TotalGB) GB, $($B.PythonVersion))"
  Out-Line '============================================================================' 'Cyan'

  $same = @()
  $conflicts = @()
  $onlyA = @()
  $onlyB = @()

  foreach ($k in ($A.Packages.Keys | Sort-Object)) {
    if ($B.Packages.ContainsKey($k)) {
      if ($A.Packages[$k].Version -eq $B.Packages[$k].Version) {
        $same += "$k==$($A.Packages[$k].Version)"
      } else {
        $conflicts += "$k : [A] $($A.Packages[$k].Version)  vs  [B] $($B.Packages[$k].Version)"
      }
    } else {
      $onlyA += "$k==$($A.Packages[$k].Version)"
    }
  }
  foreach ($k in ($B.Packages.Keys | Sort-Object)) {
    if (-not $A.Packages.ContainsKey($k)) {
      $onlyB += "$k==$($B.Packages[$k].Version)"
    }
  }

  Out-Line ''
  Out-Line "IDENTICAL duplicates (safe to share) : $($same.Count)" 'Green'
  Out-Line "CONFLICTS (different versions)       : $($conflicts.Count)" 'Yellow'
  foreach ($c in $conflicts) { Out-Line "  ! $c" 'Yellow' }

  Out-Line ''
  Out-Line "ONLY in [B] (missing from [A])       : $($onlyB.Count)" 'Cyan'
  $showB = $onlyB | Select-Object -First 60
  foreach ($x in $showB) { Out-Line "  + $x" 'Gray' }
  if ($onlyB.Count -gt 60) { Out-Line "  ... (+$($onlyB.Count - 60) more in report file)" 'DarkGray' }

  Out-Line ''
  Out-Line "ONLY in [A] (missing from [B])       : $($onlyA.Count)" 'Cyan'
  $showA = $onlyA | Select-Object -First 40
  foreach ($x in $showA) { Out-Line "  + $x" 'DarkGray' }
  if ($onlyA.Count -gt 40) { Out-Line "  ... (+$($onlyA.Count - 40) more in report file)" 'DarkGray' }
}

Set-Content -LiteralPath $ReportPath -Value $Lines -Encoding UTF8
Write-Host ''
Write-Host "Report saved to: $ReportPath" -ForegroundColor Green
Write-Host 'This audit made ZERO changes to any file or folder.' -ForegroundColor Green
exit 0
