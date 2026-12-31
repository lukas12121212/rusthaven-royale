$f = 'src/main.js'
$lines = [IO.File]::ReadAllLines($f)
# find the gear pickup else-block by anchor and rewrite lines
for ($i = 0; $i -lt $lines.Count; $i++) {
  if ($lines[$i] -match 'playerGear\[l\.gear\.slot\]\.push') {
    # lines: i=push, i+1=stat, i+2=addFloat name, i+3=addFloat stat, i+4=qtoast, i+5..6=SFX/burst
    $slotExpr = 'l.gear.slot'
    $lines[$i]   = '        const g = l.gear;'
    $lines[$i+1] = "        const stat = g.slot === 'attack' ? ``+`${g.val} attack`` : ``+`${g.val} armor``;"
    $lines[$i+2] = "        addFloat(l.x, l.y - 14, g.name, g.slot === 'attack' ? '#e8a13a' : '#9ad0e8');"
    $lines[$i+3] = "        addFloat(l.x, l.y - 28, stat, '#8be26a');"
    $lines[$i+4] = "        if (!playerGear[g.slot].length) {"
    # insert new lines after i+4
    $insert = @(
      '          // auto-equip when the slot is bare - instant power-up feel',
      '          playerGear[g.slot] = [g];',
      "          qtoast(``GEAR UP: `` + g.name + `` - `` + stat + ``! (equipped - total: ATK `` + totalAttack() + `` / ARM `` + gearArmor() + ``)``, 'artifact');",
      '        } else {',
      '          stash.push(g);',
      "          qtoast(``GEAR UP: `` + g.name + `` - `` + stat + ``! (sent to backpack - press TAB)``, 'artifact');",
      '        }'
    )
    $newLines = $lines[0..($i+4)] + $insert + $lines[($i+5)..($lines.Count-1)]
    [IO.File]::WriteAllLines($f, $newLines)
    Write-Output "PATCHED at line $($i+1)"
    exit 0
  }
}
Write-Output 'ANCHOR NOT FOUND'
