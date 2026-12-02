# Ospite · ramo Claude · guida per metterlo online

Questo è il "ramo Claude" di Ospite, scritto il 2 dicembre 2026 e non ancora eseguito dal vivo (non è il gestionale v11 su ChatGPT Sites): la chat sul sito usa l'AI, le richieste finiscono in un database e il ristoratore le conferma da una dashboard con login.

## Cosa c'è dentro

| Parte | Dove | Cosa fa |
| --- | --- | --- |
| Home di Ospite | `app/page.tsx` | La pagina per vendere: chat di mezzanotte, come funziona, prezzi, modulo per richiedere la demo |
| Sito del ristorante | `app/r/[slug]/` | Il modello per trattorie: menu, pacchetti, orari, indirizzo, chat integrata. Ogni locale ha il suo indirizzo `/r/nome-locale` |
| Richieste di demo | `app/api/leads/` | Il modulo della home salva i contatti nella tabella `leads` e ti manda un'email |
| Chat installabile | `public/widget.js` | Una riga da incollare sul sito del ristorante: aggiunge il pulsante e la chat |
| Finestra della chat | `app/widget/[slug]/` | La chat vera e propria, in italiano o inglese |
| Agente AI | `lib/agent.ts` | Legge orari, pacchetti e capienza; controlla la disponibilità; crea la richiesta |
| Disponibilità | `lib/availability.ts` | Orari di apertura, coperti per fascia, proposte di orari alternativi |
| Email | `lib/email.ts` | Conferma al cliente, avviso al ristoratore, esito della decisione |
| Dashboard | `app/dashboard/page.tsx` | Login con link via email, richieste da confermare, pacchetti, impostazioni |
| Database | `supabase/schema.sql` | Tabelle di locali, pacchetti, richieste e consumo dell'AI |

Ogni locale ha lingua, valuta e fuso orario suoi: aprire un nuovo paese è un'impostazione in dashboard.

## Metterlo online (circa 30 minuti, tutto con piani gratuiti per iniziare)

1. **GitHub**: crea un repository privato `ospite` e carica questa cartella.
2. **Supabase** (supabase.com): crea un progetto, apri *SQL Editor*, incolla tutto `supabase/schema.sql` e premi *Run*. In *Authentication → URL Configuration* metti come Site URL l'indirizzo del sito (es. `https://getospite.com`) e aggiungi `https://getospite.com/dashboard` ai Redirect URLs.
3. **Anthropic** (console.anthropic.com): crea una API key e imposta un limite di spesa mensile.
4. **Resend** (resend.com): crea una API key. Per inviare da `@getospite.com` devi verificare il dominio; nel frattempo puoi usare `onboarding@resend.dev` per i test.
5. **Vercel** (vercel.com): *Add New → Project*, scegli il repository, inserisci le variabili di `.env.example` e premi *Deploy*.
6. **Collega il tuo account al locale di prova**: entra in `/dashboard` con la tua email, poi in Supabase *SQL Editor* esegui:
   ```sql
   update restaurants
   set owner_id = (select id from auth.users where email = 'TUA@EMAIL'),
       notify_email = 'TUA@EMAIL'
   where slug = 'la-corte';
   ```
7. Apri `/r/la-corte` (il sito di esempio), clicca **Prenota** e prova: "Vorrei un tavolo per 10 il 15 dicembre alle 20, budget 25-30 sterline a testa". La richiesta arriva in dashboard e via email.

## Aggiornare da v10

Se avevi già eseguito lo schema della v10, esegui di nuovo tutto `supabase/schema.sql`: le aggiunte della v11 sono in fondo e non toccano i dati esistenti.

## Aggiungere un ristorante vero

Per ora si fa dal database (la registrazione automatica arriva dopo il lancio):

```sql
insert into restaurants (slug, name, notify_email, locale, currency, timezone)
values ('pizzeria-da-mario', 'Pizzeria da Mario', 'mario@email.com', 'en', 'GBP', 'Europe/London');
```

Poi il ristoratore entra in `/dashboard`, colleghi il suo account come al punto 6, e da *Locale e installazione* imposta orari, coperti e pacchetti e copia la riga da incollare sul suo sito. Se il locale non ha un sito, compila anche la sezione *Il sito* (frase, colore, foto, menu): il suo sito è subito online su `/r/nome-locale`. Senza foto, il sito disegna una tavola apparecchiata.

Per usare un dominio del locale (es. `trattoriadarosa.co.uk`), aggiungilo su Vercel e fai un reindirizzamento a `/r/nome-locale`; il collegamento automatico dei domini arriva in una versione successiva.

## Scelte di sicurezza già fatte

- Le chiavi segrete stanno solo sul server; il browser non tocca mai il database direttamente.
- Ogni ristoratore vede e modifica solo le richieste del proprio locale.
- L'agente non conferma mai da solo: ogni richiesta resta "in attesa" finché il ristoratore non decide.
- Tetto mensile di messaggi per locale (`monthly_message_limit`, 2000 di base) e freno contro chi manda troppi messaggi.

## Cosa manca (prossimi passi)

- Riepilogo giornaliero via email al ristoratore
- Esportazione su Google Calendar
- Registrazione autonoma dei ristoratori e abbonamento
- Immagine di anteprima `public/ospite-social.png` (1200×630) da aggiungere
- Pagina privacy e termini (GDPR / UK GDPR)
