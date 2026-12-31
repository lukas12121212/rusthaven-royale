$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
# drop stage markers at key landmarks to bisect where the module stops
$marks = @(
  @{pat = 'const bandits = \[\]'; name = 'bandits'},
  @{pat = 'const GEAR = \['; name = 'gear'},
  @{pat = "const GUNS = \["; name = 'guns'},
  @{pat = 'function doPunch'; name = 'dopunch'},
  @{pat = 'function strikeTargets'; name = 'strike'},
  @{pat = 'addEventListener\(''keydown'''; name = 'keydown'},
  @{pat = 'function updateAmbient'; name = 'ambient'},
  @{pat = 'function ensureTerrainBake'; name = 'bake'},
  @{pat = 'function drawLoading'; name = 'loading'},
  @{pat = 'function loop\(now\)'; name = 'loop-def'}
)
foreach ($m in $marks) {
  for ($i = 0; $i -lt $c.Count; $i++) {
    if ($c[$i] -match $m.pat) {
      # insert marker line BEFORE this line
      $c = $c[0..($i-1)] + "window.__modStage = '$($m.name)';" + $c[$i..($c.Count-1)]
      break
    }
  }
}
[IO.File]::WriteAllLines($f, $c)
Write-Output 'markers placed'
node --check $f; if ($?) { Write-Output SYNTAX-OK }
