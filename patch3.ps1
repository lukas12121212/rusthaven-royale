$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
for ($i = 0; $i -lt $c.Count; $i++) {
  if ($c[$i] -match '^  bolts = bolts\.filter\(b => b\.life > 0\);') {
    # insert the block-close right after this line (unless already present)
    if ($c[$i+1] -notmatch 'end story-only block') {
      $out = $c[0..($i)] + '  } // end story-only block - shared systems below run every frame' + $c[($i+1)..($c.Count-1)]
      [IO.File]::WriteAllLines($f, $out)
      Write-Output "inserted after line $($i+1)"
    } else { Write-Output 'already present' }
    break
  }
}
node --check src/main.js; if ($?) { Write-Output SYNTAX-OK }
