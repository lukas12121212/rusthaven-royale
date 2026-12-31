$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
$iBake = [array]::IndexOf($c, ($c | Where-Object { $_ -match "modStage = 'bake'" } | Select-Object -First 1))
$iLoad = [array]::IndexOf($c, ($c | Where-Object { $_ -match "modStage = 'loading'" } | Select-Object -First 1))
Write-Output "bake at $($iBake+1), loading at $($iLoad+1), gap = $($iLoad - $iBake) lines"
# mid-gap marker
$mid = [int](($iBake + $iLoad) / 2)
$c = $c[0..($mid-1)] + "window.__modStage = 'mid-draw';" + $c[$mid..($c.Count-1)]
[IO.File]::WriteAllLines($f, $c)
Write-Output "mid marker at $($mid+1)"
node --check $f; if ($?) { Write-Output SYNTAX-OK }
