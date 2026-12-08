# Bozza · testo di esempio per l'informativa privacy del locale

> **Bozza da far verificare a un professionista. Non è un parere legale.**
> Scritta dall'agente l'8 dicembre 2026 leggendo il codice di `gestionale/` (branch `sviluppo`). È il «testo di esempio» promesso al punto 8.2 di `docs/bozze/condizioni-servizio.md`: il locale lo aggiunge alla **propria** informativa (il locale è il titolare dei dati dei suoi clienti, Ospite è il responsabile: vedi `docs/bozze/accordo-responsabile-trattamento.md`).
> Le parti `[DA COMPLETARE …]` le riempie il locale; le parti `[DA VERIFICARE …]` sono fatti sui fornitori non ancora controllati sulle pagine ufficiali.

## Come si usa

1. Il locale copia la sezione in italiano (o in inglese per i locali del Regno Unito) nella pagina privacy del suo sito, sotto una voce come «Richieste dal sito».
2. Riempie i segnaposto (nome del locale, contatto, base giuridica scelta con il suo consulente).
3. Se il locale ha un banner dei cookie, per il pulsante di Ospite non deve aggiungere nulla (punto 8.3 delle condizioni, ancora da confermare con il professionista).

## Da dove viene ogni frase (per il professionista e per i controlli futuri)

| Frase del testo | Dove si controlla nel codice |
|---|---|
| Dati raccolti: nome, email, data, numero di ospiti, note | `gestionale/db/schema.ts` (tabella `inquiries`), `gestionale/public/ospite.js` (campi del modulo) |
| La conversazione in chat non viene salvata da Ospite | `gestionale/lib/chat.ts` (commento in testa: la cronologia arriva a ogni messaggio dal browser e non si salva sul server) |
| Il testo della chat passa ad Anthropic per generare la risposta | `gestionale/lib/chat.ts`, funzione `chiamaAI` (`api.anthropic.com`) |
| Avviso «risposte da un assistente automatico» | `gestionale/public/ospite.js`, testo `chatIntro` |
| Niente cookie né memoria del browser dal pulsante | controllo «niente salvato sul dispositivo» in `gestionale/strumenti/telefono/schermate.mjs` |
| Indirizzo IP solo come impronta (HMAC con `OSPITE_IP_CHIAVE`), cancellata al più tardi nella notte dopo la scadenza del contatore | `gestionale/lib/richieste.ts` (`improntaIp`), `pulisciContatori` in `gestionale/lib/chat.ts`, chiamata ogni notte da `gestionale/worker/index.ts` |
| Cancellazione automatica dopo 24 mesi | pulizia notturna in `gestionale/worker/index.ts` |
| L'email di avviso al gestore non contiene i dati di contatto del cliente | `gestionale/lib/notifiche.ts` (passa solo locale, riferimento, data, ospiti) |

## Un buco trovato scrivendo questo testo

Il GDPR (art. 13) chiede di informare la persona quando si raccolgono i dati. **Aggiornamento dell'8 dicembre:** nelle impostazioni del locale c'è il campo «Indirizzo dell'informativa privacy (facoltativo)»; se il locale lo compila, il pulsante mostra il link «Come il locale tratta i tuoi dati: informativa privacy» (in inglese «How the restaurant uses your details: privacy notice») sotto «Invia al locale» e sotto la chat. Se il campo è vuoto il link non compare: al momento dell'attivazione va compilato (da aggiungere alla lista di controllo dell'attivazione). Codice: `gestionale/public/ospite.js`, `gestionale/lib/restaurant.ts`.

---

## Testo in italiano (da incollare nell'informativa del locale)

### Richieste dal sito: modulo e assistente in chat

Sul nostro sito puoi chiederci una prenotazione o informazioni con il pulsante «Ospite», compilando un modulo o scrivendo a un assistente in chat. Il servizio è fornito per nostro conto da `[DA COMPLETARE: nome e sede del fornitore di Ospite]`, che tratta i dati come **responsabile del trattamento** secondo un accordo scritto con noi.

**Quali dati raccogliamo.** Nome, indirizzo email, data dell'evento, numero di ospiti ed eventuali richieste particolari che scegli di scrivere. Ti chiediamo di non inserire nelle note dati che non servono alla richiesta. Se ci segnali un'allergia o un'esigenza alimentare, la usiamo solo per preparare la tua visita.

**Perché li usiamo.** Per rispondere alla tua richiesta, confermarla o proporti un'alternativa e organizzare la tua visita. Base giuridica: `[DA COMPLETARE con il consulente del locale: di solito misure precontrattuali richieste dall'interessato, art. 6.1.b GDPR; per le allergie, consenso esplicito, art. 9.2.a]`.

**L'assistente in chat.** Le risposte in chat sono scritte da un assistente automatico basato sull'intelligenza artificiale, con le informazioni che gli abbiamo dato noi; ogni prenotazione la confermiamo noi via email. Il testo della conversazione non viene conservato: è inviato ad Anthropic (fornitore del modello di intelligenza artificiale, Stati Uniti) solo per generare la risposta. `[DA VERIFICARE: conservazione dei dati dell'API di Anthropic e garanzia per il trasferimento negli Stati Uniti]` Quando confermi una richiesta in chat, salviamo solo i dati elencati sopra.

**Dove e per quanto.** I dati sono conservati sui server di Cloudflare `[DA VERIFICARE: posizione del database]` e cancellati automaticamente quando sono passati 24 mesi sia dall'invio sia dalla data dell'evento. Possiamo cancellarli prima se ce lo chiedi.

**Chi li vede.** Solo il personale del nostro locale e il fornitore del servizio quando serve per assistenza o sicurezza. Per avvisarci di una nuova richiesta usiamo un servizio email `[DA COMPLETARE: Brevo o Resend]`; quell'email non contiene il tuo nome né i tuoi contatti. Non vendiamo i dati e non li usiamo per pubblicità.

**Cookie.** Il pulsante e la chat non salvano nulla sul tuo dispositivo: niente cookie e niente memoria del browser. Per proteggere il servizio dagli abusi conserviamo solo un'impronta cifrata del tuo indirizzo IP, non l'indirizzo, e la cancelliamo al più tardi nella notte successiva.

**I tuoi diritti.** Puoi chiederci di vedere, correggere o cancellare i tuoi dati, o di limitarne l'uso, scrivendo a `[DA COMPLETARE: email del locale]`. Puoi anche presentare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).

---

## English text (for restaurants in the United Kingdom)

> UK version: the restaurant is the controller under UK GDPR; complaints go to the ICO. `[DA VERIFICARE con il professionista: adattamenti per il Regno Unito, trasferimenti internazionali dal Regno Unito]`

### Requests from our website: form and chat assistant

On our website you can ask us for a booking or information with the «Ospite» button, by filling in a form or writing to a chat assistant. The service is provided on our behalf by `[TO COMPLETE: name and address of the Ospite provider]`, which processes the data as our **processor** under a written agreement with us.

**What we collect.** Your name, email address, the date of your visit, the number of guests and any special requests you choose to write. Please do not include anything in the notes that is not needed for your request. If you tell us about an allergy or a dietary need, we use it only to prepare for your visit.

**Why we use it.** To reply to your request, confirm it or suggest an alternative, and organise your visit. Lawful basis: `[TO COMPLETE with the restaurant's adviser: usually steps taken at your request before a contract, Article 6(1)(b) UK GDPR; for allergies, explicit consent, Article 9(2)(a)]`.

**The chat assistant.** Chat replies are written by an automated assistant powered by artificial intelligence, using information we have given it; we confirm every booking ourselves by email. The conversation is not stored: it is sent to Anthropic (the provider of the AI model, United States) only to generate the reply. `[DA VERIFICARE: Anthropic API data retention and transfer safeguard]` When you confirm a request in the chat, we keep only the details listed above.

**Where and for how long.** The data is stored on Cloudflare's servers `[DA VERIFICARE: database location]` and deleted automatically once 24 months have passed since both the request and the date of the visit. We can delete it sooner if you ask.

**Who sees it.** Only our staff, and the service provider when needed for support or security. To alert us to a new request we use an email service `[TO COMPLETE: Brevo or Resend]`; that email does not contain your name or contact details. We do not sell your data or use it for advertising.

**Cookies.** The button and the chat do not store anything on your device: no cookies and no browser storage. To protect the service from abuse we keep only an encrypted fingerprint of your IP address, not the address itself, and delete it by the following night at the latest.

**Your rights.** You can ask us to access, correct or delete your data, or to restrict its use, by writing to `[TO COMPLETE: restaurant's email]`. You can also complain to the Information Commissioner's Office (ico.org.uk).
