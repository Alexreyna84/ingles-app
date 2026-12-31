# Junta tools/clases/nX-uY.json en data/clases-X.json y revisa que todo este completo.
# Uso: powershell -File armar_clases.ps1 -App "<carpeta de la app>"
param([Parameter(Mandatory = $true)][string]$App)
$ErrorActionPreference = 'Stop'
$u = New-Object Text.UTF8Encoding($false)
$src = Join-Path $PSScriptRoot 'clases'; $err = @(); $ok = 0
foreach ($n in 1, 2) {
  $lv = [IO.File]::ReadAllText("$App\data\nivel-$n.json", $u) | ConvertFrom-Json; $out = @()
  foreach ($un in $lv.unidades) {
    $k = "n$n-u$($un.n)"; $f = "$src\$k.json"; if (-not (Test-Path -LiteralPath $f)) { $err += "$k falta el archivo"; continue }
    $t = [IO.File]::ReadAllText($f, $u).Trim()
    try { $j = $t | ConvertFrom-Json } catch { $err += "$k JSON mal escrito: $($_.Exception.Message)"; continue }
    if ($j.vx.Count -ne $un.v.Count) { $err += "$k vocabulario: $($j.vx.Count) de $($un.v.Count)" }
    for ($i = 0; $i -lt $j.vx.Count; $i++) { $w = $un.v[$i][0]; if ($j.vx[$i][1] -notmatch ('(?i)(?<![a-z])' + [regex]::Escape($w) + '(?![a-z])')) { $err += "$k la frase no contiene '$w'" } }
    if ($j.hoja) {
      if ($j.e.Count -ne 5) { $err += "$k ejercicios: $($j.e.Count)" }
      foreach ($x in 0, 1, 2, 4) { if (@($j.e[$x]).Count -ne 5) { $err += "$k ejercicio $($x+1): $(@($j.e[$x]).Count) preguntas" } }
      $g = 0; foreach ($d in $j.e[3]) { foreach ($l in $d.l) { if ($l[1] -isnot [string]) { $g++; if (@($l[1]).Count -lt 2) { $err += "$k dialogo sin opciones" } } } }; if ($g -ne 5) { $err += "$k dialogos: $g huecos" }
      foreach ($q in $j.e[2]) { if (-not (" $($q[0]) ").Contains(" $($q[1]) ")) { $err += "$k error: '$($q[1])' no esta en '$($q[0])'" } }
      foreach ($q in $j.rq) { if ($q[2] -ge @($q[1]).Count) { $err += "$k repasoQ mal: $($q[0])" } }
      if ($j.rq.Count -ne 5) { $err += "$k repasoQ: $($j.rq.Count)" }
      foreach ($r in $j.rp) { foreach ($l in $r[3]) { if ($l.StartsWith('>') -and -not (@($r[2] | ForEach-Object { $_[0] }) -contains $l.Substring(1))) { $err += "$k repaso: '$l' no esta en ejemplos" } } }
      foreach ($s in $j.hoja) {
        if ($s.tipo -eq 'armador') { $keys = @(''); foreach ($gr in $s.grupos) { $new = @(); foreach ($a in $keys) { for ($z = 0; $z -lt $gr.o.Count; $z++) { $new += $(if ($a) { "$a,$z" } else { "$z" }) } }; $keys = $new }; foreach ($a in $keys) { if (-not $s.res.$a) { $err += "$k armador: falta $a" } } }
        foreach ($v in $s.voz) { if (@($v).Count -lt 2) { $err += "$k voz sin accion: $($v[0])" } }
      }
      $ok++
    }
    $out += '"' + $k + '":' + ($t -replace '\r?\n\s*', '')
  }
  [IO.File]::WriteAllText("$App\data\clases-$n.json", "{`n" + ($out -join ",`n") + "`n}`n", $u)
}
"clases completas: $ok"; if ($err.Count) { "POR ARREGLAR ($($err.Count)):"; $err } else { 'sin errores' }
