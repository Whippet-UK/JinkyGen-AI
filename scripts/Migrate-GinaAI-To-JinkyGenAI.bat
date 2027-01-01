@echo off
setlocal EnableExtensions
title JinkyGen AI - Migrate Shared Assets from C:\Gina_AI

REM Single-file migration helper: moves or copies shared models/tools/ComfyUI/ACE-Step
REM from C:\Gina_AI into C:\JinkyGen-AI, updates .env and hardcoded text addresses,
REM creates backups before editing any file, and writes a full log under logs\.

set "SRC=C:\Gina_AI"
set "DST=C:\JinkyGen-AI"
set "SCRIPT_SELF=%~f0"
set "PS_TEMP=%TEMP%\jinkygen-migrate-%RANDOM%%RANDOM%.ps1"

REM Allow overriding source/dest via arguments: Migrate-GinaAI-To-JinkyGenAI.bat "C:\Gina_AI" "C:\JinkyGen-AI"
if not "%~1"=="" set "SRC=%~1"
if not "%~2"=="" set "DST=%~2"

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] PowerShell was not found on this PC.
  pause
  exit /b 1
)

REM Extract embedded PowerShell payload below the marker line into a temp file.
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
  echo [INFO] Migration finished with exit code %EXIT_CODE%. Check the log file shown above.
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
Write-Host '  JinkyGen AI - Migrate Shared Assets from C:\Gina_AI -> C:\JinkyGen-AI' -ForegroundColor Cyan
Write-Host '============================================================================' -ForegroundColor Cyan
Write-Host "  Source      : $SourceRoot"
Write-Host "  Destination : $DestRoot"
Write-Host ''

if (-not (Test-Path -LiteralPath $SourceRoot)) {
  Write-Host "[ERROR] Source folder not found: $SourceRoot" -ForegroundColor Red
  exit 1
}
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

Write-Log "Log file: $LogFile" 'Gray'

# 1. Warn about processes that can lock models, ComfyUI, or node/python files.
$busyProcs = Get-Process -Name 'llama-server', 'python', 'python3', 'node' -ErrorAction SilentlyContinue
if ($busyProcs) {
  Write-Host ''
  Write-Log 'WARNING: Running processes detected that may lock files:' 'Yellow'
  $busyProcs | Select-Object -Unique ProcessName, Id | ForEach-Object {
    Write-Log "  - $($_.ProcessName) (PID $($_.Id))" 'Yellow'
  }
  $cont = Read-Host 'Close JinkyGen AI / ComfyUI / Forge first. Type CONTINUE to proceed anyway (or Enter to cancel)'
  if ($cont -ne 'CONTINUE') {
    Write-Log 'Cancelled by user so running apps can be closed first.' 'Yellow'
    exit 0
  }
}

# 2. Shared relocatable items between Gina_AI and JinkyGen AI.
$sharedItems = @(
  @{ Rel = 'models\llm';                            Type = 'dir';  Label = 'Local LLM weights (.gguf)' }
  @{ Rel = 'models\audio';                          Type = 'dir';  Label = 'Audio models (ACE-Step / MusicGen / Demucs)' }
  @{ Rel = 'models\voice';                          Type = 'dir';  Label = 'Voice weights (Kokoro / Whisper)' }
  @{ Rel = 'models\tts';                            Type = 'dir';  Label = 'TTS voice cache (Bark / XTTS)' }
  @{ Rel = 'models\huggingface';                    Type = 'dir';  Label = 'Hugging Face cache (if stored in Gina_AI)' }
  @{ Rel = 'tools\llama.cpp';                       Type = 'dir';  Label = 'llama.cpp runtime (llama-server.exe)' }
  @{ Rel = 'tools\ffmpeg';                          Type = 'dir';  Label = 'FFmpeg / FFprobe (if stored in Gina_AI)' }
  @{ Rel = 'ffmpeg';                                Type = 'dir';  Label = 'FFmpeg / FFprobe (root install, if present)' }
  @{ Rel = 'ComfyUI_windows_portable';              Type = 'dir';  Label = 'ComfyUI portable + models + custom nodes' }
  @{ Rel = 'ComfyUI';                               Type = 'dir';  Label = 'ComfyUI (non-portable install)' }
  @{ Rel = 'third_party\ACE-Step-1.5';              Type = 'dir';  Label = 'ACE-Step 1.5 singing backend' }
  @{ Rel = 'third_party\TripoSR';                   Type = 'dir';  Label = 'TripoSR image-to-3D (if stored in Gina_AI)' }
  @{ Rel = 'TripoSR';                               Type = 'dir';  Label = 'TripoSR image-to-3D (root install, if present)' }
  @{ Rel = 'Start_ComfyUI.bat';                     Type = 'file'; Label = 'ComfyUI launcher script' }
  @{ Rel = 'scripts\Start_ACEStep_Singing_API.bat'; Type = 'file'; Label = 'ACE-Step launcher script' }
)

$foundItems = @()
$totalBytes = [int64]0

Write-Host ''
Write-Log 'Scanning shared items inside source folder...' 'Cyan'
foreach ($item in $sharedItems) {
  $srcPath = Join-Path $SourceRoot $item.Rel
  if (Test-Path -LiteralPath $srcPath) {
    $bytes = [int64]0
    if ($item.Type -eq 'dir') {
      $measure = Get-ChildItem -LiteralPath $srcPath -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
      if ($measure -and $measure.Sum) { $bytes = [int64]$measure.Sum }
    } else {
      $bytes = [int64](Get-Item -LiteralPath $srcPath).Length
    }
    $totalBytes += $bytes
    $gb = [math]::Round($bytes / 1GB, 2)
    Write-Log ("  [FOUND] {0,-42} {1,6:N2} GB  ({2})" -f $item.Rel, $gb, $item.Label) 'Green'
    $foundItems += [pscustomobject]@{ Rel = $item.Rel; Type = $item.Type; Label = $item.Label; Src = $srcPath; Dst = (Join-Path $DestRoot $item.Rel); Bytes = $bytes }
  } else {
    Write-Log ("  [SKIP ] {0,-42} (not found)" -f $item.Rel) 'DarkGray'
  }
}

$gEnvSrc = Join-Path $SourceRoot 'g_env'
$hasGEnv = Test-Path -LiteralPath $gEnvSrc
$gEnvBytes = [int64]0
if ($hasGEnv) {
  $m = Get-ChildItem -LiteralPath $gEnvSrc -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum
  if ($m -and $m.Sum) { $gEnvBytes = [int64]$m.Sum }
  Write-Log ("  [VENV ] {0,-42} {1,6:N2} GB  (Python virtual environment - see note below)" -f 'g_env', ([math]::Round($gEnvBytes / 1GB, 2))) 'Yellow'
}

$totalGB = [math]::Round($totalBytes / 1GB, 2)
$driveRoot = [System.IO.Path]::GetPathRoot($DestRoot)
$driveInfo = Get-PSDrive -Name $driveRoot.TrimEnd('\').TrimEnd(':') -ErrorAction SilentlyContinue
$freeBytes = if ($driveInfo) { [int64]$driveInfo.Free } else { [int64]0 }
$freeGB = [math]::Round($freeBytes / 1GB, 2)

Write-Host ''
Write-Log "Relocatable total : $totalGB GB" 'Cyan'
Write-Log "Free on $driveRoot      : $freeGB GB" 'Cyan'

# 3. Choose mode.
Write-Host ''
Write-Host 'Choose migration mode:' -ForegroundColor White
Write-Host '  [D] Dry run ONLY (preview every copy & file edit; changes nothing)'
Write-Host '  [C] Copy + update addresses (RECOMMENDED - keeps C:\Gina_AI as safe backup)'
Write-Host '  [M] Move + update addresses (deletes source ONLY after verified robocopy)'
$modeChoice = (Read-Host 'Select [D / C / M] (default D)').Trim().ToUpper()
if ([string]::IsNullOrEmpty($modeChoice)) { $modeChoice = 'D' }
if ($modeChoice -notin @('D', 'C', 'M')) {
  Write-Log "Invalid mode '$modeChoice'. Aborting." 'Red'
  exit 1
}

if ($modeChoice -eq 'M') {
  Write-Host ''
  Write-Host 'WARNING: Move mode deletes transferred folders/files from C:\Gina_AI AFTER' -ForegroundColor Red
  Write-Host '         robocopy verifies each transfer. Other Gina_AI apps may stop working.' -ForegroundColor Red
  $confirmMove = Read-Host 'Type MOVE in capitals to confirm (anything else cancels)'
  if ($confirmMove -ne 'MOVE') {
    Write-Log 'Move cancelled by user.' 'Yellow'
    exit 0
  }
}

# 4. Ask how to handle g_env (Python venv).
$copyGEnv = $false
if ($hasGEnv) {
  Write-Host ''
  Write-Host 'IMPORTANT: Python virtual environments (g_env) embed their creation path inside' -ForegroundColor Yellow
  Write-Host '           Scripts\*.exe shims and pyvenv.cfg. Moving g_env from C:\Gina_AI to' -ForegroundColor Yellow
  Write-Host '           C:\JinkyGen-AI breaks pip.exe / uvicorn.exe launchers (python -m pip still works).' -ForegroundColor Yellow
  Write-Host '  [K] Keep g_env at C:\Gina_AI\g_env (RECOMMENDED - points .env to it cleanly)'
  Write-Host '  [C] Copy g_env anyway (updates pyvenv.cfg; use "python -m pip" not pip.exe)'
  $venvChoice = (Read-Host 'Select [K / C] (default K)').Trim().ToUpper()
  if ($venvChoice -eq 'C') { $copyGEnv = $true }
}

$neededBytes = $totalBytes + $(if ($copyGEnv) { $gEnvBytes } else { 0 })
if ($modeChoice -eq 'C' -and $freeBytes -gt 0 -and $freeBytes -lt ($neededBytes + 2GB)) {
  Write-Log ("ERROR: Not enough free disk space on $driveRoot (need ~{0:N2} GB incl. 2 GB buffer, have {1:N2} GB)." -f (($neededBytes + 2GB) / 1GB), $freeGB) 'Red'
  exit 1
}

# Helper: transfer a directory or file safely with robocopy.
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

# 5. Execute transfers.
$failed = 0
foreach ($item in $foundItems) {
  $ok = Invoke-SafeTransfer -Src $item.Src -Dst $item.Dst -Type $item.Type -Label $item.Label
  if (-not $ok) { $failed++ }
}

if ($hasGEnv -and $copyGEnv) {
  $gEnvDst = Join-Path $DestRoot 'g_env'
  $ok = Invoke-SafeTransfer -Src $gEnvSrc -Dst $gEnvDst -Type 'dir' -Label 'Python virtual environment'
  if (-not $ok) { $failed++ }
  elseif ($modeChoice -ne 'D') {
    $pyCfg = Join-Path $gEnvDst 'pyvenv.cfg'
    if (Test-Path -LiteralPath $pyCfg) {
      $cfgRaw = Get-Content -LiteralPath $pyCfg -Raw -Encoding UTF8
      $cfgNew = $cfgRaw.Replace($SourceRoot, $DestRoot)
      if ($cfgNew -ne $cfgRaw) {
        New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
        Copy-Item -LiteralPath $pyCfg -Destination (Join-Path $BackupDir 'g_env_pyvenv.cfg.bak') -Force
        Set-Content -LiteralPath $pyCfg -Value $cfgNew -Encoding UTF8 -NoNewline
        Write-Log '[OK] Updated g_env\pyvenv.cfg references.' 'Green'
      }
    }
  }
}

if ($failed -gt 0) {
  Write-Log "[ABORT] $failed transfer(s) failed. Skipping code/env address updates until errors are fixed." 'Red'
  exit 2
}

# 6. Update text files containing hardcoded C:\Gina_AI paths (backups created first).
#    Only explicit runtime text files are touched; NEVER binaries, docs/history, or .git.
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

  # If user chose to keep g_env in C:\Gina_AI, preserve lines specifically referencing g_env.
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
    if ((-not $copyGEnv) -and ($seg -match 'g_env')) {
      # Keep g_env pointing at C:\Gina_AI\g_env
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

# 7. Create or update C:\JinkyGen-AI\.env with exact paths (preserves all other keys).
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

if ($hasGEnv) {
  $gEnvPy = if ($copyGEnv) { Join-Path $DestRoot 'g_env\Scripts\python.exe' } else { Join-Path $SourceRoot 'g_env\Scripts\python.exe' }
  $desiredEnv['VOICE_GENERATOR_PYTHON'] = $gEnvPy
  $desiredEnv['MUSIC_STUDIO_PYTHON'] = $gEnvPy
  $desiredEnv['GIF_STORY_PYTHON'] = $gEnvPy
}

# Optional tools/caches if they happen to live inside C:\Gina_AI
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
  Write-Log "[OK] Updated .env ($($desiredEnv.Count) path entries configured; backup saved)." 'Green'
}

Write-Host ''
Write-Host '============================================================================' -ForegroundColor Green
if ($modeChoice -eq 'D') {
  Write-Log 'DRY RUN COMPLETE — nothing was copied, moved, or edited.' 'Green'
} else {
  Write-Log "MIGRATION COMPLETE — updated $editedFiles text file(s) and .env." 'Green'
  Write-Log "Backups saved at: $BackupDir" 'Gray'
  Write-Host ''
  Write-Host 'Next steps:' -ForegroundColor White
  Write-Host "  1. Close any old terminals and run: $DestRoot\Start-JinkyGen-AI.bat"
  Write-Host '  2. Test Jinky chat, ComfyUI/GIF Story, Render Studio, Voice Generator, and Music Studio.'
  if ($modeChoice -eq 'C') {
    Write-Host "  3. Only AFTER everything works, you may manually delete copied folders from $SourceRoot."
  }
  if ($hasGEnv -and (-not $copyGEnv)) {
    Write-Host "  Note: g_env was kept at $SourceRoot\g_env so pip/exe shims stay working." -ForegroundColor Yellow
  }
}
Write-Host "Full log: $LogFile" -ForegroundColor Gray
Write-Host '============================================================================' -ForegroundColor Green
exit 0
