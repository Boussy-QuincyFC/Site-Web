# =========================================================
# BQFC – Installe la mise à jour automatique des données FFF
# À lancer une seule fois : clic droit > « Exécuter avec PowerShell »
# =========================================================
$script = Join-Path $PSScriptRoot 'fff-sync.ps1'
$command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""

# Toutes les 3 heures, et à chaque ouverture de session
schtasks /Create /F /TN 'BQFC - Donnees FFF (3h)' /SC HOURLY /MO 3 /TR $command | Out-Null
schtasks /Create /F /TN 'BQFC - Donnees FFF (connexion)' /SC ONLOGON /DELAY 0005:00 /TR $command | Out-Null

if($LASTEXITCODE -eq 0){
  Write-Host 'Tâches installées. Les données FFF seront mises à jour toutes les 3 heures quand l''ordinateur est allumé.' -ForegroundColor Green
  Write-Host "Journal : $env:LOCALAPPDATA\bqfc-fff-sync.log"
} else {
  Write-Host 'L''installation a échoué. Relancez ce script en tant qu''administrateur.' -ForegroundColor Red
}
Read-Host 'Appuyez sur Entrée pour fermer'
