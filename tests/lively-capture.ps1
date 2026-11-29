# Captures the wallpaper exactly as Lively shows it, without touching the user's open windows:
#  - finds the window Lively renders the wallpaper into (from Lively's log),
#  - prints its parent chain (proves it lives inside the desktop's WorkerW, behind the icons),
#  - renders it with PrintWindow(PW_RENDERFULLCONTENT) into a PNG.
# Usage: powershell -File tests\lively-capture.ps1 -Out screenshots\lively\name.png
param([string]$Out = 'screenshots\lively\lively.png')

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class W {
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
}
"@

$L = "$env:LOCALAPPDATA\Packages\12030rocksdanister.LivelyWallpaper_97hta09mmv6hy\LocalCache\Local\Lively Wallpaper"
$log = (Get-ChildItem "$L\logs" | Sort-Object LastWriteTime | Select-Object -Last 1).FullName
$m = Select-String -Path $log -Pattern '"Hwnd":(\d+)' | Select-Object -Last 1
if (-not $m) { throw 'Lively has not reported a wallpaper window yet' }
$h = [IntPtr][long]$m.Matches[0].Groups[1].Value

# parent chain
$chain = @(); $p = $h
for ($i = 0; $i -lt 6 -and $p -ne [IntPtr]::Zero; $i++) { $chain += "0x{0:X} {1}" -f $p.ToInt64(), [W]::Cls($p); $p = [W]::GetParent($p) }
"window chain: " + ($chain -join '  <-  ')
$top = [W]::GetAncestor($h, 2)
"top-level ancestor: " + [W]::Cls($top) + "  visible=" + [W]::IsWindowVisible($h)
# where are the desktop icons? (SHELLDLL_DefView under Progman or a WorkerW)
$progman = [W]::FindWindow('Progman', $null)
$defview = [W]::FindWindowEx($progman, [IntPtr]::Zero, 'SHELLDLL_DefView', $null)
"desktop icons view (SHELLDLL_DefView) under Progman: " + ($defview -ne [IntPtr]::Zero)

$r = New-Object W+RECT
[W]::GetWindowRect($h, [ref]$r) | Out-Null
$w = $r.R - $r.L; $hh = $r.B - $r.T
"wallpaper window: $w x $hh at ($($r.L),$($r.T))"
$bmp = New-Object System.Drawing.Bitmap $w, $hh
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
$ok = [W]::PrintWindow($h, $hdc, 2)
$g.ReleaseHdc($hdc); $g.Dispose()
$dir = Split-Path $Out; if ($dir) { New-Item -ItemType Directory -Force $dir | Out-Null }
$bmp.Save((Resolve-Path -LiteralPath (Split-Path $Out -Parent)).Path + '\' + (Split-Path $Out -Leaf), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
"PrintWindow ok=$ok → $Out"
