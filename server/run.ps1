# Pornește serverul pe portul 8000, vizibil din rețeaua locală (telefoanele pe același Wi-Fi).
# Prima dată, Windows poate întreba de firewall: alege „Rețele private” și Permite.
# --timeout-graceful-shutdown: fără el, o pagină de stand deschisă (care întreabă serverul la 2 secunde)
# ține conexiunea vie și reîncărcarea după o modificare de cod rămâne blocată.
Set-Location $PSScriptRoot
& .\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload --timeout-graceful-shutdown 2
