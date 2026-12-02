# =========================================================
# BQFC – Mise à jour des données FFF depuis cet ordinateur
# Récupère les données de la FFF, puis les envoie sur GitHub.
# Lancé automatiquement par le Planificateur de tâches Windows.
# =========================================================
$ErrorActionPreference = 'Continue'
$repo = Split-Path $PSScriptRoot -Parent          # dossier du dépôt (parent de scripts\)
$log  = Join-Path $env:LOCALAPPDATA 'bqfc-fff-sync.log'
Set-Location $repo

function Write-Log($message){
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $message" | Out-File -FilePath $log -Append -Encoding utf8
}

# Le journal est remis à zéro s'il dépasse 1 Mo
if((Test-Path $log) -and (Get-Item $log).Length -gt 1MB){ Remove-Item $log }
Write-Log '--- Début de la mise à jour ---'

# 1. Récupérer les dernières modifications du dépôt (CMS, autres bénévoles…)
git pull --rebase --autostash 2>&1 | ForEach-Object { Write-Log "git: $_" }
if($LASTEXITCODE -ne 0){ Write-Log 'Échec de git pull : arrêt.'; exit 1 }

# 2. Interroger la FFF
node scripts/fff-sync.mjs 2>&1 | ForEach-Object { Write-Log "fff: $_" }
if($LASTEXITCODE -ne 0){ Write-Log 'Échec de la récupération FFF : rien n''est envoyé.'; exit 1 }

# 3. Envoyer sur GitHub seulement si les données ont changé
git add data/fff/resultats.json data/fff/clubs.json 2>&1 | Out-Null
git diff --cached --quiet
if($LASTEXITCODE -eq 0){
  Write-Log 'Aucun changement dans les données de la FFF.'
} else {
  git commit -m 'Mise à jour automatique des données FFF' 2>&1 | ForEach-Object { Write-Log "git: $_" }
  git push 2>&1 | ForEach-Object { Write-Log "git: $_" }
  if($LASTEXITCODE -ne 0){ Write-Log 'Échec de git push.'; exit 1 }
  Write-Log 'Données envoyées sur GitHub.'
}
Write-Log '--- Fin ---'
