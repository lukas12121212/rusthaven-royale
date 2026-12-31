$raw = [IO.File]::ReadAllText('index.html')  # any of the four corrupted files = full concat
# section 1: main.js content = everything before the first <!DOCTYPE
$idx1 = $raw.IndexOf('<!DOCTYPE')
if ($idx1 -lt 0) { Write-Output 'NO DOCTYPE MARKER'; exit 1 }
$mainPart = $raw.Substring(0, $idx1)
# section 2: index.html = <!DOCTYPE .. </html>
$endHtml = $raw.IndexOf('</html>', $idx1)
$indexPart = $raw.Substring($idx1, $endHtml + 7 - $idx1)
# section 3: npcs.js = after </html> until interiors marker
$rest = $raw.Substring($endHtml + 7)
$npcsStart = $rest.IndexOf('// NPCs, quests and artifacts')
if ($npcsStart -lt 0) { Write-Output 'NO NPCS MARKER'; exit 1 }
$interiorsStart = $rest.IndexOf('const INTERIORS')
if ($interiorsStart -lt 0) { $interiorsStart = $rest.IndexOf('INTERIORS = {') }
if ($interiorsStart -lt 0) { Write-Output 'NO INTERIORS MARKER'; exit 1 }
$npcsPart = $rest.Substring($npcsStart, $interiorsStart - $npcsStart)
# find the line start just before interiorsStart
$lineStart = $rest.LastIndexOf("`n", $interiorsStart) + 1
$interiorsPart = $rest.Substring($lineStart)

[IO.File]::WriteAllText('src/main.js', $mainPart)
[IO.File]::WriteAllText('index.html', $indexPart)
[IO.File]::WriteAllText('src/npcs.js', $npcsPart)
[IO.File]::WriteAllText('src/interiors.js', $interiorsPart)
Write-Output "RECOVERED main=$($mainPart.Length) index=$($indexPart.Length) npcs=$($npcsPart.Length) interiors=$($interiorsPart.Length)"
