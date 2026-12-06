# dsh-lock - DSH profile installer (Windows PowerShell 5.1 and PowerShell 7).
#
# Links this repository into a DSH profile:
#   * backs up the profile package.json once (package.json.dsh-lock.bak)
#   * sets dependencies["dsh-lock"] = "link:<repo path>"
#   * appends "dsh-lock" to dsh.profile.bundles when missing
#   * creates or refreshes the node_modules\dsh-lock junction to this repo
#
# Idempotent; never deletes user data. Run from anywhere:
#   powershell -ExecutionPolicy Bypass -File scripts\install-profile.ps1
#
# The DSH application must be fully restarted afterwards to load the bundle.
param(
  [string]$Profile = 'desktop',
  [string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $env:USERPROFILE '.dsh' }),
  [string]$PluginDir = '',
  [switch]$Restart,
  [switch]$WhatIf
)

$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$PluginName = 'dsh-lock'

function Say {
  param([string]$Message)
  Write-Host $Message
}

function Fail {
  param([string]$Message)
  Write-Host ('error: ' + $Message) -ForegroundColor Red
  exit 1
}

function Trim-Tail {
  param([string]$Path)
  return $Path.TrimEnd([char]92, [char]47)
}

function Resolve-ActualTarget {
  param([string]$Base, [string]$Target)
  if ([System.IO.Path]::IsPathRooted($Target)) {
    return [System.IO.Path]::GetFullPath($Target)
  }
  return [System.IO.Path]::GetFullPath((Join-Path $Base $Target))
}

function Get-LinkTarget {
  param($Item)
  if (-not $Item.PSObject.Properties['Target']) { return '' }
  $value = $Item.Target
  if ($value -is [array]) { $value = $value[0] }
  if ($null -eq $value) { return '' }
  return [string]$value
}

# --- locate plugin (repo root) and profile --------------------------------
if (-not $PluginDir) {
  $scriptDir = $PSScriptRoot
  if (-not $scriptDir) { $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
  $PluginDir = Split-Path -Parent $scriptDir
}
if (-not (Test-Path -LiteralPath $PluginDir -PathType Container)) {
  Fail "plugin directory not found: $PluginDir"
}
$PluginDir = (Get-Item -LiteralPath $PluginDir).FullName

$profileDir = Join-Path (Join-Path $DshHome 'profiles') $Profile
$manifestPath = Join-Path $profileDir 'package.json'
if (-not (Test-Path -LiteralPath $profileDir -PathType Container)) {
  Fail "DSH profile '$Profile' not found: $profileDir. Create it first, for example: dsh --profile $Profile --from-default-profile web"
}
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
  Fail "profile manifest not found: $manifestPath"
}

# --- validate the plugin manifest -----------------------------------------
$pluginManifestPath = Join-Path $PluginDir 'package.json'
try {
  $pluginManifest = Get-Content -LiteralPath $pluginManifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
  Fail "cannot parse plugin manifest $pluginManifestPath : $_"
}
if (-not $pluginManifest.name) {
  Fail "plugin manifest has no name: $pluginManifestPath"
}
$pluginName = [string]$pluginManifest.name
if ($pluginName -ne $PluginName) {
  Fail "expected plugin name '$PluginName' but found '$pluginName' in $pluginManifestPath"
}
$patchRel = ''
$dshBlock = $pluginManifest.dsh
$bundleBlock = $null
if ($dshBlock) { $bundleBlock = $dshBlock.bundle }
if ($bundleBlock -and $bundleBlock.patch) { $patchRel = [string]$bundleBlock.patch }
if (-not $patchRel) {
  Fail "plugin manifest has no dsh.bundle.patch entry: $pluginManifestPath"
}
$patchPath = Join-Path $PluginDir $patchRel
if (-not (Test-Path -LiteralPath $patchPath -PathType Leaf)) {
  Fail "bundle patch file missing: $patchPath"
}

# --- load and patch the profile manifest ----------------------------------
try {
  $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
  Fail "cannot parse profile manifest $manifestPath : $_"
}
if ($null -eq $manifest) { Fail "profile manifest is empty: $manifestPath" }

if ($null -eq $manifest.dependencies) {
  $manifest | Add-Member -NotePropertyName dependencies -NotePropertyValue ([pscustomobject]@{}) -Force
}
if ($null -eq $manifest.dsh) {
  $manifest | Add-Member -NotePropertyName dsh -NotePropertyValue ([pscustomobject]@{}) -Force
}
if ($null -eq $manifest.dsh.profile) {
  $manifest.dsh | Add-Member -NotePropertyName profile -NotePropertyValue ([pscustomobject]@{}) -Force
}

$depSpec = 'link:' + $PluginDir.Replace('\', '/')
$currentDep = ''
if ($manifest.dependencies.PSObject.Properties[$pluginName]) {
  $currentDep = [string]$manifest.dependencies.$pluginName
}
$bundles = @()
if ($manifest.dsh.profile.bundles) { $bundles = @($manifest.dsh.profile.bundles) }
$needsBundle = ($bundles -notcontains $pluginName)

# --- inspect the node_modules junction ------------------------------------
$modulesDir = Join-Path $profileDir 'node_modules'
$linkPath = Join-Path $modulesDir $pluginName
$linkAction = 'create'
if (Test-Path -LiteralPath $linkPath) {
  $linkItem = Get-Item -LiteralPath $linkPath -Force
  $target = Get-LinkTarget $linkItem
  if (-not $target) {
    Fail "refusing to replace existing non-link path: $linkPath. Remove it manually if it is stale."
  }
  $actual = Resolve-ActualTarget $modulesDir $target
  if ([string]::Equals((Trim-Tail $actual), (Trim-Tail $PluginDir), [StringComparison]::OrdinalIgnoreCase)) {
    $linkAction = 'keep'
  } else {
    $linkAction = 'refresh'
  }
}

Say ("profile: " + $profileDir)
Say ("plugin:  " + $PluginDir)
if ($currentDep -eq $depSpec) { Say "dependency already points at this repository" } else { Say "dependency: $pluginName -> $depSpec" }
if ($needsBundle) { Say "bundle: add $pluginName to dsh.profile.bundles" } else { Say "bundle: already enabled" }
if ($linkAction -eq 'keep') { Say "junction: already linked" }
if ($linkAction -eq 'refresh') { Say "junction: refresh $linkPath" }
if ($linkAction -eq 'create') { Say "junction: create $linkPath" }

$backupPath = $manifestPath + '.dsh-lock.bak'
if ($WhatIf) {
  Say ("[whatif] would back up manifest to " + $backupPath + " (only if no backup exists)")
  Say ("[whatif] would " + $linkAction + " junction " + $linkPath)
  Say "[whatif] would update dependencies and dsh.profile.bundles"
  Say "[whatif] no files were changed"
  exit 0
}

# --- back up the manifest once --------------------------------------------
if (Test-Path -LiteralPath $backupPath) {
  Say ("backup: keeping existing " + $backupPath)
} else {
  Copy-Item -LiteralPath $manifestPath -Destination $backupPath -Force
  Say ("backup: " + $backupPath)
}

# --- create or refresh the junction ---------------------------------------
if (-not (Test-Path -LiteralPath $modulesDir -PathType Container)) {
  New-Item -ItemType Directory -Force -Path $modulesDir | Out-Null
}
if ($linkAction -eq 'refresh') {
  # Directory.Delete removes the junction itself, never the target directory.
  try {
    [System.IO.Directory]::Delete($linkPath)
  } catch {
    Fail ('cannot remove existing junction ' + $linkPath + ': ' + $_)
  }
}
if ($linkAction -ne 'keep') {
  # New-Item -ItemType Junction needs no admin rights and no cmd.exe.
  try {
    New-Item -ItemType Junction -Path $linkPath -Target $PluginDir | Out-Null
  } catch {
    Fail ('cannot create junction from ' + $linkPath + ' to ' + $PluginDir + ': ' + $_)
  }
}

# --- write the patched manifest -------------------------------------------
$manifest.dependencies | Add-Member -NotePropertyName $pluginName -NotePropertyValue $depSpec -Force
if ($needsBundle) { $bundles += $pluginName }
$manifest.dsh.profile | Add-Member -NotePropertyName bundles -NotePropertyValue $bundles -Force
$json = $manifest | ConvertTo-Json -Depth 32
try {
  $null = $json | ConvertFrom-Json
} catch {
  Fail "refusing to write invalid JSON to $manifestPath : $_"
}
try {
  [System.IO.File]::WriteAllText($manifestPath, $json + [Environment]::NewLine, $utf8NoBom)
} catch {
  Fail "cannot write $manifestPath : $_"
}

# --- verify the result ----------------------------------------------------
$verify = $null
try {
  $verify = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
} catch {
  Fail "verification failed: cannot re-read $manifestPath . Restore from $backupPath and retry."
}
$verifyDep = ''
if ($verify.dependencies -and $verify.dependencies.PSObject.Properties[$pluginName]) {
  $verifyDep = [string]$verify.dependencies.$pluginName
}
if ($verifyDep -ne $depSpec) {
  Fail "verification failed: dependency not set. Restore from $backupPath and retry."
}
$verifyBundles = @()
if ($verify.dsh -and $verify.dsh.profile -and $verify.dsh.profile.bundles) {
  $verifyBundles = @($verify.dsh.profile.bundles)
}
if ($verifyBundles -notcontains $pluginName) {
  Fail "verification failed: bundle not enabled. Restore from $backupPath and retry."
}
if (-not (Test-Path -LiteralPath $linkPath -PathType Container)) {
  Fail "verification failed: junction missing. Restore from $backupPath and retry."
}
$verifyItem = Get-Item -LiteralPath $linkPath -Force
$verifyTarget = Get-LinkTarget $verifyItem
if ($verifyTarget) {
  $actual = Resolve-ActualTarget $modulesDir $verifyTarget
  if (-not [string]::Equals((Trim-Tail $actual), (Trim-Tail $PluginDir), [StringComparison]::OrdinalIgnoreCase)) {
    Fail "verification failed: junction points at $actual instead of $PluginDir. Restore from $backupPath and retry."
  }
}

Say ''
Say 'Done. The profile is configured, but dsh-lock only loads after a full restart:'
Say '  1. Quit DeepSeek Harness completely (close every window; also quit the tray icon).'
Say '     Closing a window is not enough - all DeepSeek Harness processes must exit.'
Say '  2. Start DeepSeek Harness again.'
if ($Restart) {
  Say ''
  Say 'Restarting DeepSeek Harness (-Restart)...'
  $appDir = Join-Path (Join-Path $env:LOCALAPPDATA 'Programs') 'DeepSeek Harness'
  $exePath = Join-Path $appDir 'DeepSeek Harness.exe'
  Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  if (Test-Path -LiteralPath $exePath) {
    Start-Process -FilePath $exePath
    Say ("started: " + $exePath)
  } else {
    Say ("app not found at " + $exePath + " - start it manually.")
  }
}
Say ("profile '$Profile' now includes dsh-lock.")
exit 0
