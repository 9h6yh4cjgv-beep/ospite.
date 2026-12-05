# Definizioni minime dei tipi

Servono solo a `scripts/verifica.sh` quando `npm install` non funziona (sessioni cloud senza rete per i pacchetti).

Coprono la parte di `next`, `react` e `@supabase/supabase-js` che il ramo Claude usa davvero, in forma volutamente larga:
il controllo trova errori nel **nostro** codice (nomi sbagliati, tipi interni, `null` non gestiti), ma non verifica che usiamo
correttamente le librerie. Quel controllo si fa solo con i pacchetti veri (`npm ci` + `npx tsc --noEmit`).

Se si aggiunge un import nuovo da queste librerie, va aggiunta qui la dichiarazione corrispondente.
