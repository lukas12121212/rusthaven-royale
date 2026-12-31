$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
$old = @'
  let ax = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let ay = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  if (!ax && !ay) { const f = facingVec(); ax = f.x; ay = f.y; }
'@
$new = @'
  let ax = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let ay = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  if (!ax && !ay) { const f = facingVec(); ax = f.x; ay = f.y; }
  // standing still with a sideways facing: fire forward (toward camera) so the
  // claw never dives into the ground at your feet
  if (!ax && !ay) { ax = 0; ay = 1; }
'@
$raw = [IO.File]::ReadAllText($f)
if ($raw.Contains($new)) { Write-Output 'already patched'; exit 0 }
$idx = $raw.IndexOf($old)
if ($idx -lt 0) { Write-Output 'PATTERN NOT FOUND'; exit 1 }
$raw = $raw.Remove($idx, $old.Length).Insert($idx, $new)
[IO.File]::WriteAllText($f, $raw)
Write-Output 'patched hook aim'
node --check $f; if ($?) { Write-Output SYNTAX-OK }
