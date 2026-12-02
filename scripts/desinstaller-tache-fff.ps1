# Supprime la mise à jour automatique des données FFF de cet ordinateur
schtasks /Delete /F /TN 'BQFC - Donnees FFF (3h)' 2>$null | Out-Null
schtasks /Delete /F /TN 'BQFC - Donnees FFF (connexion)' 2>$null | Out-Null
Write-Host 'Tâches supprimées.'
Read-Host 'Appuyez sur Entrée pour fermer'
