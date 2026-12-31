$f = 'src/main.js'
$t = [IO.File]::ReadAllText($f)

# 1) ambusher death -> loot drop
$old = @"
        spawnCorpse(a.ix, a.iy - 10, 'folk', '#4a4448', fv.x, fv.y);
        addFloat(a.ix, a.iy - 52, ``+`${a.coins} coins +`${a.dm} ◈``, '#e8c04a');
        player.coins += a.coins; player.darkPts += a.dm;
"@
$new = @"
        spawnCorpse(a.ix, a.iy - 10, 'folk', '#4a4448', fv.x, fv.y);
        dropLoot(a.ix, a.iy - 10, a);
        player.karma -= 1;
"@
if (-not $t.Contains($old)) { Write-Output 'FAIL1'; exit 1 }
$t = $t.Replace($old, $new)

# 2) hostile (goon/bandit) death -> loot drop
$old = @"
        if (!h.looted) {
          h.looted = true;
          player.coins += h.coins || 8;
          if (h.dm) player.darkPts += h.dm;
          addFloat(h.x, h.y - 52, ``+`${h.coins || 8} coins`${h.dm ? ' +' + h.dm + ' ◈' : ''}``, '#e8c04a');
"@
$new = @"
        if (!h.looted) {
          h.looted = true;
          dropLoot(h.x, h.y - 10, h);
"@
if (-not $t.Contains($old)) { Write-Output 'FAIL2'; exit 1 }
$t = $t.Replace($old, $new)

# 3) cultist death (punch) -> loot drop + kill counter
$old = @"
      if (c.hp <= 0) {
        player.darkPts += c.dm;
        SFX.down();
        addFloat(c.x, c.y - 52, ``+`${c.dm} ◈``, '#b090e0');
        spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', fx - player.x, (c.y - 16) - fy);
        burst(c.x, c.y - 30, '#6a4a7c');
      }
"@
$new = @"
      if (c.hp <= 0) {
        player.darkPts += c.dm;
        c.cultLoot = true;
        dropLoot(c.x, c.y - 10, c);
        SFX.down();
        addFloat(c.x, c.y - 52, ``+`${c.dm} ◈``, '#b090e0');
        spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', fx - player.x, (c.y - 16) - fy);
        burst(c.x, c.y - 30, '#6a4a7c');
        player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1;
      }
"@
if (-not $t.Contains($old)) { Write-Output 'FAIL3'; exit 1 }
$t = $t.Replace($old, $new)

# 4) one-line cultist deaths in jojo/bolt paths -> loot + counter
$old = "if (c.hp <= 0) { player.darkPts += c.dm; addFloat(c.x, c.y - 52, ``+`${c.dm} ◈``, '#b090e0'); spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', c.x - b.x, (c.y - 16) - b.y); }"
$new = "if (c.hp <= 0) { player.darkPts += c.dm; c.cultLoot = true; dropLoot(c.x, c.y - 10, c); addFloat(c.x, c.y - 52, ``+`${c.dm} ◈``, '#b090e0'); spawnCorpse(c.x, c.y - 10, 'cultist', '#3a3340', c.x - b.x, (c.y - 16) - b.y); player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1; }"
$count = ([regex]::Matches($t, [regex]::Escape($old))).Count
if ($count -eq 0) { Write-Output 'FAIL4'; exit 1 }
$t = $t.Replace($old, $new)
Write-Output "one-line replacements: $count"

# 5) kick: cultist death handling (kick uses allTargets — add loot on cultist kill)
$old = @"
    if (t.civ && t.e.hp <= 0) {
      player.darkPts += t.e.dm; player.karma -= 2;
      SFX.down(); setTimeout(() => SFX.dmPickup(), 220);
      addFloat(t.e.x, t.e.y - 52, ``+`${t.e.dm} ◈``, '#b090e0');
      toast(``The kick lays them flat. +`${t.e.dm} dark matter (-2 Good).``);
      spawnCorpse(t.e.x, t.e.y - 10, 'folk', t.e.c, dx, dy);
    }
"@
$new = @"
    if (t.civ && t.e.hp <= 0) {
      player.darkPts += t.e.dm; player.karma -= 2;
      SFX.down(); setTimeout(() => SFX.dmPickup(), 220);
      addFloat(t.e.x, t.e.y - 52, ``+`${t.e.dm} ◈``, '#b090e0');
      toast(``The kick lays them flat. +`${t.e.dm} dark matter (-2 Good).``);
      spawnCorpse(t.e.x, t.e.y - 10, 'folk', t.e.c, dx, dy);
    }
    if (t.e.hp <= 0 && !t.civ && t.e.cultLoot !== false && (cultists.includes(t.e) || hostiles.includes(t.e))) {
      if (cultists.includes(t.e)) { t.e.cultLoot = true; player.flags['cult_kills'] = (player.flags['cult_kills'] || 0) + 1; }
      dropLoot(t.e.x, t.e.y - 10, t.e);
    }
"@
if (-not $t.Contains($old)) { Write-Output 'FAIL5'; exit 1 }
$t = $t.Replace($old, $new)

# 6) update loop: loot update + draw
$old = "  updateCorpses(dt);`n  hookTick(dt);"
$new = "  updateCorpses(dt);`n  updateLoot(dt);`n  hookTick(dt);"
if (-not $t.Contains($old)) { Write-Output 'FAIL6'; exit 1 }
$t = $t.Replace($old, $new)

$old = "  drawCorpses();`n  drawHook();"
$new = "  drawCorpses();`n  drawLoot();`n  drawHook();"
if (-not $t.Contains($old)) { Write-Output 'FAIL7'; exit 1 }
$t = $t.Replace($old, $new)

# 7) damage: use totalAttack() for punch, kick, jojo; armor reduction on player hits
$old = "  strikeTargets(player.punchDmg, facingVec(), 44, 34);"
$new = "  strikeTargets(totalAttack(), facingVec(), 44, 34);"
if (-not $t.Contains($old)) { Write-Output 'FAIL8'; exit 1 }
$t = $t.Replace($old, $new)

$old = "  const dmg = Math.round((player.kickDmg + (has('light', 'l1') || has('dark', 'd1') ? 8 : 0)) * (comboing ? 1.5 : 1));"
$new = "  const dmg = Math.round((player.kickDmg + gearAttack() + (has('light', 'l1') || has('dark', 'd1') ? 8 : 0)) * (comboing ? 1.5 : 1));"
if (-not $t.Contains($old)) { Write-Output 'FAIL9'; exit 1 }
$t = $t.Replace($old, $new)

# jojo dmg scales with gear
$old = "    const dmg = Math.round((dark ? 9 : 7) * (jojo.boost || 1));"
$new = "    const dmg = Math.round((dark ? 9 : 7) * (jojo.boost || 1)) + Math.min(6, gearAttack());"
if (-not $t.Contains($old)) { Write-Output 'FAIL10'; exit 1 }
$t = $t.Replace($old, $new)

# armor: damage reduction in hurtPlayer
$old2 = [regex]::Escape("function hurtPlayer")
if (-not $t.Contains('function hurtPlayer')) {
  Write-Output 'NOTE: no hurtPlayer fn; searching damage sites'
}

[IO.File]::WriteAllText($f, $t)
Write-Output 'PATCHED'
