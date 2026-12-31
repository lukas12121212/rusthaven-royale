$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
# remove lines: from 'const x0 = 0' through the orphan '}' right before '  // buildings'
$iStart = [array]::IndexOf($c, ($c | Where-Object { $_ -match '^  const x0 = 0, y0 = 0' } | Select-Object -First 1))
$iBld = [array]::IndexOf($c, ($c | Where-Object { $_ -match '^  // buildings' } | Select-Object -First 1))
if ($iStart -lt 0 -or $iBld -lt 0 -or $iBld - $iStart -gt 20) { Write-Output "markers: start=$iStart bld=$iBld"; exit 1 }
# keep one blank-ish separation: remove [iStart .. iBld-1]
$new = $c[0..($iStart-1)] + $c[$iBld..($c.Count-1)]
[IO.File]::WriteAllLines($f, $new)
Write-Output "removed $($iBld - $iStart) remnant lines"
node --check $f; if ($?) { Write-Output SYNTAX-OK }
node depth2.mjs | Select-String -Pattern '^25[5-9]\d' | Select-Object -First 8
