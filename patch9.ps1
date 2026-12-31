$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
$iBake = [array]::IndexOf($c, ($c | Where-Object { $_ -match "modStage = 'bake'" } | Select-Object -First 1))
$iMid = [array]::IndexOf($c, ($c | Where-Object { $_ -match "modStage = 'mid-draw'" } | Select-Object -First 1))
# quarter marker between bake and mid
$q = [int](($iBake + $iMid) / 2)
$c = $c[0..($q-1)] + "window.__modStage = 'q1';" + $c[$q..($c.Count-1)]
[IO.File]::WriteAllLines($f, $c)
node --check $f; if ($?) { Write-Output SYNTAX-OK }
