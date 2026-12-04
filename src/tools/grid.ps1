param(
  [string[]]$Files,
  [string]$Out,
  [int]$Cols = 2,
  [double]$Scale = 0.5,
  # optional crop rectangle applied to each source before scaling: x,y,w,h
  [int[]]$Crop = $null
)
Add-Type -AssemblyName System.Drawing
$imgs = @()
foreach ($f in $Files) { $imgs += [System.Drawing.Image]::FromFile($f) }
if ($Crop) { $sw = $Crop[2]; $sh = $Crop[3] } else { $sw = $imgs[0].Width; $sh = $imgs[0].Height }
$cw = [int]($sw * $Scale); $ch = [int]($sh * $Scale)
$rows = [math]::Ceiling($imgs.Count / $Cols)
$bmp = New-Object System.Drawing.Bitmap ($cw * $Cols), ($ch * $rows)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Black)
for ($i = 0; $i -lt $imgs.Count; $i++) {
  $x = ($i % $Cols) * $cw; $y = [math]::Floor($i / $Cols) * $ch
  $dest = New-Object System.Drawing.Rectangle $x, $y, ($cw - 4), ($ch - 4)
  if ($Crop) { $src = New-Object System.Drawing.Rectangle $Crop[0], $Crop[1], $Crop[2], $Crop[3] }
  else { $src = New-Object System.Drawing.Rectangle 0, 0, $imgs[$i].Width, $imgs[$i].Height }
  $g.DrawImage($imgs[$i], $dest, $src, [System.Drawing.GraphicsUnit]::Pixel)
}
$g.Dispose()
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose(); foreach ($im in $imgs) { $im.Dispose() }
Write-Output $Out
