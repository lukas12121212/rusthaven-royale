$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
$iBake = [array]::IndexOf($c, ($c | Where-Object { $_ -match "modStage = 'bake'" } | Select-Object -First 1))
$iQ1 = [array]::IndexOf($c, ($c | Where-Object { $_ -match "modStage = 'q1'" } | Select-Object -First 1))
# scan quarter region for suspicious top-level statements (my splice markers landed inside a loop!)
$region = $c[$iBake..$iQ1]
for ($j = 0; $j -lt $region.Count; $j++) {
  if ($region[$j] -match '^\s*window\.__modStage|^\s*const |^\s*let |^\s*function ') {
    Write-Output "$($iBake + $j + 1): $($region[$j].Trim().Substring(0, [Math]::Min(70, $region[$j].Trim().Length)))"
  }
}
