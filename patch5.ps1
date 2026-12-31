$f = 'src/main.js'
$c = [IO.File]::ReadAllLines($f)
# locate markers
$iBake = [array]::IndexOf($c, ($c | Where-Object { $_ -match '^  if \(false\) for' } | Select-Object -First 1))
$iOrphan = $iBake + 11  # orphan starts right after the if(false) block: '    // road: worn...'
# find orphan end: line '  }' immediately before '  // buildings'
$iBld = [array]::IndexOf($c, ($c | Where-Object { $_ -match '^  // buildings' } | Select-Object -First 1))
$iEnd = $iBld - 1
while ("$($c[$iEnd])".Trim() -eq '') { $iEnd-- }  # skip blank lines back to the chain's closing '}'
Write-Output "if(false) at $($iBake+1), orphan starts $($iOrphan+1), ends $($iEnd+1), buildings at $($iBld+1)"
Write-Output "orphan first line: $($c[$iOrphan])"
Write-Output "orphan last line: $($c[$iEnd])"
# sanity: orphan region must contain the t===40 hut block
$joined = ($c[$iOrphan..$iEnd] -join "`n")
if ($joined -notmatch 't === 40') { Write-Output 'UNEXPECTED REGION — ABORT'; exit 1 }
if ($c[$iOrphan] -notmatch 'road') { Write-Output 'ORPHAN START MISMATCH — ABORT'; exit 1 }
# transform orphan tile code into bake-compatible code (ctx->g, sway->0)
$tile = $c[$iOrphan..$iEnd] | ForEach-Object {
  $_ -replace '\bctx\.', 'g.' -replace 'const sway = .*', 'const sway = 0; // static in bake' -replace 'performance\.now\(\) / 600 \+ \(tx \+ ty\)', '0'
}
# strip the per-frame-only overlay loop that we already bake
$newBake = ($c[$iBake..($iBake+10)] | Where-Object { $_ -notmatch 'if \(false\)' }) -replace 'if \(tx < 0 \|\| ty < 0 \|\| tx >= MAP_W \|\| ty >= MAP_H\) continue;',''
# rebuild file: everything before if(false) + bake call + drawImage, then [skip orphan..iEnd] + buildings onward
$head = $c[0..($iBake-1)]
$tail = $c[($iEnd+1)..($c.Count-1)]
[IO.File]::WriteAllLines($f, ($head + $newBake + $tail))
Write-Output 'removed orphan tile chain'
node --check $f; if ($?) { Write-Output SYNTAX-OK }
