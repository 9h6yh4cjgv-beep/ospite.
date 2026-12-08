# Bozza · accordo di nomina a responsabile del trattamento (art. 28 GDPR)

> **Bozza da far verificare a un professionista. Non è un parere legale e non va firmato né inviato così.**
> Scritta dall'agente il 7 dicembre 2026 leggendo il codice di `gestionale/` (branch `sviluppo`). Le parti tra `[DA COMPLETARE …]` le decide Federico con il professionista; le parti `[DA VERIFICARE …]` sono fatti sui fornitori che l'agente non ha controllato sulle pagine ufficiali.

## Perché serve

Quando un ristorante usa Ospite, i dati dei suoi clienti (nome, email, data, numero di persone, note) sono **del ristorante**: il ristorante è il *titolare*. Ospite li conserva e li tratta per conto del ristorante, quindi è *responsabile del trattamento*. Il GDPR (art. 28) chiede un accordo scritto tra i due prima di cominciare. Vale anche nel Regno Unito (UK GDPR, art. 28) per i locali di Cambridge: lì servirà una versione in inglese.

Va firmato con ogni locale **prima** del pilota (insieme all'autorizzazione scritta prevista in `CLAUDE.md`).

## Note per il professionista (cosa l'agente non ha potuto decidere)

1. Forma dell'attività di Federico e dati del responsabile (dipende dalla Fase 5 del piano).
2. Se usare le **clausole contrattuali tipo** della Commissione europea (decisione di esecuzione (UE) 2021/915) come base al posto di questo testo libero.
3. Durata di conservazione di 24 mesi: va bene come valore predefinito o il locale deve poterla scegliere?
4. Trasferimenti fuori dall'UE (Cloudflare, Anthropic, fornitore email): quale base (Data Privacy Framework UE-USA o clausole tipo) e quali documenti dei fornitori citare.
5. Versione per il Regno Unito: stesso testo tradotto, o modello ICO.
6. Tempo per avvisare il locale di una violazione dei dati: l'agente propone 48 ore (il GDPR chiede al titolare di avvisare il Garante entro 72 ore).

---

## Testo proposto

**Tra**
- il Ristorante `[DA COMPLETARE: ragione sociale, sede, P.IVA, legale rappresentante]` («Titolare»),
- e `[DA COMPLETARE: Federico Melis / forma dell'attività, sede, P.IVA]`, che offre il servizio Ospite («Responsabile»),

collegato al contratto di servizio Ospite firmato il `[DA COMPLETARE]` («Contratto»).

### 1. Oggetto

Il Titolare nomina il Responsabile per i trattamenti necessari a fornire Ospite: ricevere le richieste dei clienti dal sito del ristorante (modulo e assistente in chat), conservarle, mostrarle al personale autorizzato del ristorante nel gestionale, avvisare il gestore per email, tenere la cronologia degli stati e l'agenda.

### 2. Dati e persone interessate

| Chi | Quali dati | Da dove |
|---|---|---|
| Clienti del ristorante | nome, email, data dell'evento, numero di persone, note libere scritte dal cliente, data e ora di invio, riferimento della richiesta | modulo o chat sul sito del ristorante |
| Clienti che usano la chat | testo della conversazione | la chat; **non salvato** da Ospite, passa solo al fornitore dell'AI per generare la risposta |
| Visitatori del sito del ristorante | impronta dell'indirizzo IP (HMAC con chiave segreta, non l'indirizzo) | contatori anti-abuso, cancellati in giornata |
| Gestori e personale del ristorante | email, data di creazione dell'account, sessioni di accesso (solo impronta del token), chi ha cambiato lo stato di una richiesta | accesso al gestionale |

Il Titolare non deve chiedere ai clienti, tramite Ospite, dati particolari (art. 9: salute, religione…). Le note libere possono contenerne per iniziativa del cliente (per esempio un'allergia): il Responsabile le tratta solo per mostrarle al ristorante. `[DA VERIFICARE con il professionista: serve una frase specifica sulle allergie?]`

### 3. Istruzioni

Il Responsabile tratta i dati solo per fornire Ospite secondo il Contratto e le istruzioni scritte del Titolare. Non li usa per scopi propri: niente pubblicità, niente vendita, niente profili, niente addestramento di modelli di AI. Se un'istruzione gli sembra contraria alla legge, lo dice subito al Titolare.

### 4. Durata della conservazione

Valori applicati oggi dal codice (pulizia automatica ogni notte, `gestionale/worker/index.ts`):

| Dato | Quanto resta |
|---|---|
| Richieste dei clienti e loro cronologia | fino a quando sia la data di invio sia la data dell'evento sono più vecchie di **24 mesi** |
| Conversazioni in chat | non salvate da Ospite |
| Contatori anti-abuso (impronte IP) | fino alla fine dell'ora o del giorno a cui si riferiscono, poi cancellati nella notte |
| Link di accesso del gestore | 15 minuti, monouso |
| Sessioni del gestore | 30 giorni |
| Email di avviso al gestore | restano nella casella del gestore; per scelta **non contengono** nome, email, telefono o note del cliente |

`[DA COMPLETARE: copie di sicurezza del database — quanto restano su Cloudflare D1 (funzione «Time Travel»)]` `[DA VERIFICARE: durata predefinita sulla pagina ufficiale di Cloudflare]`

### 5. Riservatezza

Accedono ai dati solo il Responsabile e le persone da lui autorizzate, vincolate alla riservatezza, e solo quando serve (assistenza chiesta dal Titolare, guasti, sicurezza).

### 6. Misure di sicurezza (art. 32)

Misure già presenti nel codice e provate con test simulati (non ancora con una prova ospitata):
- ogni gestore vede e modifica **solo il proprio locale** (test con due gestori);
- accesso con link via email valido 15 minuti e usabile una volta; token e sessioni salvati solo come impronta, mai in chiaro; cookie `HttpOnly`, `Secure`, `SameSite=Lax`;
- connessione cifrata (HTTPS) e intestazioni di sicurezza su ogni risposta;
- indirizzi IP mai salvati in chiaro (impronta con chiave segreta);
- limiti di invio per connessione e per locale contro gli abusi e i costi;
- nessun dato personale nei registri del server (solo conteggi);
- chiavi e segreti fuori dal codice, solo come segreti del fornitore di hosting;
- cancellazione automatica secondo la tabella del punto 4.

### 7. Sub-responsabili

Il Titolare autorizza in modo generale i sub-responsabili qui sotto. Il Responsabile avvisa il Titolare per email almeno 30 giorni prima di aggiungerne o cambiarne uno; il Titolare può opporsi e, se non si trova una soluzione, recedere dal Contratto senza penali.

| Fornitore | Per cosa | Dati | Dove |
|---|---|---|---|
| Cloudflare (Workers e D1) | hosting del gestionale e del database | tutti quelli del punto 2 | `[DA VERIFICARE: posizione del database D1 — scegliere l'UE al primo deploy se possibile]` |
| Brevo **oppure** Resend (uno solo, scelto al deploy) | email di accesso e di avviso al gestore | email del gestore, nome del locale, riferimento, data e numero di persone; **nessun** dato di contatto del cliente | `[DA VERIFICARE]` |
| Anthropic (API di Claude) | risposte dell'assistente in chat | testo della conversazione e, alla conferma, i dati della richiesta | Stati Uniti `[DA VERIFICARE: conservazione dei dati dell'API e uso per l'addestramento secondo le condizioni commerciali]` |

Ai sub-responsabili il Responsabile impone obblighi di protezione dei dati equivalenti a questo accordo (in pratica: gli accordi sul trattamento dei dati che ciascun fornitore offre ai clienti). `[DA COMPLETARE: link ai DPA dei tre fornitori]`

### 8. Trasferimenti fuori dallo Spazio economico europeo

Avvengono solo verso i sub-responsabili del punto 7 e solo con una garanzia prevista dal GDPR (capo V). `[DA COMPLETARE con il professionista: quale garanzia per ciascun fornitore]`

### 9. Aiuto al Titolare con i diritti dei clienti

Se un cliente chiede di vedere, correggere o cancellare i suoi dati, il Titolare risponde; il Responsabile lo aiuta entro 5 giorni lavorativi. Se la richiesta arriva al Responsabile, la gira al Titolare senza rispondere nel merito.

> **Stato al 7 dicembre:** il gestore può **cancellare una singola richiesta** dal pannello (scheda della richiesta → «Cancella richiesta», con il nome del cliente da riscrivere come conferma; spariscono anche la cronologia e l'agenda). Dall'8 dicembre può anche **scaricare tutti i dati del locale** (sezione «Dati del locale»: file CSV per Excel o file JSON con la cronologia), senza chiedere al Responsabile.

### 10. Violazioni dei dati

Il Responsabile avvisa il Titolare **entro 48 ore** da quando scopre una violazione che riguarda i suoi dati, con quello che sa: cosa è successo, quali dati e quante persone, conseguenze probabili, cosa ha fatto per rimediare. Completa le informazioni appena le ha. La notifica al Garante e ai clienti resta del Titolare.

### 11. Controlli

Il Responsabile mette a disposizione le informazioni per dimostrare di rispettare questo accordo e consente verifiche del Titolare (o di un incaricato vincolato alla riservatezza), con preavviso di almeno 30 giorni e non più di una volta l'anno, salvo violazioni.

### 12. Fine del Contratto

Alla fine del Contratto il Titolare può chiedere entro 30 giorni l'esportazione dei suoi dati. Dopo, il Responsabile cancella i dati del locale entro altri 30 giorni (copie di sicurezza comprese, appena scadono), salvo obblighi di legge, e lo conferma per email.

> **Stato all'8 dicembre:** la cancellazione completa di un locale (richieste, cronologia, contatori, account del gestore) si fa con `gestionale/strumenti/fine-contratto.mjs`, provato su un database di prova, non ancora su quello vero.

### 13. Varie

Questo accordo dura quanto il Contratto. In caso di contrasto, per la protezione dei dati prevale questo accordo. Legge italiana; foro `[DA COMPLETARE]`.

Luogo e data · Firma del Titolare · Firma del Responsabile
