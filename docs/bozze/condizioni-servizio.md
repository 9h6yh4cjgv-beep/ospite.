# Condizioni di servizio di Ospite (bozza per i locali in Italia)

> **Bozza dell'agente, 8 dicembre 2026. Non è un parere legale, non è firmata e non è stata inviata a nessuno.**
> Va fatta verificare da un professionista insieme all'accordo sul trattamento dei dati (`docs/bozze/accordo-responsabile-trattamento.md`) e all'informativa del sito. I prezzi sono segnaposto finché Federico non li decide. Le parti `[DA COMPLETARE]` richiedono dati che ha solo Federico (forma dell'attività, sede, partita IVA).
>
> Le descrizioni del servizio qui sotto sono prese dal codice di `gestionale/` al commit di oggi (vedi «Da dove vengono i fatti» in fondo). Se il codice cambia, questa bozza va riletta.

---

## Chi sono le parti

- **Fornitore:** `[DA COMPLETARE: nome o ragione sociale di Federico Melis / Melis Lab, sede, partita IVA, PEC]`, di seguito «Ospite».
- **Cliente:** il ristorante, bar o locale che attiva il servizio con il modulo d'ordine, di seguito «il Locale». Il Locale agisce come impresa o professionista, non come consumatore.

Il contratto è formato da: queste condizioni, il **modulo d'ordine** (servizi scelti, prezzi, data di inizio) e l'**accordo sul trattamento dei dati** (art. 28 GDPR). Se dicono cose diverse, vale prima il modulo d'ordine, poi l'accordo sui dati per tutto ciò che riguarda i dati personali, poi queste condizioni.

## 1. Cosa fa Ospite

1.1 Ospite offre al Locale:
- un **pulsante per il sito del Locale** con cui i suoi clienti, senza registrarsi, mandano una richiesta (gruppi, eventi, informazioni) e ricevono un **riferimento**;
- se attivata, una **chat con un assistente automatico** (intelligenza artificiale) che risponde con le informazioni scritte dal Locale e può aiutare a preparare una richiesta;
- un **pannello di gestione** protetto da accesso personale, dove il Locale vede solo le proprie richieste, cambia lo stato (Da valutare, In lavorazione, Confermata, Archiviata), consulta cronologia e agenda, scarica i dati e cancella singole richieste;
- un'**email di avviso** al gestore per ogni nuova richiesta (senza i dati di contatto del cliente);
- se scelto nel modulo d'ordine, un **sito dimostrativo o un sito del Locale** realizzato da un modello di Ospite.

1.2 Ospite **non** gestisce pagamenti dei clienti del Locale, non conferma prenotazioni al posto del Locale e non invia messaggi ai clienti del Locale. **Ogni richiesta la conferma il Locale**, come è scritto anche nella chat («Il locale conferma ogni richiesta via email»).

1.3 Ospite può migliorare o cambiare funzioni del servizio. Se una modifica toglie una funzione che il Locale usa, Ospite lo avvisa per email almeno 30 giorni prima e il Locale può recedere senza penali entro quel termine.

## 2. L'assistente automatico

2.1 Le risposte dell'assistente sono generate automaticamente da un modello di intelligenza artificiale di un fornitore terzo (oggi Anthropic). Possono contenere **errori o informazioni incomplete**, anche se l'assistente usa solo le informazioni scritte dal Locale nelle impostazioni.

2.2 La chat dice ai clienti che stanno scrivendo a un assistente automatico. Il Locale **non toglie e non nasconde** questo avviso (trasparenza verso chi interagisce con un sistema di IA, art. 50 del Regolamento UE 2024/1689 `[DA VERIFICARE con il professionista: obblighi applicabili e date]`).

2.3 Il Locale è responsabile delle informazioni che scrive per l'assistente (orari, prezzi, allergeni, condizioni per gruppi) e le tiene aggiornate. Ospite non controlla che siano vere. Per allergeni e prezzi vincolanti il Locale indica di chiedere conferma al personale.

2.4 Per contenere i costi, la chat ha dei **tetti**: un numero massimo di risposte al mese per Locale e di messaggi all'ora per connessione. Raggiunto il tetto, la chat si ferma e resta il modulo «Gruppi ed eventi». Il tetto mensile incluso nel canone è `[DA DECIDERE: oggi nel codice 1.000 risposte al mese, valore predefinito modificabile]`.

## 3. Account e accesso

3.1 Il Locale indica gli indirizzi email dei gestori che possono entrare nel pannello. Finché non esiste la registrazione con abbonamento, l'accesso è **solo su invito**: lo abilita Ospite.

3.2 L'accesso avviene con un link personale inviato per email, valido 15 minuti e usabile una volta; il dispositivo resta collegato 30 giorni. Il Locale custodisce le caselle email dei gestori e avvisa subito Ospite se un gestore non deve più entrare: Ospite toglie l'accesso, che si chiude anche sulle sessioni aperte.

3.3 Ogni Locale vede e modifica solo i propri dati.

## 4. Uso consentito

Il Locale non usa Ospite per:
- raccogliere dati che non servono a gestire richieste del proprio locale (per esempio dati sanitari o di minori oltre a quanto strettamente necessario);
- inviare pubblicità o messaggi non richiesti;
- inserire nelle informazioni dell'assistente contenuti illeciti, ingannevoli o che violano diritti di altri;
- provare a superare i limiti di sicurezza, accedere a dati di altri locali o sovraccaricare il servizio.

Se ciò accade, Ospite può sospendere il servizio dopo un avviso per email, o subito se c'è un rischio per la sicurezza o per altri clienti.

## 5. Prezzi e pagamenti

5.1 Il servizio prevede un **costo di attivazione** una tantum e un **canone mensile**, indicati nel modulo d'ordine, IVA esclusa. `[DA DECIDERE da Federico: oggi solo ipotesi in docs/ricerca-prezzi.md]`

5.2 Nessuna commissione sulle richieste o sui coperti.

5.3 Il canone si paga `[DA DECIDERE: in anticipo ogni mese / ogni anno; con quale metodo]`. Se un pagamento resta in ritardo oltre 15 giorni dopo un sollecito per email, Ospite può sospendere chat e avvisi; il Locale può comunque entrare nel pannello e **scaricare i suoi dati**.

5.4 Ospite può cambiare il canone con un preavviso di almeno 60 giorni per email; il Locale che non accetta può recedere prima che il nuovo prezzo si applichi.

## 6. Durata e recesso

6.1 Il contratto dura un mese dalla data di inizio e si rinnova ogni mese, salvo diverso accordo nel modulo d'ordine.

6.2 Il Locale può recedere in qualsiasi momento con un'email, con effetto alla fine del mese già pagato. Il costo di attivazione non si rimborsa, salvo che il servizio non sia mai stato messo in funzione per causa di Ospite.

6.3 Ospite può recedere con un preavviso di almeno 60 giorni per email.

## 7. Fine del contratto e dati

7.1 Fino a 30 giorni dopo la fine del contratto il Locale può entrare nel pannello e scaricare tutti i suoi dati (file CSV o JSON con richieste e cronologia).

7.2 Passati i 30 giorni, Ospite cancella i dati del Locale entro altri 30 giorni, come previsto dall'accordo sul trattamento dei dati, salvo obblighi di legge.

7.3 Durante il contratto le richieste dei clienti si cancellano da sole 24 mesi dopo la data dell'evento, e il Locale può cancellarne una in qualsiasi momento dal pannello.

## 8. Dati personali e cookie

8.1 Per i dati dei clienti del Locale, il Locale è **titolare** e Ospite **responsabile del trattamento**; le regole stanno nell'accordo art. 28, che è parte del contratto.

8.2 Il Locale aggiorna la propria informativa sulla privacy indicando la chat e il modulo di Ospite. Ospite fornisce un testo di esempio, in italiano e in inglese (`docs/bozze/informativa-locale-esempio.md`, da far verificare).

8.3 **Cookie:** il pulsante e la chat di Ospite **non salvano nulla sul dispositivo** dei clienti del Locale (niente cookie, niente memoria del browser) e non mandano i cookie del sito del Locale al server di Ospite. Per questo, per il solo pulsante di Ospite, il Locale non deve aggiungere voci al banner dei cookie. Questa promessa è controllata automaticamente a ogni modifica del codice (`gestionale/strumenti/telefono/schermate.mjs`, controllo «niente salvato sul dispositivo»). Il pannello del gestore usa un solo cookie tecnico di sessione. `[DA VERIFICARE con il professionista: conferma che non serve consenso]`

## 9. Disponibilità e assistenza

9.1 Ospite fa il possibile per tenere il servizio attivo, ma **non garantisce** che sia sempre disponibile o senza errori: dipende anche da fornitori terzi (hosting Cloudflare, servizio email, fornitore dell'IA). Gli interventi programmati si fanno se possibile di notte e con avviso.

9.2 Se la chat non funziona, il pulsante mostra comunque il modulo; se anche il modulo non funziona, il cliente vede un messaggio che lo invita a contattare il locale direttamente.

9.3 Assistenza per email a `[DA COMPLETARE: indirizzo]`, risposta entro 2 giorni lavorativi.

## 10. Proprietà

10.1 Il software, i modelli dei siti e il marchio restano di Ospite. Il Locale riceve il diritto di usarli per la durata del contratto.

10.2 Testi, logo, foto e menù che il Locale fornisce restano del Locale, che garantisce di poterli usare. Il Locale autorizza Ospite a usarli solo per erogare il servizio.

10.3 Ospite può citare il nome del Locale tra i clienti **solo con il suo consenso scritto**.

## 11. Responsabilità

11.1 Ospite risponde dei danni causati da dolo o colpa grave senza limiti (art. 1229 c.c.).

11.2 Negli altri casi la responsabilità di Ospite è limitata all'importo pagato dal Locale nei 12 mesi precedenti, e Ospite non risponde di mancati guadagni, prenotazioni perse o errori dell'assistente automatico su informazioni che il Locale non ha scritto o aggiornato.

11.3 Il Locale tiene indenne Ospite da pretese di terzi dovute a contenuti che il Locale ha inserito o a un uso non consentito del servizio.

## 12. Modifiche alle condizioni

Ospite può modificare queste condizioni con un avviso per email almeno 30 giorni prima. Se il Locale non accetta, può recedere senza penali prima che le modifiche si applichino.

## 13. Legge e foro

Legge italiana. Foro competente `[DA COMPLETARE: tribunale della sede di Ospite]`.

## 14. Approvazione specifica (artt. 1341 e 1342 c.c.)

Il Locale dichiara di approvare specificamente le clausole: 1.3 (modifiche del servizio), 4 (sospensione), 5.3 e 5.4 (sospensione per mancato pagamento, modifiche del canone), 6.3 (recesso di Ospite), 11.2 e 11.3 (limiti di responsabilità e manleva), 12 (modifiche delle condizioni), 13 (foro competente).

`[DA VERIFICARE con il professionista: elenco esatto delle clausole vessatorie e modo di firma valido online (doppio clic o firma elettronica)]`

---

## Domande per il professionista

1. Le clausole del punto 14 sono quelle giuste? Basta una doppia accettazione online o serve una firma elettronica?
2. Il limite di responsabilità del punto 11.2 è valido verso una microimpresa? Ci sono tutele da consumatore che si applicano comunque ai piccoli locali (per esempio sulle pratiche commerciali scorrette)?
3. Punto 2.2: quali obblighi del Regolamento UE sull'IA valgono per Ospite e per il Locale, e da quando?
4. Punto 8.3: confermare che, se il pulsante non salva nulla sul dispositivo, il Locale non deve chiedere consenso per Ospite.
5. Per i locali di Cambridge serve una versione inglese con legge inglese, o si può tenere quella italiana?
6. Rinnovo mensile tacito e recesso con email: forma corretta tra imprese?

## Da dove vengono i fatti

| Affermazione | Dove nel codice |
|---|---|
| Link di accesso 15 minuti, sessione 30 giorni | `gestionale/lib/accesso.ts` (`LINK_MINUTES`, `SESSION_DAYS`) |
| Accesso su invito e revoca immediata | `gestionale/lib/accesso.ts` (`gestoreAmmesso`), `gestionale/app/sessione.ts` |
| Tetti della chat (1.000 al mese, 30 all'ora per connessione) | `gestionale/lib/chat.ts` (`TETTO_MESE_PREDEFINITO`, `TETTO_ORA_IP`) |
| Avviso «assistente automatico» nella chat | `gestionale/public/ospite.js` (`chatIntro`) |
| Pulsante senza cookie, `credentials:"omit"` | `gestionale/public/ospite.js`; controllo in `gestionale/strumenti/telefono/schermate.mjs` |
| Richieste cancellate dopo 24 mesi | `gestionale/lib/richieste.ts` (`CONSERVAZIONE_RICHIESTE_MESI`) |
| Esportazione CSV/JSON e cancellazione singola | `gestionale/lib/esportazione.ts`, `gestionale/app/api/locale/route.ts` |
| Cancellazione di tutti i dati del locale a fine contratto | `gestionale/strumenti/fine-contratto.mjs` |
| Email di avviso senza dati di contatto del cliente | `gestionale/lib/notifiche.ts` |
