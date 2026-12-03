param([string]$Keluar = (Join-Path $PSScriptRoot '..\ikon'))
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force $Keluar | Out-Null

function New-RoundedPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = 2 * $r
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function New-IkonPng([int]$s) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent)
  $k = $s / 64.0

  # Latar: kotak membulat, gradasi indigo
  $latar = New-RoundedPath 0 0 $s $s (14 * $k)
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.PointF 0, 0), (New-Object System.Drawing.PointF $s, $s), ([System.Drawing.Color]::FromArgb(99, 102, 241)), ([System.Drawing.Color]::FromArgb(67, 56, 202))
  $g.FillPath($grad, $latar)

  # Garis putih; lebih tebal relatif pada ukuran kecil agar tetap terbaca
  $tebal = [Math]::Max(4 * $k * ($(if ($s -le 32) { 1.25 } else { 1 })), 1.4)
  $pena = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), $tebal
  $pena.StartCap = 'Round'; $pena.EndCap = 'Round'; $pena.LineJoin = 'Round'

  # Kalender
  $kal = New-RoundedPath (14 * $k) (16 * $k) (36 * $k) (34 * $k) (5 * $k)
  $g.DrawPath($pena, $kal)
  $g.DrawLine($pena, [single](14 * $k), [single](26 * $k), [single](50 * $k), [single](26 * $k))
  $g.DrawLine($pena, [single](24 * $k), [single](11 * $k), [single](24 * $k), [single](20 * $k))
  $g.DrawLine($pena, [single](40 * $k), [single](11 * $k), [single](40 * $k), [single](20 * $k))

  # Tanda centang
  $titik = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF ([single](23 * $k)), ([single](37.5 * $k))),
    (New-Object System.Drawing.PointF ([single](29 * $k)), ([single](43.5 * $k))),
    (New-Object System.Drawing.PointF ([single](41 * $k)), ([single](31.5 * $k)))
  )
  $g.DrawLines($pena, $titik)

  $g.Dispose()
  return $bmp
}

function ConvertTo-Png($bmp) {
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  return ,$ms.ToArray()
}

# Entri ICO format DIB (BITMAPINFOHEADER + BGRA bawah-ke-atas + AND mask) â€” format paling kompatibel
function ConvertTo-Dib($bmp) {
  $w = $bmp.Width; $h = $bmp.Height
  $rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
  $bd = $bmp.LockBits($rect, 'ReadOnly', ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb))
  $piksel = New-Object byte[] ($w * $h * 4)
  for ($y = 0; $y -lt $h; $y++) {
    [System.Runtime.InteropServices.Marshal]::Copy([IntPtr]($bd.Scan0.ToInt64() + $y * $bd.Stride), $piksel, $y * $w * 4, $w * 4)
  }
  $bmp.UnlockBits($bd)
  $barisMask = [int]([Math]::Ceiling($w / 32.0) * 4)
  $ms = New-Object System.IO.MemoryStream
  $bw = New-Object System.IO.BinaryWriter $ms
  $bw.Write([UInt32]40); $bw.Write([Int32]$w); $bw.Write([Int32]($h * 2)); $bw.Write([UInt16]1); $bw.Write([UInt16]32)
  $bw.Write([UInt32]0); $bw.Write([UInt32]($w * $h * 4 + $barisMask * $h)); $bw.Write([Int32]0); $bw.Write([Int32]0); $bw.Write([UInt32]0); $bw.Write([UInt32]0)
  for ($y = $h - 1; $y -ge 0; $y--) { $bw.Write($piksel, $y * $w * 4, $w * 4) }
  for ($y = $h - 1; $y -ge 0; $y--) {
    $baris = New-Object byte[] $barisMask
    for ($x = 0; $x -lt $w; $x++) { if ($piksel[($y * $w + $x) * 4 + 3] -eq 0) { $baris[[int][Math]::Floor($x / 8)] = $baris[[int][Math]::Floor($x / 8)] -bor (0x80 -shr ($x % 8)) } }
    $bw.Write($baris)
  }
  $bw.Flush()
  return ,$ms.ToArray()
}

# File .ico multi-ukuran: DIB untuk < 256, PNG untuk 256
$ukuran = 16, 24, 32, 48, 64, 128, 256
$data = @{}
foreach ($u in $ukuran) {
  $b = New-IkonPng $u
  $data[$u] = if ($u -ge 256) { ConvertTo-Png $b } else { ConvertTo-Dib $b }
  $b.Dispose()
}

$fs = [System.IO.File]::Create((Join-Path $Keluar 'preptrack.ico'))
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$ukuran.Count)
$offset = 6 + 16 * $ukuran.Count
foreach ($u in $ukuran) {
  $sisi = if ($u -ge 256) { 0 } else { $u }
  $bw.Write([byte]$sisi); $bw.Write([byte]$sisi); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32)
  $bw.Write([UInt32]$data[$u].Length); $bw.Write([UInt32]$offset)
  $offset += $data[$u].Length
}
foreach ($u in $ukuran) { $bw.Write($data[$u]) }
$bw.Close()

# PNG untuk pratinjau / keperluan lain
[System.IO.File]::WriteAllBytes((Join-Path $Keluar 'preptrack-256.png'), $data[256])
$b512 = New-IkonPng 512
[System.IO.File]::WriteAllBytes((Join-Path $Keluar 'preptrack-512.png'), (ConvertTo-Png $b512))
$b512.Dispose()
Get-ChildItem $Keluar | Select-Object Name, Length

