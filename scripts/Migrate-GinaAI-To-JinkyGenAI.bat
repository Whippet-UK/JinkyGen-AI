@echo off
setlocal EnableExtensions
title JinkyGen AI - All-in-One Migration + Python Space Optimizer

REM Single self-contained Windows helper that does EVERYTHING in one pass:
REM   1) Optional purge of leftover pip download cache (e.g. 8.63 GB quick win)
REM   2) Dry-run / Copy / Move shared folders & models from C:\Gina_AI -> C:\JinkyGen-AI
REM   3) Move/Copy g_env into C:\JinkyGen-AI\g_env with an optional NTFS junction at C:\Gina_AI\g_env
REM      so existing pip.exe / uvicorn.exe shims keep working while all GBs live in C:\JinkyGen-AI
REM   4. Byte-identical SHA-256 NTFS hardlink deduplication of triposr-runtime\venv against g_env
REM      (stores shared torch==2.6.0+cu124 + torchvision ONCE on disk while keeping TripoSR's numpy 2.x safe)
REM   5) Updates C:\JinkyGen-AI\.env (pointing shared Python 3.12 tools at g_env) and hardcoded text paths
REM      with full backups under logs\gina-migration-backup-<timestamp>\
REM
REM Leaves incompatible environments untouched:
REM   - forge-webui\venv (torch 2.3.1+cu121, 101 conflicts)
REM   - ACE-Step-1.5\.venv (torch 2.7.1+cu128)
REM   - ComfyUI python_embeded (Python 3.13)
REM   - GPU Memory Cleaner\.venv (Python 3.14)

set "SRC=C:\Gina_AI"
set "DST=C:\JinkyGen-AI"
set "SCRIPT_SELF=%~f0"
set "PS_TEMP=%TEMP%\jinkygen-migrate-%RANDOM%%RANDOM%.ps1"

if not "%~1"=="" set "SRC=%~1"
if not "%~2"=="" set "DST=%~2"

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
  echo [ERROR] Could not prepare the migration helper script.
  if exist "%PS_TEMP%" del /f /q "%PS_TEMP%" >nul 2>nul
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS_TEMP%" -SourceRoot "%SRC%" -DestRoot "%DST%"
set "EXIT_CODE=%ERRORLEVEL%"

if exist "%PS_TEMP%" del /f /q "%PS_TEMP%" >nul 2>nul
echo.
if not "%EXIT_CODE%"=="0" (
  echo [INFO] Script finished with exit code %EXIT_CODE%. Check the log file shown above.
)
pause
exit /b %EXIT_CODE%

#__POWERSHELL_PAYLOAD_START__
param(
  [string]$SourceRoot = 'C:\Gina_AI',
  [string]$DestRoot   = 'C:\JinkyGen-AI'
)

$ErrorActionPreference = 'Stop'
$SourceRoot = $SourceRoot.TrimEnd('\')
$DestRoot   = $DestRoot.TrimEnd('\')

Write-Host ''
Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host '  JinkyGen AI - All-in-One Migration + Python Space Optimizer' -ForegroundColor Cyan
Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host "  Source      : $SourceRoot"
Write-Host "  Destination : $DestRoot"
Write-Host ''

if (-not (Test-Path -LiteralPath $DestRoot)) {
  Write-Host "[ERROR] Destination folder not found: $DestRoot" -ForegroundColor Red
  Write-Host '        Ensure C:\JinkyGen-AI exists first, then re-run this script.' -ForegroundColor Yellow
  exit 1
}

$Timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$LogsDir   = Join-Path $DestRoot 'logs'
$BackupDir = Join-Path $LogsDir "gina-migration-backup-$Timestamp"
$LogFile   = Join-Path $LogsDir "gina-migration-log-$Timestamp.txt"
New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

function Write-Log {
  param([string]$Message, [string]$Color = 'White')
  $line = "[$(Get-Date -Format 'HH:mm:ss')] $Message"
  Write-Host $line -ForegroundColor $Color
  Add-Content -LiteralPath $LogFile -Value $line -Encoding UTF8
}

function Get-DirBytes {
  param([string]$DirPath)
  if (-not (Test-Path -LiteralPath $DirPath)) { return [int64]0 }
  $m = Get-ChildItem -LiteralPath $DirPath -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
  if ($m -and $m.Sum) { return [int64]$m.Sum }
  return [int64]0
}

function Test-IsReparsePoint {
  param([string]$PathToCheck)
  if (-not (Test-Path -LiteralPath $PathToCheck)) { return $false }
  $item = Get-Item -LiteralPath $PathToCheck -Force -ErrorAction SilentlyContinue
  return [bool]($item -and (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0))
}

function Get-PythonMinorTag {
  param([string]$EnvRoot)
  $cfg = Join-Path $EnvRoot 'pyvenv.cfg'
  if (Test-Path -LiteralPath $cfg) {
    $verLine = Get-Content -LiteralPath $cfg -ErrorAction SilentlyContinue | Where-Object { $_ -match '^version\s*=\s*(\d+\.\d+)' } | Select-Object -First 1
    if ($verLine -match '(\d+\.\d+)') { return $matches[1] }
  }
  $py = Join-Path $EnvRoot 'Scripts\python.exe'
  if (Test-Path -LiteralPath $py) {
    try {
      $out = (& $py --version 2>&1) | Out-String
      if ($out -match '(\d+\.\d+)') { return $matches[1] }
    } catch {}
  }
  return ''
}

Write-Log "Log file: $LogFile" 'Gray'

# 1. Warn about running processes that can lock models, ComfyUI, or venv files.
$busyProcs = Get-Process -Name 'llama-server', 'python', 'python3', 'node' -ErrorAction SilentlyContinue
if ($busyProcs) {
  Write-Host ''
  Write-Log 'WARNING: Running processes detected that may lock files:' 'Yellow'
  $busyProcs | Select-Object -Unique ProcessName, Id | ForEach-Object {
    Write-Log "  - $($_.ProcessName) (PID $($_.Id))" 'Yellow'
  }
  $cont = Read-Host 'Close JinkyGen AI / ComfyUI / Forge / TripoSR first. Type CONTINUE to proceed (or Enter to cancel)'
  if ($cont -ne 'CONTINUE') {
    Write-Log 'Cancelled by user so running apps can be closed first.' 'Yellow'
    exit 0
  }
}

# 2. Scan shared items inside C:\Gina_AI (if source still exists).
$hasSource = Test-Path -LiteralPath $SourceRoot
$sharedItems = @(
  @{ Rel = 'models\llm';                            Type = 'dir';  Label = 'Local LLM weights (.gguf)' }
  @{ Rel = 'models\audio';                          Type = 'dir';  Label = 'Audio models (ACE-Step / MusicGen / Demucs)' }
  @{ Rel = 'models\voice';                          Type = 'dir';  Label = 'Voice weights (Kokoro / Whisper)' }
  @{ Rel = 'models\tts';                            Type = 'dir';  Label = 'TTS voice cache (Bark / XTTS)' }
  @{ Rel = 'models\huggingface';                    Type = 'dir';  Label = 'Hugging Face cache (if stored in Gina_AI)' }
  @{ Rel = 'tools\llama.cpp';                       Type = 'dir';  Label = 'llama.cpp runtime (llama-server.exe)' }
  @{ Rel = 'tools\ffmpeg';                          Type = 'dir';  Label = 'FFmpeg / FFprobe (if stored in Gina_AI)' }
  @{ Rel = 'ffmpeg';                                Type = 'dir';  Label = 'FFmpeg / FFprobe (root install, if present)' }
  @{ Rel = 'ComfyUI_windows_portable';              Type = 'dir';  Label = 'ComfyUI portable (Python 3.13 kept self-contained)' }
  @{ Rel = 'ComfyUI';                               Type = 'dir';  Label = 'ComfyUI (non-portable install)' }
  @{ Rel = 'third_party\ACE-Step-1.5';              Type = 'dir';  Label = 'ACE-Step 1.5 (torch 2.7.1+cu128 venv kept intact)' }
  @{ Rel = 'third_party\TripoSR';                   Type = 'dir';  Label = 'TripoSR image-to-3D (if stored in Gina_AI)' }
  @{ Rel = 'TripoSR';                               Type = 'dir';  Label = 'TripoSR image-to-3D (root install, if present)' }
  @{ Rel = 'Start_ComfyUI.bat';                     Type = 'file'; Label = 'ComfyUI launcher script' }
  @{ Rel = 'scripts\Start_ACEStep_Singing_API.bat'; Type = 'file'; Label = 'ACE-Step launcher script' }
)

$foundItems = @()
$totalBytes = [int64]0

if ($hasSource) {
  Write-Host ''
  Write-Log "Scanning shared items inside $SourceRoot ..." 'Cyan'
  foreach ($item in $sharedItems) {
    $srcPath = Join-Path $SourceRoot $item.Rel
    if (Test-Path -LiteralPath $srcPath) {
      $bytes = if ($item.Type -eq 'dir') { Get-DirBytes $srcPath } else { [int64](Get-Item -LiteralPath $srcPath).Length }
      $totalBytes += $bytes
      $gb = [math]::Round($bytes / 1GB, 2)
      Write-Log ("  [FOUND] {0,-42} {1,6:N2} GB  ({2})" -f $item.Rel, $gb, $item.Label) 'Green'
      $foundItems += [pscustomobject]@{ Rel = $item.Rel; Type = $item.Type; Label = $item.Label; Src = $srcPath; Dst = (Join-Path $DestRoot $item.Rel); Bytes = $bytes }
    } else {
      Write-Log ("  [SKIP ] {0,-42} (not found)" -f $item.Rel) 'DarkGray'
    }
  }
} else {
  Write-Log "Source $SourceRoot not found; skipping Gina_AI transfers (space optimizer can still run)." 'Yellow'
}

$gEnvSrc = Join-Path $SourceRoot 'g_env'
$gEnvDst = Join-Path $DestRoot 'g_env'
$gEnvSrcIsJunction = Test-IsReparsePoint $gEnvSrc
$hasGEnvSrc = $hasSource -and (Test-Path -LiteralPath $gEnvSrc) -and (-not $gEnvSrcIsJunction)
$hasGEnvDst = Test-Path -LiteralPath $gEnvDst
$gEnvBytes = if ($hasGEnvSrc) { Get-DirBytes $gEnvSrc } else { [int64]0 }
if ($hasGEnvSrc) {
  Write-Log ("  [GENV ] {0,-42} {1,6:N2} GB  (Python 3.12 shared base environment)" -f 'g_env', ([math]::Round($gEnvBytes / 1GB, 2))) 'Yellow'
} elseif ($gEnvSrcIsJunction) {
  Write-Log '  [GENV ] C:\Gina_AI\g_env is already a junction pointing to its destination.' 'Green'
}

$pipCacheDir = Join-Path $env:LOCALAPPDATA 'pip\cache'
$pipCacheBytes = if (Test-Path -LiteralPath $pipCacheDir) { Get-DirBytes $pipCacheDir } else { [int64]0 }
$pipCacheGB = [math]::Round($pipCacheBytes / 1GB, 2)

$tripoVenv = Join-Path $DestRoot 'triposr-runtime\venv'
$hasTripoVenv = Test-Path -LiteralPath (Join-Path $tripoVenv 'Lib\site-packages')

$driveRoot = [System.IO.Path]::GetPathRoot($DestRoot)
$driveInfo = Get-PSDrive -Name $driveRoot.TrimEnd('\').TrimEnd(':') -ErrorAction SilentlyContinue
$freeBytes = if ($driveInfo) { [int64]$driveInfo.Free } else { [int64]0 }
$freeGB = [math]::Round($freeBytes / 1GB, 2)

Write-Host ''
Write-Log ("Relocatable shared items : {0:N2} GB" -f ($totalBytes / 1GB)) 'Cyan'
Write-Log ("pip download cache       : {0:N2} GB  ($pipCacheDir)" -f $pipCacheGB) 'Cyan'
Write-Log ("Free space on $driveRoot      : {0:N2} GB" -f $freeGB) 'Cyan'
if ($hasTripoVenv) {
  Write-Log ("TripoSR venv detected    : $tripoVenv (eligible for torch hardlink dedup against g_env)" ) 'Cyan'
}

# 3. Choose mode.
Write-Host ''
Write-Host 'Choose mode:' -ForegroundColor White
Write-Host '  [D] Dry run ONLY (previews transfers, pip cache savings, and TripoSR hardlink savings)'
Write-Host '  [M] Move + optimize space (RECOMMENDED for low disk space - moves via robocopy /MOVE)'
Write-Host '  [C] Copy + optimize space (keeps originals in C:\Gina_AI as backup)'
$modeChoice = (Read-Host 'Select [D / M / C] (default D)').Trim().ToUpper()
if ([string]::IsNullOrEmpty($modeChoice)) { $modeChoice = 'D' }
if ($modeChoice -notin @('D', 'M', 'C')) {
  Write-Log "Invalid mode '$modeChoice'. Aborting." 'Red'
  exit 1
}

if ($modeChoice -eq 'M') {
  Write-Host ''
  Write-Host 'CONFIRM: Move mode transfers files from C:\Gina_AI -> C:\JinkyGen-AI via robocopy /MOVE' -ForegroundColor Yellow
  Write-Host '         (no 2x space needed on C:; originals are removed only after verified copy).' -ForegroundColor Yellow
  $confirmMove = Read-Host 'Type MOVE in capitals to confirm (anything else cancels)'
  if ($confirmMove -ne 'MOVE') {
    Write-Log 'Move cancelled by user.' 'Yellow'
    exit 0
  }
}

# 4. Ask about the 3 space-saving actions (all safe defaults).
$purgePip = $false
if ($pipCacheBytes -gt 0) {
  Write-Host ''
  $ansPip = (Read-Host ("Purge leftover pip download cache ({0:N2} GB, zero risk to installed tools)? [Y / N] (default Y)" -f $pipCacheGB)).Trim().ToUpper()
  if ($ansPip -ne 'N') { $purgePip = $true }
}

$gEnvAction = 'SKIP'
if ($hasGEnvSrc) {
  Write-Host ''
  Write-Host 'How should g_env (shared Python 3.12 base, torch 2.6.0+cu124) be handled?' -ForegroundColor White
  Write-Host '  [J] Move/copy to C:\JinkyGen-AI\g_env + leave NTFS junction at C:\Gina_AI\g_env (RECOMMENDED)'
  Write-Host '      -> All GBs live inside C:\JinkyGen-AI\g_env AND old pip.exe/uvicorn.exe shims keep working.'
  Write-Host '  [K] Keep g_env at C:\Gina_AI\g_env only'
  $ansG = (Read-Host 'Select [J / K] (default J)').Trim().ToUpper()
  $gEnvAction = if ($ansG -eq 'K') { 'KEEP' } else { 'JUNCTION' }
}

$dedupTripo = $false
if ($hasTripoVenv -and ($hasGEnvDst -or ($hasGEnvSrc -and $gEnvAction -eq 'JUNCTION'))) {
  Write-Host ''
  Write-Host 'TripoSR venv deduplication against g_env (BOTH are Python 3.12 + torch 2.6.0+cu124):' -ForegroundColor White
  Write-Host '  Uses SHA-256 verified NTFS hardlinks so identical torch/torchvision files are stored ONCE'
  Write-Host '  on disk (~4.4 GB freed) while keeping TripoSR numpy 2.5.5 / transformers 5.27.1 untouched!'
  $ansT = (Read-Host 'Run byte-identical hardlink deduplication for triposr-runtime\venv? [Y / N] (default Y)').Trim().ToUpper()
  if ($ansT -ne 'N') { $dedupTripo = $true }
}

# Quick disk-space check for Copy mode.
$neededBytes = if ($modeChoice -eq 'C') { $totalBytes + $(if ($gEnvAction -eq 'JUNCTION') { $gEnvBytes } else { 0 }) } else { 0 }
if ($modeChoice -eq 'C' -and $freeBytes -gt 0 -and $freeBytes -lt ($neededBytes + 2GB)) {
  Write-Log ("ERROR: Not enough free space on $driveRoot for Copy mode (need ~{0:N2} GB incl. 2 GB buffer, have {1:N2} GB). Use [M] Move instead." -f (($neededBytes + 2GB) / 1GB), $freeGB) 'Red'
  exit 1
}

# STEP A: Purge pip cache FIRST in Move/Copy mode so there is maximum breathing room immediately.
if ($purgePip) {
  Write-Host ''
  if ($modeChoice -eq 'D') {
    Write-Log ("[DRY] Would purge pip download cache: $pipCacheDir (frees {0:N2} GB)" -f $pipCacheGB) 'Cyan'
  } else {
    Write-Log ("Purging pip download cache: $pipCacheDir ({0:N2} GB)..." -f $pipCacheGB) 'Cyan'
    Remove-Item -LiteralPath $pipCacheDir -Recurse -Force -ErrorAction SilentlyContinue
    $afterBytes = if (Test-Path -LiteralPath $pipCacheDir) { Get-DirBytes $pipCacheDir } else { [int64]0 }
    Write-Log ("[OK] Freed {0:N2} GB from pip cache." -f (($pipCacheBytes - $afterBytes) / 1GB)) 'Green'
  }
}

# Helper: safe robocopy transfer (pipes output via Add-Content so spaces never break /LOG+:).
function Invoke-SafeTransfer {
  param([string]$Src, [string]$Dst, [string]$Type, [string]$Label)
  if ($modeChoice -eq 'D') {
    Write-Log "[DRY] Would transfer $Src -> $Dst" 'Cyan'
    return $true
  }
  if ($Type -eq 'dir') {
    New-Item -ItemType Directory -Force -Path $Dst | Out-Null
    $rcArgs = @($Src, $Dst, '/E', '/COPY:DAT', '/R:2', '/W:2', '/NP', '/NFL', '/NDL')
    if ($modeChoice -eq 'M') { $rcArgs += '/MOVE' }
    Write-Log "Transferring folder ($Label): $Src -> $Dst" 'Cyan'
    & robocopy @rcArgs | Add-Content -LiteralPath $LogFile -Encoding UTF8
    $code = $LASTEXITCODE
    if ($code -ge 8) {
      Write-Log "[ERROR] robocopy failed (exit code $code) for $Src" 'Red'
      return $false
    }
    Write-Log "[OK] Finished ($code): $Dst" 'Green'
    return $true
  } else {
    $parent = Split-Path -Parent $Dst
    New-Item -ItemType Directory -Force -Path $parent | Out-Null
    $srcDir = Split-Path -Parent $Src
    $fileName = Split-Path -Leaf $Src
    $rcArgs = @($srcDir, $parent, $fileName, '/COPY:DAT', '/R:2', '/W:2', '/NP')
    if ($modeChoice -eq 'M') { $rcArgs += '/MOV' }
    Write-Log "Transferring file ($Label): $Src -> $Dst" 'Cyan'
    & robocopy @rcArgs | Add-Content -LiteralPath $LogFile -Encoding UTF8
    $code = $LASTEXITCODE
    if ($code -ge 8) {
      Write-Log "[ERROR] robocopy failed (exit code $code) for $Src" 'Red'
      return $false
    }
    Write-Log "[OK] Finished ($code): $Dst" 'Green'
    return $true
  }
}

# STEP B: Transfer shared folders/files from C:\Gina_AI -> C:\JinkyGen-AI.
$failed = 0
foreach ($item in $foundItems) {
  $ok = Invoke-SafeTransfer -Src $item.Src -Dst $item.Dst -Type $item.Type -Label $item.Label
  if (-not $ok) { $failed++ }
}

# STEP C: Move/Copy g_env -> C:\JinkyGen-AI\g_env + create NTFS junction at C:\Gina_AI\g_env.
$gEnvInDest = $hasGEnvDst
if ($hasGEnvSrc -and $gEnvAction -eq 'JUNCTION') {
  if ($modeChoice -eq 'D') {
    Write-Log "[DRY] Would transfer $gEnvSrc -> $gEnvDst and create junction $gEnvSrc -> $gEnvDst (if Move mode)" 'Cyan'
  } else {
    $ok = Invoke-SafeTransfer -Src $gEnvSrc -Dst $gEnvDst -Type 'dir' -Label 'Shared Python 3.12 base (g_env)'
    if (-not $ok) {
      $failed++
    } else {
      $gEnvInDest = $true
      # Only create junction at C:\Gina_AI\g_env if Move mode emptied/removed the source directory.
      if ($modeChoice -eq 'M') {
        $remaining = @(Get-ChildItem -LiteralPath $gEnvSrc -Force -ErrorAction SilentlyContinue)
        if ($remaining.Count -eq 0) {
          if (Test-Path -LiteralPath $gEnvSrc) {
            Remove-Item -LiteralPath $gEnvSrc -Force -ErrorAction SilentlyContinue
          }
          cmd /c "mklink /J `"$gEnvSrc`" `"$gEnvDst`"" | Add-Content -LiteralPath $LogFile -Encoding UTF8
          if (Test-IsReparsePoint $gEnvSrc) {
            Write-Log "[OK] Created NTFS junction: $gEnvSrc -> $gEnvDst (old shims keep working, 0 extra bytes)." 'Green'
          } else {
            Write-Log "[WARN] Could not create junction at $gEnvSrc. Use $gEnvDst\Scripts\python.exe -m pip." 'Yellow'
          }
        } else {
          Write-Log "[WARN] Some files remained inside $gEnvSrc; skipped junction creation. Check log." 'Yellow'
        }
      } else {
        Write-Log '[INFO] Copy mode kept original C:\Gina_AI\g_env intact (no junction needed).' 'Gray'
      }
    }
  }
}

if ($failed -gt 0) {
  Write-Log "[ABORT] $failed transfer(s) failed. Skipping deduplication and address updates until errors are fixed." 'Red'
  exit 2
}

# STEP D: Safe SHA-256 NTFS hardlink deduplication of triposr-runtime\venv against g_env.
$savedDedupBytes = [int64]0
$linkedFiles = 0
$alreadyLinked = 0

if ($dedupTripo) {
  $refGEnv = if (Test-Path -LiteralPath (Join-Path $gEnvDst 'Lib\site-packages')) { $gEnvDst } else { $gEnvSrc }
  $refSp   = Join-Path $refGEnv 'Lib\site-packages'
  $tripoSp = Join-Path $tripoVenv 'Lib\site-packages'

  Write-Host ''
  Write-Log "Comparing triposr-runtime\venv against $refGEnv for SHA-256 identical files..." 'Cyan'

  $refDrive   = [System.IO.Path]::GetPathRoot($refSp)
  $tripoDrive = [System.IO.Path]::GetPathRoot($tripoSp)
  $refVer     = Get-PythonMinorTag $refGEnv
  $tripoVer   = Get-PythonMinorTag $tripoVenv

  if ($refDrive -ne $tripoDrive) {
    Write-Log "[SKIP] Hardlinks require the same NTFS drive ($refDrive vs $tripoDrive)." 'Yellow'
  } elseif ($refVer -and $tripoVer -and ($refVer -ne $tripoVer)) {
    Write-Log "[SKIP] Python minor version mismatch (g_env=$refVer vs triposr=$tripoVer)." 'Yellow'
  } else {
    $minBytes = [int64]65536  # Only deduplicate files >= 64 KB (captures torch/CUDA DLLs & libs quickly)
    $tripoFiles = Get-ChildItem -LiteralPath $tripoSp -Recurse -File -Force -ErrorAction SilentlyContinue | Where-Object { $_.Length -ge $minBytes }
    foreach ($tf in $tripoFiles) {
      $rel = $tf.FullName.Substring($tripoSp.Length).TrimStart('\')
      $rfPath = Join-Path $refSp $rel
      if (-not (Test-Path -LiteralPath $rfPath)) { continue }
      $rf = Get-Item -LiteralPath $rfPath -Force -ErrorAction SilentlyContinue
      if (-not $rf -or ($rf.Length -ne $tf.Length)) { continue }

      # Skip if already hardlinked to the exact same inode.
      $hlOut = (& fsutil hardlink list "$($tf.FullName)" 2>$null) | Out-String
      $rfNoDrive = $rf.FullName.Substring(2)
      if ($hlOut -and ($hlOut.ToLower().Contains($rfNoDrive.ToLower()))) {
        $alreadyLinked++
        continue
      }

      # Require identical SHA-256 hash before linking.
      $h1 = (Get-FileHash -LiteralPath $tf.FullName -Algorithm SHA256).Hash
      $h2 = (Get-FileHash -LiteralPath $rf.FullName -Algorithm SHA256).Hash
      if ($h1 -ne $h2) { continue }

      if ($modeChoice -eq 'D') {
        $savedDedupBytes += $tf.Length
        $linkedFiles++
      } else {
        $tmpBak = $tf.FullName + '.jinky_hl_tmp'
        try {
          if (Test-Path -LiteralPath $tmpBak) { Remove-Item -LiteralPath $tmpBak -Force }
          Rename-Item -LiteralPath $tf.FullName -NewName (Split-Path -Leaf $tmpBak) -Force
          New-Item -ItemType HardLink -Path $tf.FullName -Target $rf.FullName | Out-Null
          Remove-Item -LiteralPath $tmpBak -Force
          $savedDedupBytes += $tf.Length
          $linkedFiles++
        } catch {
          if ((Test-Path -LiteralPath $tmpBak) -and (-not (Test-Path -LiteralPath $tf.FullName))) {
            Rename-Item -LiteralPath $tmpBak -NewName (Split-Path -Leaf $tf.FullName) -Force
          }
          Write-Log "[WARN] Skipped hardlink for $rel : $($_.Exception.Message)" 'Yellow'
        }
      }
    }

    $savedGB = [math]::Round($savedDedupBytes / 1GB, 2)
    if ($modeChoice -eq 'D') {
      Write-Log ("[DRY] Would hardlink $linkedFiles byte-identical file(s) -> saves {0:N2} GB (already linked: $alreadyLinked)." -f $savedGB) 'Green'
    } else {
      Write-Log ("[OK] Hardlinked $linkedFiles byte-identical file(s) -> freed {0:N2} GB (already linked: $alreadyLinked)." -f $savedGB) 'Green'
    }
  }
}

# STEP E: Update hardcoded C:\Gina_AI addresses in explicit runtime text files (backups first).
$keepGEnvAtOld = ($hasGEnvSrc -and $gEnvAction -eq 'KEEP') -or ((-not $gEnvInDest) -and (Test-Path -LiteralPath $gEnvSrc))
$textTargets = @(
  'server.ts'
  'server\services\voice-generator-services.ts'
  'server\services\gif-story-services.ts'
  'server\services\music-studio-services.ts'
  'src\utils\videoStudioPresets.ts'
  'src\data\toolArmoryCatalog.ts'
  'gif-story-maker\frontend\src\components\GifStoryServicesToolbar.tsx'
  'tools\jinky_voice_chat.py'
  'scripts\Start_ComfyUI_Wan_Reference.bat'
  'Start_ComfyUI.bat'
  'scripts\Start_ACEStep_Singing_API.bat'
)

$escapedSrc = $SourceRoot.Replace('\', '\\')
$escapedDst = $DestRoot.Replace('\', '\\')
$fwdSrc     = $SourceRoot.Replace('\', '/')
$fwdDst     = $DestRoot.Replace('\', '/')

Write-Host ''
Write-Log 'Updating hardcoded C:\Gina_AI addresses in runtime text files...' 'Cyan'

$editedFiles = 0
foreach ($rel in $textTargets) {
  $fullPath = Join-Path $DestRoot $rel
  if (-not (Test-Path -LiteralPath $fullPath)) { continue }
  $raw = Get-Content -LiteralPath $fullPath -Raw -Encoding UTF8
  if ($raw -notmatch 'Gina_AI') { continue }

  $lines = $raw -split "(\r?\n)"
  $updated = New-Object System.Text.StringBuilder
  $fileChanged = $false

  for ($i = 0; $i -lt $lines.Length; $i++) {
    $seg = $lines[$i]
    if ($i % 2 -eq 1) {
      [void]$updated.Append($seg)
      continue
    }
    $newLine = $seg
    if ($keepGEnvAtOld -and ($seg -match 'g_env')) {
      $newLine = $seg
    } elseif ($seg -match 'never modifies Gina_AI') {
      $newLine = $seg
    } else {
      $newLine = $newLine.Replace($escapedSrc, $escapedDst)
      $newLine = $newLine.Replace($SourceRoot, $DestRoot)
      $newLine = $newLine.Replace($fwdSrc, $fwdDst)
    }
    if ($newLine -ne $seg) { $fileChanged = $true }
    [void]$updated.Append($newLine)
  }

  if ($fileChanged) {
    if ($modeChoice -eq 'D') {
      Write-Log "[DRY] Would update addresses in: $rel" 'Cyan'
    } else {
      $bakTarget = Join-Path $BackupDir $rel
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $bakTarget) | Out-Null
      Copy-Item -LiteralPath $fullPath -Destination $bakTarget -Force
      Set-Content -LiteralPath $fullPath -Value $updated.ToString() -Encoding UTF8 -NoNewline
      Write-Log "[OK] Updated addresses in: $rel (backup saved)" 'Green'
    }
    $editedFiles++
  }
}

# STEP F: Update C:\JinkyGen-AI\.env (defaults compatible Python 3.12 tools to g_env).
$envPath = Join-Path $DestRoot '.env'
$desiredEnv = [ordered]@{
  'GINA_ROOT' = $DestRoot
}

$llamaExe = Join-Path $DestRoot 'tools\llama.cpp\llama-server.exe'
if ((Test-Path -LiteralPath $llamaExe) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'tools\llama.cpp\llama-server.exe'))) {
  $desiredEnv['JINKY_LLAMA_SERVER_PATH'] = $llamaExe
}

$qwenModel = Join-Path $DestRoot 'models\llm\qwen2.5-coder-7b-instruct-q5_k_m.gguf'
$huihuiModel = Join-Path $DestRoot 'models\llm\Huihui-Qwen3-8B-abliterated-v2.i1-Q4_K_M.gguf'
if ((Test-Path -LiteralPath $qwenModel) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\llm\qwen2.5-coder-7b-instruct-q5_k_m.gguf'))) {
  $desiredEnv['JINKY_MODEL_PATH'] = $qwenModel
} elseif ((Test-Path -LiteralPath $huihuiModel) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\llm\Huihui-Qwen3-8B-abliterated-v2.i1-Q4_K_M.gguf'))) {
  $desiredEnv['JINKY_MODEL_PATH'] = $huihuiModel
}

$comfyPortable = Join-Path $DestRoot 'ComfyUI_windows_portable\ComfyUI'
$comfyPlain    = Join-Path $DestRoot 'ComfyUI'
if ((Test-Path -LiteralPath $comfyPortable) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'ComfyUI_windows_portable\ComfyUI'))) {
  $desiredEnv['COMFYUI_DIR'] = $comfyPortable
  $desiredEnv['GINA_COMFYUI_DIR'] = $comfyPortable
} elseif ((Test-Path -LiteralPath $comfyPlain) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'ComfyUI'))) {
  $desiredEnv['COMFYUI_DIR'] = $comfyPlain
  $desiredEnv['GINA_COMFYUI_DIR'] = $comfyPlain
}

if ((Test-Path -LiteralPath (Join-Path $DestRoot 'Start_ComfyUI.bat')) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'Start_ComfyUI.bat'))) {
  $desiredEnv['GINA_COMFYUI_START_BAT'] = Join-Path $DestRoot 'Start_ComfyUI.bat'
}

if ((Test-Path -LiteralPath (Join-Path $DestRoot 'third_party\ACE-Step-1.5')) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'third_party\ACE-Step-1.5'))) {
  $desiredEnv['ACESTEP_ROOT'] = Join-Path $DestRoot 'third_party\ACE-Step-1.5'
}

if ((Test-Path -LiteralPath (Join-Path $DestRoot 'scripts\Start_ACEStep_Singing_API.bat')) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'scripts\Start_ACEStep_Singing_API.bat'))) {
  $desiredEnv['ACESTEP_START_SCRIPT'] = Join-Path $DestRoot 'scripts\Start_ACEStep_Singing_API.bat'
}

if ((Test-Path -LiteralPath (Join-Path $DestRoot 'models\audio')) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\audio'))) {
  $desiredEnv['MUSIC_STUDIO_MODELS_DIR'] = Join-Path $DestRoot 'models\audio'
}

if ($gEnvInDest -or $hasGEnvSrc) {
  $gEnvPy = if ($keepGEnvAtOld) { Join-Path $gEnvSrc 'Scripts\python.exe' } else { Join-Path $gEnvDst 'Scripts\python.exe' }
  $desiredEnv['PYTHON_BIN']             = $gEnvPy
  $desiredEnv['JINKY_VOICE_PYTHON']     = $gEnvPy
  $desiredEnv['VOICE_GENERATOR_PYTHON'] = $gEnvPy
  $desiredEnv['MUSIC_STUDIO_PYTHON']    = $gEnvPy
  $desiredEnv['GIF_STORY_PYTHON']       = $gEnvPy
}

foreach ($ffCandidate in @('tools\ffmpeg\bin', 'tools\ffmpeg', 'ffmpeg\bin', 'ffmpeg')) {
  $dstFf = Join-Path $DestRoot "$ffCandidate\ffmpeg.exe"
  $srcFf = Join-Path $SourceRoot "$ffCandidate\ffmpeg.exe"
  if ((Test-Path -LiteralPath $dstFf) -or (Test-Path -LiteralPath $srcFf)) {
    $desiredEnv['FFMPEG_BIN'] = $dstFf
    $desiredEnv['FFMPEG_HOME'] = Join-Path $DestRoot $ffCandidate
    $dstFp = Join-Path $DestRoot "$ffCandidate\ffprobe.exe"
    $srcFp = Join-Path $SourceRoot "$ffCandidate\ffprobe.exe"
    if ((Test-Path -LiteralPath $dstFp) -or (Test-Path -LiteralPath $srcFp)) {
      $desiredEnv['FFPROBE_BIN'] = $dstFp
      $desiredEnv['FFPROBE_PATH'] = $dstFp
    }
    break
  }
}

foreach ($tripoRel in @('third_party\TripoSR', 'TripoSR')) {
  if ((Test-Path -LiteralPath (Join-Path $DestRoot $tripoRel)) -or (Test-Path -LiteralPath (Join-Path $SourceRoot $tripoRel))) {
    $desiredEnv['TRIPOSR_DIR'] = Join-Path $DestRoot $tripoRel
    break
  }
}

if ((Test-Path -LiteralPath (Join-Path $DestRoot 'models\tts')) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\tts'))) {
  $desiredEnv['TTS_HOME'] = Join-Path $DestRoot 'models\tts'
  $desiredEnv['VOICE_GENERATOR_TTS_HOME'] = Join-Path $DestRoot 'models\tts'
}

if ((Test-Path -LiteralPath (Join-Path $DestRoot 'models\huggingface')) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\huggingface'))) {
  $desiredEnv['HF_HOME'] = Join-Path $DestRoot 'models\huggingface'
}

$kokoroOnnx = Join-Path $DestRoot 'models\voice\kokoro-v1.0.onnx'
$kokoroBin  = Join-Path $DestRoot 'models\voice\voices-v1.0.bin'
if ((Test-Path -LiteralPath $kokoroOnnx) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\voice\kokoro-v1.0.onnx'))) {
  $desiredEnv['KOKORO_MODEL_PATH'] = $kokoroOnnx
}
if ((Test-Path -LiteralPath $kokoroBin) -or (Test-Path -LiteralPath (Join-Path $SourceRoot 'models\voice\voices-v1.0.bin'))) {
  $desiredEnv['KOKORO_VOICES_PATH'] = $kokoroBin
}

if ($modeChoice -eq 'D') {
  Write-Log '[DRY] Would update .env with:' 'Cyan'
  foreach ($k in $desiredEnv.Keys) { Write-Log "      $k=$($desiredEnv[$k])" 'Cyan' }
} else {
  $envLines = @()
  if (Test-Path -LiteralPath $envPath) {
    New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
    Copy-Item -LiteralPath $envPath -Destination (Join-Path $BackupDir '.env.bak') -Force
    $envLines = @(Get-Content -LiteralPath $envPath -Encoding UTF8)
  } elseif (Test-Path -LiteralPath (Join-Path $DestRoot '.env.example')) {
    $envLines = @(Get-Content -LiteralPath (Join-Path $DestRoot '.env.example') -Encoding UTF8)
  }

  $seen = @{}
  $outEnv = @()
  foreach ($line in $envLines) {
    if ($line -match '^([A-Z0-9_]+)=(.*)$') {
      $key = $matches[1]
      if ($desiredEnv.Contains($key)) {
        $outEnv += "$key=$($desiredEnv[$key])"
        $seen[$key] = $true
        continue
      }
    }
    $outEnv += $line
  }
  foreach ($k in $desiredEnv.Keys) {
    if (-not $seen.ContainsKey($k)) {
      $outEnv += "$k=$($desiredEnv[$k])"
    }
  }
  Set-Content -LiteralPath $envPath -Value $outEnv -Encoding UTF8
  Write-Log "[OK] Updated .env ($($desiredEnv.Count) entries; backup saved)." 'Green'
}

Write-Host ''
Write-Host '============================================================================' -ForegroundColor Green
$estPip = if ($purgePip) { $pipCacheGB } else { 0 }
$estDedup = [math]::Round($savedDedupBytes / 1GB, 2)
$estTotal = [math]::Round($estPip + $estDedup, 2)
if ($modeChoice -eq 'D') {
  Write-Log ("DRY RUN COMPLETE - Estimated disk space freed: ~{0:N2} GB (pip: {1:N2} GB + hardlinks: {2:N2} GB)." -f $estTotal, $estPip, $estDedup) 'Green'
  Write-Log 'Nothing was moved, deleted, linked, or edited.' 'Green'
} else {
  Write-Log ("ALL DONE - Freed ~{0:N2} GB (pip: {1:N2} GB + hardlinks: {2:N2} GB); updated $editedFiles file(s) + .env." -f $estTotal, $estPip, $estDedup) 'Green'
  Write-Log "Backups saved at: $BackupDir" 'Gray'
  Write-Host ''
  Write-Host 'Future compatible Python 3.12 pip installs:' -ForegroundColor White
  Write-Host "  Use: $DestRoot\g_env\Scripts\python.exe -m pip install <package>" -ForegroundColor Cyan
  Write-Host '  (Keep numpy<2 inside g_env so existing numpy 1.26.4 packages stay happy.)' -ForegroundColor Gray
  Write-Host ''
  Write-Host 'Untouched (kept separate so nothing breaks):' -ForegroundColor Gray
  Write-Host '  - forge-webui\venv (torch 2.3.1+cu121, 101 conflicts with g_env)' -ForegroundColor DarkGray
  Write-Host '  - ACE-Step-1.5\.venv (torch 2.7.1+cu128)' -ForegroundColor DarkGray
  Write-Host '  - ComfyUI python_embeded (Python 3.13)' -ForegroundColor DarkGray
  Write-Host '  - GPU Memory Cleaner\.venv (Python 3.14)' -ForegroundColor DarkGray
  Write-Host ''
  Write-Host "Launch JinkyGen AI with: $DestRoot\Start-JinkyGen-AI.bat" -ForegroundColor White
}
Write-Host "Full log: $LogFile" -ForegroundColor Gray
Write-Host '============================================================================' -ForegroundColor Green
exit 0
