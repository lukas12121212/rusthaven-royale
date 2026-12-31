$f = 'src/main.js'
$lines = [System.Collections.Generic.List[string]]([IO.File]::ReadAllLines($f))
# delete the stray '}' at line 3085 (1-based) — the extra brace closing draw()
# depth analysis says file balances through line 3083, '}' at 3084(1-based) is extra
$idx = 3084 - 1
if ($lines[$idx].Trim() -eq '}') { $lines.RemoveAt($idx); Write-Output 'removed stray brace' } else { Write-Output "line is: $($lines[$idx])"; exit 1 }
[IO.File]::WriteAllLines($f, $lines)
node --check $f; if ($?) { Write-Output SYNTAX-OK }
