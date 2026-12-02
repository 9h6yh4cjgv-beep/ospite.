# Ospite · stato delle sessioni

La voce più recente sta in cima.

## 2026-12-02 · avvio del repository e dell'agente
- Tipo: sviluppo
- Versione: primo commit su `main`
- Risultato osservato: caricato il ramo Claude (Next.js + Supabase: chat con agente AI, sito del ristorante, dashboard, email, richieste demo), le istruzioni per l'agente (`CLAUDE.md`), il piano (`docs/PIANO.md`) e il riepilogo del lavoro su ChatGPT. Agente e coordinatore su ChatGPT fermati da Federico alle 20:39.
- Evidenza: controllo dei tipi TypeScript superato con definizioni minime al posto dei pacchetti (non installabili); `node --check public/widget.js` superato. Nessuna esecuzione dal vivo.
- Verifiche ospitate della sera: sito Ginepro raggiungibile con dicitura di prova; dashboard Ginepro rimanda gli anonimi al login OpenAI (302); guida pilota e video raggiungibili.
- Prossimo passo: rieseguire i 9 test del gestionale v11 appena arriva lo zip; nel frattempo portare nel ramo Claude riferimento e gestione dei reinvii.
- Serve da Federico: caricare lo zip dei sorgenti v11 nella cartella `sorgenti-v11/`.
