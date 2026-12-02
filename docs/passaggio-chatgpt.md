# Ospite · Passaggio di consegne a Claude
**Federico Melis · Situazione verificata il 2 dicembre 2026 · Obiettivo di lancio 10 gennaio 2027**

## Da dove ripartire
Ospite aiuta un ristoratore a ricevere e gestire le richieste che arrivano dal suo sito. Oggi puoi aprire il sito fittizio Trattoria Ginepro, parlare con il widget, inviare una richiesta di gruppo e ottenere un riferimento. Durante la prova ospitata il servizio che alimenta la dashboard ha recuperato proprio quella richiesta, ne ha salvato la conferma e ha aggiornato l’agenda. Il prossimo risultato importante è vedere un gestore fare lo stesso sul telefono con il suo account, uscire e ritrovare tutto. Poi occorre ripetere il percorso presso un ristorante che abbia autorizzato l’installazione.

| Dove andare | A cosa serve |
|---|---|
| [Trattoria Ginepro](https://ginepro-trattoria-demo.q7z529rxy8.chatgpt.site) | Sito HTTPS del ristorante fittizio. Aprire **Parla con Ospite → Gruppi ed eventi**. Usare solo dati inventati. |
| [Dashboard Ginepro](https://getospite.q7z529rxy8.chatgpt.site/gestione/ginepro) | Area dedicata alla prova. Cercare la ricevuta in **Prove**. L’accesso personale previsto è quello di Federico. |
| [Gestionale del proprio locale](https://getospite.q7z529rxy8.chatgpt.site/gestione) | Accesso personale e configurazione del ristorante. È un percorso distinto da Ginepro. |
| [Demo originale La Corte](https://getospite.q7z529rxy8.chatgpt.site/demo.html) | Dimostrazione commerciale interattiva. Salva nel browser e simula le risposte. |
| [Guida pilota e video senza volto](https://getospite.q7z529rxy8.chatgpt.site/pilota/) | Scheda in inglese per una prova di circa 10 minuti e video illustrativo di 24 secondi. |
| [Pagina di lavoro originale](https://chatgpt.com/space/page_28853813368c8191abca9988f8dee258) | Storico in «Lavoro Ospite» e indicazioni del coordinatore in «Decisioni per Federico». La sezione tecnica letta per il trasferimento arrivava alla v9. Questo documento include anche il successivo collaudo v11. |

## 1. Il prodotto che vuole Federico
Il cliente è il ristorante. Il visitatore fa una domanda o lascia una richiesta direttamente sul sito dove si trova, senza creare un account. Il ristoratore accede alla propria app, identifica il proprio locale e segue richieste, stato, cronologia e numeri. Vuole poter riprendere il lavoro dopo il logout e da un altro dispositivo. Ogni locale deve vedere i propri dati.

Federico vuole un’app gestionale per chi lavora nel locale e un assistente integrabile nel sito che il locale già usa. Oggi il gestionale è un’app web. Tra le consegne verificate non figura un’app distribuita su App Store o Google Play. La personalizzazione già presente riguarda nome del locale, dominio e informazioni per i clienti. Menu, tono di voce, servizi, regole e risposte più articolate sono parte della direzione di prodotto.

La prima utilità concreta è la gestione delle richieste per gruppi, cene private, eventi e catering. La disponibilità di un tavolo, un prezzo speciale, allergie, reclami e decisioni sul personale restano affidati al responsabile. Il termine «Confermata» registra una decisione del gestore. Una prenotazione automatica con controllo della disponibilità richiederebbe l’integrazione con il sistema effettivamente usato dal locale.

Nella chat iniziale era stata delineata una progressione in cinque fasi: assistente sul sito, centro operativo per il ristoratore, automazioni su regole approvate, piattaforma multi-locale, eventuale rete Ospite. Federico vorrebbe poter attivare dall’app servizi semplici in base alle esigenze del ristorante. La prima integrazione discussa è il calendario personale del gestore.

## 2. Che cosa è stato realizzato
| Quando | Consegna | Portata della prova |
|---|---|---|
| 14 ottobre · prima demo, poi v3 | Marchio Ospite, colori, tipografia, navigazione e mobile rifiniti. Logo, favicon, anteprima social e messaggio «Meno messaggi. Più tempo per i tuoi ospiti». Ristorante dimostrativo La Corte. | Chat guidata su orari, menù, richieste tavoli, allergie ed eventi. Preventivo indicativo e salvataggio locale nel browser. |
| 24–25 novembre · v4–v5 | Area personale, archivio server, stati, cronologia, conteggi e separazione tra richieste ordinarie, prove e storico. Configurazione del dominio e snippet per locale. | Test locali con due gestori simulati. Il primo tentativo da una pagina esterna evidenzia che lo script ospitato sul gestionale privato richiede il login. |
| 27–29 novembre · v6–v7 | Servizio pubblico separato per il widget. Il gestionale recupera e archivia le richieste del locale. Agenda delle conferme e servizio di esportazione calendario. | Un browser anonimo su una pagina di collaudo esterna raggiunge l’ingresso ospitato. La prima verifica del gestore usa identità simulate e archivio locale. |
| 30 novembre · gestionale v8 / ingresso v2 | Il cliente riceve un riferimento confrontabile con quello del gestore. I reinvii della stessa richiesta conservano il riferimento. | Sul servizio ospitato il primo invio restituisce 201 e i reinvii 200 con un solo record. In locale due ristoranti possono usare la stessa ricevuta del browser senza confondere i dati. |
| 2 dicembre, mattina · v9 | Ricerca per riferimento su tutte le date della vista, dettagli e ultime 20 attività. I contatori restano legati al periodo selezionato. | 8 test locali superati. Due richieste sintetiche del 30 novembre, entrambe per 25 persone, erano ancora presenti nell’ingresso ospitato. |
| 2 dicembre, pomeriggio · gestionale v10–v11 / ingresso v3 / Ginepro v1 | Mini sito esterno con widget, spazio di prova dedicato, correzione del collegamento fra ingresso e gestionale e testo specifico per la ricevuta di prova. | Invio anonimo dal vero sito HTTPS, recupero e cambio stato tramite l’API ospitata del gestionale, riapertura e agenda. 9 test locali superati. |

**La Corte, demo commerciale.** Il configuratore propone aperitivo €30, Convivio €45 e degustazione €65 a persona, con bevande facoltative a €12. Accetta gruppi da 8 a 50 persone e mostra il totale indicativo. Esempio: 25 × €45 = €1.125. La vetrina simula chat, preventivi e inbox. Le proposte, le conversazioni e il loro valore nella demo restano locali al browser. I prezzi sono esempi di menù del ristorante fittizio.

**Ginepro, widget collegato.** Il widget risponde con le informazioni configurate e apre il modulo gruppi ed eventi. Raccoglie nome, email, data, numero di persone e note. Restituisce la ricevuta dopo il salvataggio. Nel test Ginepro l’importo di €1.125 è stato scritto nelle note sulla base del menù da €45. Il configuratore a pacchetti è verificato in La Corte. Un assistente basato su un modello AI generativo attivo nel widget non risulta verificato.

**Pannello del ristoratore.** Le viste sono «Dal sito del locale», «Prove» e «Storico v4». Il periodo può essere 7 giorni, 30 giorni o dall’inizio. Le metriche contano ricevute, da seguire e confermate. «Da seguire» comprende «Da valutare» e «In lavorazione». Gli altri stati sono «Confermata» e «Archiviata». L’agenda colloca le conferme nel giorno dell’evento. L’opzione calendario genera un file .ics importabile, anche in Google Calendar. Per una modifica successiva occorre aggiornare la copia importata. La sincronizzazione automatica Google a due vie è una richiesta futura.

## 3. La prova concreta da mostrare
**Record di prova** `7ff88a8e-8518-459d-b9fc-5044aa435262`. «Cena di prova Ginepro», 12 dicembre 2026, 25 ospiti, menù €45, totale indicativo €1.125. Nome e recapito inventati. Il sito ha mostrato le informazioni del locale e il browser ha inviato la richiesta anonima. Un secondo client, con accesso tecnico temporaneo circoscritto a Ginepro, ha ritrovato lo stesso riferimento sul servizio ospitato del gestionale.

| Momento | Ricevute | Da seguire | Confermate |
|---|---:|---:|---:|
| Vista Prove prima dell’invio | 0 | 0 | 0 |
| Dopo la ricezione | 1 | 1 | 0 |
| Dopo la conferma e la riapertura | 1 | 0 | 1 |
| Vista ordinaria al termine | 0 | 0 | 0 |

La cronologia conservava «Da valutare → In lavorazione → Confermata». L’agenda del 12 dicembre mostrava **1 evento e 25 ospiti**. Per questo passaggio di consegne è stato ricontrollato anche l’archivio ospitato: record confermato, origine Ginepro, canale di prova, tre stati e avvenuta presa in carico dall’ingresso. Il secondo client era tecnico. La prova personale di Federico da un secondo dispositivo e l’isolamento dal vivo tra due persone con account distinti sono ancora da documentare.

**Livello delle evidenze al 2 dicembre:** un sito dimostrativo esterno HTTPS con widget verificato; due locali con identità simulate nei test locali; zero installazioni documentate sul dominio di un ristorante cliente; zero locali pilota con prova conclusa documentata. Notifica recapitata a personale reale, incasso e prenotazione su un gestionale esterno restano da verificare.

## 4. Come si installa e come si lavora sui sorgenti
1. Il responsabile autorizza la pagina da modificare, indica il dominio HTTPS preciso, approva nome, orari, informazioni pubbliche e gestione dei gruppi. Per una notifica servono anche canale e destinatario concordati.
2. Il gestore accede a Ospite, configura il locale e copia il codice generato. Federico o il webmaster lo inserisce nel footer o nel campo codice personalizzato del sito. Conservare la versione della pagina precedente per poter ripristinarla.
3. Aprire il dominio autorizzato dal punto di vista di un visitatore e inviare una richiesta sintetica. Il gestore controlla ricevuta, provenienza, contatori, stati e agenda sul secondo dispositivo. Solo a questo punto segnare l’installazione come verificata su quel dominio.

Esempio di forma dello snippet. Per ogni ristorante copiare l’identificativo generato dal suo pannello.
```html
<script defer src="https://ospite-ingresso.q7z529rxy8.chatgpt.site/ospite.js"
        data-locale="ID_GENERATO_PER_QUESTO_LOCALE"></script>
```

| Cartella nell’archivio | Progetto Sites | Versione e commit verificati |
|---|---|---|
| `gestionale/` | `appgprj_6acfaba6cac4819182b39a0a899b0e1f` | v11 · `3ab3bc6246fff98470624b53d9845a762095dc39` |
| `ingresso/` | `appgprj_6b094464dacc8191b6b89c5fa30ca41f` | v3 · `729884ea491e490221dbb4ef65a5da4f4f7d288b` |
| `trattoria-ginepro/` | `appgprj_6b1034c7b03c8191808ca0e268c83137` | v1 · `a489a2c4d1f5a14db64ee57a9956cc3df6b6a762` |

Gestionale e ingresso usano TypeScript, React/Next con Vinext, Cloudflare Workers e due archivi D1. Il mini sito è statico. L’ingresso associa il locale al dominio registrato, registra la richiesta e gestisce i reinvii. All’apertura o all’aggiornamento del pannello, il gestionale recupera le richieste pertinenti, le salva e conferma la ricezione all’ingresso. Non è un sistema di notifiche push. I filtri per locale si applicano sul server. L’accesso personale usa l’identità fornita dal servizio di hosting.

**Accesso da ricontrollare prima del pilota.** Le prime consegne descrivevano il progetto gestionale come privato. Alla lettura per questa consegna Sites indica visibilità di progetto «public» per tutti e tre i siti. Il codice del gestionale richiede comunque identità per le aree personali e applica controlli specifici per Ginepro. Dal client tecnico usato per il riepilogo le richieste anonime al sito principale hanno restituito HTTP 403 anche sulla home: quel riscontro da solo non dimostra l’isolamento tra gestori. Verificare dal browser pubblico, poi con gli account A e B prima di trattare dati reali. La visibilità di progetto e la possibilità di leggere richieste private sono due controlli distinti.

**Dove iniziare nel codice**
- Gestionale: `app/api/locale/route.ts`, `lib/guest-inbox.ts`, `app/gestione/dashboard.tsx`, `app/gestione/agenda.tsx`, `app/chatgpt-auth.ts`, `lib/ginepro.ts`.
- Ingresso: `public/ospite.js`, `app/api/widget/[key]/route.ts`, `app/api/exchange/[key]/route.ts`.
- Entrambi i servizi: `db/schema.ts`, `drizzle/`, `.openai/hosting.json`. Mini sito: `dist/index.html`, `dist/locale.js`. Video e scheda: `gestionale/public/pilota/`.

Dalle tre cartelle affiancate, con dipendenze del progetto installate e una versione di Node supportata dal relativo package.json, eseguire dal gestionale:
```bash
OSPITE_INGRESS_CHECKOUT=../ingresso node --test tests/*.test.cjs
```
Controllare anche TypeScript e build. I nove test coprono recupero dopo reinvio, due locali, archivi su disco, cronologia, agenda, esportazione calendario, ricerca per riferimento e accesso circoscritto a Ginepro. Il file `VERSIONI-SHA256.txt` nell’archivio identifica i tre commit e permette di controllare i 198 file esportati. Le copie contengono i sorgenti versionati, non i database ospitati né le credenziali di esecuzione. In un altro hosting vanno configurati identità, archivi, segreti, indirizzi dei servizi e domini ammessi. Una conversazione Claude da sola non conferisce accesso ai progetti Sites, a una sessione ChatGPT o ai dati ospitati.

## 5. Come dovrebbe guadagnare Ospite
**Le decisioni di Federico.** Federico crea il prodotto, cura le automazioni e l’installazione e punta a un canone mensile per locale. Su un sito già esistente può vendere direttamente il servizio. Su un nuovo sito, suo fratello e un amico possono trovare il cliente, costruire il sito e ricevere una percentuale per il lavoro portato. Era stata proposta una fatturazione distinta del sito da parte dei partner e di attivazione e canone Ospite da parte di Federico. Restano da formalizzare proprietà del marchio e del codice, assistenza, rinnovi, personalizzazioni extra e commissioni.

**Esempio economico discusso il 14 ottobre, da negoziare.** €500 di installazione e €99 al mese. Per un cliente portato dai partner, ipotesi del **25% complessivo** dell’installazione (€125 totali per i due) più **15% complessivo del canone** per i primi 12 mesi (€14,85 al mese). Per i clienti diretti di Federico era stato ipotizzato il 100% dei ricavi Ospite prima dei costi. Le quote individuali tra fratello e amico, i prezzi definitivi e gli accordi firmati sono aperti.

| Voce | Stime di lavoro discusse a ottobre, senza consuntivi |
|---|---|
| Avvio | Dominio €10–40/anno; materiali commerciali €0–100. Sviluppo, assistenza professionale e contratti da preventivare. |
| Tecnologia condivisa | Ordine di grandezza indicato €10–145/mese. Le voci discusse includevano hosting, archivio, email di servizio, casella aziendale, monitoraggio, backup e strumenti di sviluppo facoltativi. |
| Variabili per cliente | AI ipotizzata €5–20/mese. Da misurare anche email, eventuali SMS/WhatsApp/chiamate, integrazioni, pagamenti e assistenza. |
| Lavoro di installazione | Ipotesi 5–11 ore. A €25/ora equivale a €125–275 di lavoro prima degli altri costi. |

L’agente commerciale immaginato da Federico dovrebbe individuare ristoranti senza sito, preparare una proposta di sito con Ospite e proporre installazione e abbonamento. È un secondo canale rispetto al widget per chi ha già il sito. Lo scouting dei dieci candidati sotto è lavoro preparatorio per il pilota, mentre un agente autonomo che costruisce, invia o vende siti resta da realizzare.

**Mercato e avvio.** Nella precedente chat Federico ha chiesto di organizzare la partenza in Italia. Cambridge è la zona in cui è stata fatta la prima selezione per i test. Sono due informazioni compatibili. Temi già messi in lista per l’apertura: chiarire dove sarà svolta e gestita l’attività, verificare la situazione Italia–Regno Unito con professionisti competenti, scegliere forma, inquadramento, previdenza e fatturazione, preparare accordo partner, condizioni di servizio e gestione dei dati. Nessuna apertura fiscale, autorizzazione, vendita o fattura risulta documentata in questo passaggio.

## 6. Materiale commerciale e locale pilota
La direzione di Federico è vendere senza mostrare il volto. Marchio Ospite, registrazione dello schermo, richiesta dimostrativa e contatto firmato sono il percorso discusso. Il primo piano in 30 giorni prevedeva offerta e responsabilità nei giorni 1–3, preparazione tecnica nei giorni 4–10, configurazione e test nei giorni 11–17, attività commerciale nei giorni 18–30. È un piano storico. Il materiale già pronto è il video di 24 secondi, la guida pilota in inglese, il copione per una prova di un minuto e una bozza di invito.

Candidati con sito esistente, individuati per le loro procedure di gruppo o eventi. Primo candidato storico: Cambridge Chop House. I link riportano le fonti usate nella selezione. Nessuna adesione è documentata.

- [Cambridge Chop House](https://cambridgechophouse.co.uk/faq)
- [Galleria](https://galleriacambridge.co.uk/reservations/)
- [Market House](https://markethouse.co.uk/private-bookings)
- [Parker’s Tavern](https://parkerstavern.com/private-hire/)
- [The Oak Bistro](https://www.theoakbistro.co.uk/book)
- [Restaurant 22](https://www.restaurant22.co.uk/private-dining-hire/)
- [Pint Shop](https://pintshop.co.uk/locations/cambridge/)
- [Six Cambridge](https://www.sixcambridge.co.uk/private-dining-parties-events/)
- [Browns Cambridge](https://www.browns-restaurants.co.uk/restaurants/eastofengland/cambridge/privatedining)
- [The Ivy Cambridge](https://ivycollection.com/private-dining-near-me/the-ivy-south-east/the-ivy-cambridge-brasserie/the-boat-room/)

**Invito in bozza per Cambridge Chop House, mai conteggiato come contatto.** “Hi Cambridge Chop House team, I’m Federico, based in Cambridge. Your group booking guidance asks guests to email the date, venue and party size. I’m testing Ospite, a small assistant that collects those details on your website and puts each enquiry in a private inbox for your team. Would you be open to a ten-minute walkthrough with a fictional group of 25? I’d like to learn what else you need before you can quote. The first walkthrough needs no changes to your website. Best, Federico”

**Copione senza volto.** Mostrare il sito con la dicitura di prova. «Un cliente vuole organizzare una cena per 25 persone. Lascia data e recapito e riceve questo riferimento». Passare al pannello, far cercare la richiesta al gestore, poi farla confermare e riaprire nell’agenda. Registrare tempo di presa in carico, primo punto in cui serve aiuto e dettaglio mancante per preparare un’offerta. Una bozza, un candidato o una ripetizione da parte della stessa persona non valgono come una nuova adesione.

## 7. Prossime prove e scadenze di Federico
| Tappa | Consegna attesa |
|---|---|
| 6 dicembre 2026 | Prova su due dispositivi con account veri e autorizzati. A vede la sua richiesta dopo logout e nuovo login; B vede solo i propri dati. Verificare anche i valori di partenza e di arrivo delle due viste. |
| 20 dicembre | Un ristorante pilota tenta il percorso. Segnare chi ha iniziato, chi ha finito senza aiuto, dove serve assistenza, tempo impiegato e feedback effettivo. |
| 3 gennaio 2027 | Ripetere i test dopo le correzioni. Verificare arrivo della notifica al destinatario concordato con il locale. |
| 8 gennaio | Raccomandazione per Ospite basata sulle prove, con problemi che impediscono l’apertura. |
| 10 gennaio | Federico decide se aprire, aprire con limiti o proseguire il pilota. La data è un obiettivo, non un rilascio già garantito. |

**Prima sessione su Claude.** Apri la ricevuta già esistente prima di crearne un’altra. Registra data, versione, dominio, codice del partecipante, browser e dispositivo. Annota valori iniziali di A e B. Esegui l’invio anonimo di una nuova richiesta di prova. Atteso dopo ricezione per A: ricevute +1, da seguire +1. Dopo la conferma: ricevute +1, confermate +1 e da seguire al valore iniziale. L’agenda del giorno guadagna 25 ospiti. Dopo logout e login deve tornare lo stesso riferimento con la stessa cronologia. Con B verificare visibilità, attività e conteggi; anche i numeri ordinari restano separati. Per l’installazione vera serve il permesso del responsabile sul dominio preciso e una verifica eseguita lì.

## 8. Prompt pronto da incollare in Claude
> Mi chiamo Federico Melis. Da oggi lavoriamo su Ospite qui su Claude. UniMate resta su ChatGPT. Leggi questo dossier e, se disponibili, i tre progetti sorgente allegati. Sei il mio responsabile prodotto e tecnico per Ospite. Rispondimi in italiano semplice, con azioni verificabili e una decisione alla volta quando serve il mio intervento.
>
> Ospite deve aiutare un ristoratore a gestire le richieste ricevute dal proprio sito. Il cliente usa il widget senza login. Il gestore entra con il suo account, vede soltanto il proprio locale e ritrova richieste, stato, attività, agenda e numeri da un altro dispositivo. Deve poter personalizzare l’assistente e attivare servizi semplici. Il modello commerciale è attivazione più canone. Io curo prodotto e installazione; mio fratello e un amico possono portare clienti e costruire siti. Prezzi e percentuali nel dossier sono ipotesi. Vogliamo partire in Italia, presentare la demo senza volto e usare i candidati già selezionati come possibili pilot.
>
> Parti dalla v11 del gestionale, dalla v3 del widget e dalla v1 di Trattoria Ginepro. Sul mini sito è arrivata davvero una richiesta di 25 persone a €45. Il servizio del gestionale ha conservato riferimento, stati e agenda; la conferma è stata eseguita con un accesso tecnico di prova. Il riferimento da cercare è 7ff88a8e-8518-459d-b9fc-5044aa435262. Sul browser del ristoratore restano da misurare il login personale, il recupero su un secondo dispositivo e l’isolamento con un secondo gestore. La Corte è la vecchia demo locale. L’esportazione calendario attuale è un file .ics. AI generativa, disponibilità tavoli in tempo reale, sincronizzazione Google automatica e notifiche recapitate al personale richiedono verifiche o sviluppo.
>
> Nella prima sessione identifica i file e gli accessi che puoi effettivamente usare. Verifica la corrispondenza delle versioni, esegui i test se puoi e prepara o svolgi la prova del 6 dicembre con i criteri numerici del dossier. Se manca un account, chiedimi soltanto l’azione indispensabile e completa una verifica indipendente. Documenta separatamente prove ospitate, test simulati e prove presso un cliente. Registra versione, risultato osservato, evidenza e prossimo passo. Per la prima sessione voglio un risultato concreto senza ripartire da zero.
>
> Usa dati fittizi finché un locale autorizza il pilot. Mantieni l’accesso attuale e proteggi le informazioni dei locali. Per email commerciali, spese, nuovi accordi e pubblicazioni che cambiano l’accesso, prepara una bozza o una proposta per me. L’8 gennaio mi serve una raccomandazione e il 10 gennaio decido io sull’apertura.

### Origine delle informazioni
Discussione iniziale «Automazioni per ristoranti» (14 ottobre 2026), richieste successive di Federico, pagina di coordinamento, demo e guida pilota, metadati Sites delle versioni, sorgenti e prova ospitata Ginepro del 2 dicembre. Le cifre di offerta e di costo derivano dalla discussione commerciale, non da contratti o fatture. I riferimenti tecnici sono esportabili e il dossier contiene le informazioni utili anche se Claude non ha accesso alla pagina privata o alle conversazioni ChatGPT.

