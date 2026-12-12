# Gestionale cantina

Tre app indipendenti (Programma, Silos, Tank) che condividono lo stesso database Firebase. I dati e le anagrafiche stanno nel database, protetti dal login: in questo repository c'è solo il codice.

- `programma/` programma di produzione e `disponibilita.html`
- `silos/` registro silos
- `tank/` registro tank
- `utenti/` abilitazione dei colleghi (solo amministratore)
- `shared/fb.js` accesso Google e collegamento a Firestore
- `sync/sync.cjs` aggiornamento automatico dal file Excel su OneDrive
