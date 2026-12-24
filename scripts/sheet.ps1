# Builds a contact sheet from PNGs: powershell -File scripts/sheet.ps1 <glob> <out.png> [columns] [thumbWidth]
param([string]$Glob, [string]$Out, [int]$Cols = 3, [int]$W = 640)
Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem $Glob | Sort-Object Name
if (-not $files) { Write-Host "no files"; exit 1 }
$first = [System.Drawing.Image]::FromFile($files[0].FullName)
$H = [int]($W * $first.Height / $first.Width); $first.Dispose()
$rows = [math]::Ceiling($files.Count / $Cols)
$bmp = New-Object System.Drawing.Bitmap ($Cols * $W), ($rows * ($H + 18))
$g = [System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::White)
$g.InterpolationMode = 'HighQualityBicubic'
$font = New-Object System.Drawing.Font 'Segoe UI', 9
$i = 0
foreach ($f in $files) {
  $img = [System.Drawing.Image]::FromFile($f.FullName)
  $x = ($i % $Cols) * $W; $y = [math]::Floor($i / $Cols) * ($H + 18)
  $g.DrawImage($img, $x, $y + 18, $W, $H); $g.DrawString($f.BaseName, $font, [System.Drawing.Brushes]::Black, $x + 4, $y + 1)
  $img.Dispose(); $i++
}
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
Write-Host "saved $Out ($($files.Count) frames)"
