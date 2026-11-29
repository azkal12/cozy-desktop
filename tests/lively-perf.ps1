# Measures what the Cozy wallpaper costs inside Lively: CPU (% of the whole machine and
# of one core) and RAM of Lively's player + its WebView2 processes, sampled over N seconds.
# Usage: powershell -File tests\lively-perf.ps1 -Seconds 30
param([int]$Seconds = 30)

function Get-PlayerTree {
  $all = Get-CimInstance Win32_Process
  $player = $all | Where-Object { $_.Name -eq 'Lively.Player.WebView2.exe' }
  if (-not $player) { return @() }
  $ids = New-Object System.Collections.Generic.HashSet[int]
  foreach ($p in $player) { [void]$ids.Add([int]$p.ProcessId) }
  # WebView2 children belong to the player's own (temporary) browser profile
  $dataDir = ($all | Where-Object { $_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -match 'webview-exe-name=Lively.Player.WebView2.exe' } | Select-Object -First 1).CommandLine
  if ($dataDir -match '--user-data-dir="([^"]+)"') { $dir = $Matches[1] } else { $dir = $null }
  foreach ($w in ($all | Where-Object { $_.Name -eq 'msedgewebview2.exe' })) {
    if ($dir -and $w.CommandLine -like "*$dir*") { [void]$ids.Add([int]$w.ProcessId) }
  }
  return $ids
}

$ids = Get-PlayerTree
if ($ids.Count -eq 0) { throw 'Lively player not running' }
$cores = [Environment]::ProcessorCount
$t0 = @{}; foreach ($id in $ids) { $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p) { $t0[$id] = $p.TotalProcessorTime.TotalMilliseconds } }
$sw = [Diagnostics.Stopwatch]::StartNew()
Start-Sleep -Seconds $Seconds
$cpuMs = 0; $ram = 0
foreach ($id in $ids) {
  $p = Get-Process -Id $id -ErrorAction SilentlyContinue
  if ($p -and $t0.ContainsKey($id)) { $cpuMs += $p.TotalProcessorTime.TotalMilliseconds - $t0[$id]; $ram += $p.PrivateMemorySize64 }
}
$wall = $sw.Elapsed.TotalMilliseconds
"processes: $($ids.Count) (Lively player + its WebView2)"
"CPU: {0:N2}% of one core = {1:N2}% of the whole CPU ({2} logical cores)" -f (100 * $cpuMs / $wall), (100 * $cpuMs / $wall / $cores), $cores
"RAM (private): {0:N0} MB" -f ($ram / 1MB)
