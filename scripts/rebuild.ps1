Set-Location "C:\Users\John Ray\Desktop\HabiTara"
$c = netstat -ano | Select-String ":3200 .*LISTENING"
if ($c) { $p1 = ($c -split '\s+')[-1]; $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$p1").CommandLine; if ($cmd -like "*HabiTara*next*start*") { Stop-Process -Id $p1 -Force } else { throw "port 3200 is not this project's server: $cmd" } }
if (Test-Path .next) { Remove-Item -Recurse -Force .next }
npm run build 2>&1 | Select-Object -Last 3
Start-Process -WindowStyle Hidden -FilePath "npm.cmd" -ArgumentList "run","start" -RedirectStandardOutput ".evidence\server.log" -RedirectStandardError ".evidence\server.err"
Start-Sleep 6
(Invoke-WebRequest http://127.0.0.1:3200 -UseBasicParsing).StatusCode
