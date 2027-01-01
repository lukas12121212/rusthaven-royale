1..4 | ForEach-Object {
  Copy-Item "assets\dash-strip-$_.png" "assets\char-dash-run-side-$_.png" -Force
  Copy-Item "assets\dash-back-strip-$_.png" "assets\char-dash-run-back-$_.png" -Force
}
Get-ChildItem assets\char-dash-run-*.png | Select-Object Name, Length
