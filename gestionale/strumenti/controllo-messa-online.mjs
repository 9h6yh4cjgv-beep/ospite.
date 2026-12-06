#!/usr/bin/env node
// Controllo prima della messa online del gestionale (docs/messa-online.md, passo 6).
// Legge solo file locali, non chiama Cloudflare e non stampa mai valori segreti.
// Uso: node strumenti/controllo-messa-online.mjs [--cartella <percorso>] [--oggi AAAA-MM-GG]
// Esce con 1 se c'è almeno un ERRORE (npm lo lancia da solo prima di `npm run deploy`).
import {existsSync, readFileSync, readdirSync} from "node:fs";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

const SEGNAPOSTO_DB = "00000000-0000-4000-8000-000000000000";
// Nomi che vanno solo in `wrangler secret put`, mai in `vars` di wrangler.jsonc.
export const SEGRETI = ["OSPITE_EXCHANGE_KEY", "OSPITE_DEMO_OWNER_EMAIL", "OSPITE_DEMO_RUN", "OSPITE_EMAIL_CHIAVE", "OSPITE_AI_CHIAVE", "OSPITE_AVVISI_SERVIZIO", "OSPITE_IP_CHIAVE"];
const FORNITORI_EMAIL = ["resend", "brevo"];
// Nomi che in produzione devono restare vuoti o assenti.
const SOLO_SVILUPPO = ["OSPITE_ACCESSO_LINK_IN_CONSOLE"];

// Toglie i commenti // e /* */ fuori dalle stringhe, poi le virgole finali.
export function leggiJsonc(testo) {
  let out = "", i = 0, inStringa = false;
  while (i < testo.length) {
    const c = testo[i], d = testo[i + 1];
    if (inStringa) {
      out += c;
      if (c === "\\") { out += d ?? ""; i += 2; continue; }
      if (c === '"') inStringa = false;
      i++;
    } else if (c === '"') { inStringa = true; out += c; i++; }
    else if (c === "/" && d === "/") { while (i < testo.length && testo[i] !== "\n") i++; }
    else if (c === "/" && d === "*") { i = testo.indexOf("*/", i + 2); i = i < 0 ? testo.length : i + 2; }
    else { out += c; i++; }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

const campoCron = /^(\*|\d+(-\d+)?)(\/\d+)?(,(\*|\d+(-\d+)?)(\/\d+)?)*$/;
const cronValido = espr => typeof espr === "string" && espr.trim().split(/\s+/).length === 5 && espr.trim().split(/\s+/).every(f => campoCron.test(f));
const sembraChiave = v => typeof v === "string" && /\b(sk|pk|re|key)[-_][A-Za-z0-9_]{12,}|^[A-Za-z0-9+/_-]{32,}={0,2}$/.test(v);

export function controlla(cartella, oggi = new Date().toISOString().slice(0, 10)) {
  const esiti = [];
  const ok = m => esiti.push(["OK", m]), errore = m => esiti.push(["ERRORE", m]), avviso = m => esiti.push(["AVVISO", m]);
  const percorso = f => join(cartella, f);

  let conf;
  try { conf = leggiJsonc(readFileSync(percorso("wrangler.jsonc"), "utf8")); }
  catch (e) { errore("wrangler.jsonc mancante o non leggibile: " + e.message); return esiti; }

  if (conf.name && /^[a-z0-9-]{1,63}$/.test(conf.name)) ok(`nome del Worker: ${conf.name}`);
  else errore("nome del Worker mancante o non valido (solo lettere minuscole, cifre e trattini)");

  if (conf.main && existsSync(percorso(conf.main))) ok(`punto d'ingresso presente: ${conf.main}`);
  else errore(`punto d'ingresso mancante: ${conf.main ?? "(nessuno)"}`);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(conf.compatibility_date ?? "")) errore("compatibility_date mancante");
  else if (conf.compatibility_date > oggi) errore(`compatibility_date ${conf.compatibility_date} è nel futuro: Cloudflare la rifiuta`);
  else ok(`compatibility_date ${conf.compatibility_date}`);

  const db = (conf.d1_databases ?? []).find(d => d.binding === "DB");
  if (!db) errore("manca il database D1 con binding DB");
  else {
    if (db.database_id === SEGNAPOSTO_DB) errore("database_id è ancora il segnaposto: incolla l'id dato da `npx wrangler d1 create ospite-gestionale` (guida, passo 3)");
    else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(db.database_id ?? "")) ok("database_id impostato");
    else errore("database_id non ha la forma di un id D1 (8-4-4-4-12 caratteri esadecimali)");
    const dir = db.migrations_dir ?? "migrations";
    if (!existsSync(percorso(dir))) errore(`cartella delle migrazioni mancante: ${dir}`);
    else {
      const sql = readdirSync(percorso(dir)).filter(f => f.endsWith(".sql")).sort();
      const buchi = sql.filter((f, n) => !f.startsWith(String(n).padStart(4, "0") + "_"));
      if (!sql.length) errore("nessuna migrazione .sql");
      else if (buchi.length) errore(`migrazioni non numerate di seguito da 0000: ${buchi.join(", ")}`);
      else ok(`${sql.length} migrazioni numerate di seguito (${sql[0]} … ${sql.at(-1)})`);
    }
  }

  const vars = conf.vars ?? {};
  const segretiInVars = SEGRETI.filter(n => n in vars);
  if (segretiInVars.length) errore(`segreti scritti in vars (vanno con \`wrangler secret put\`): ${segretiInVars.join(", ")}`);
  const conChiave = Object.keys(vars).filter(n => sembraChiave(vars[n]));
  if (conChiave.length) errore(`valori che sembrano chiavi in vars: ${conChiave.join(", ")}`);
  const sviluppo = SOLO_SVILUPPO.filter(n => vars[n]);
  if (sviluppo.length) errore(`variabili solo di sviluppo accese in produzione: ${sviluppo.join(", ")}`);
  if (!segretiInVars.length && !conChiave.length && !sviluppo.length) ok("nessun segreto in wrangler.jsonc");
  if (!vars.OSPITE_DEMO_SITE_URL) avviso("OSPITE_DEMO_SITE_URL vuoto: il pulsante di Trattoria Ginepro resta chiuso (va bene finché la demo non è online)");
  if (vars.OSPITE_INGRESS_URL) avviso("OSPITE_INGRESS_URL impostato: si usa il vecchio ingresso separato invece del sito unico");

  const crons = conf.triggers?.crons ?? [];
  if (!crons.length) avviso("nessun Cron Trigger: sessioni e link scaduti non vengono puliti");
  else if (crons.every(cronValido)) ok(`pulizia programmata: ${crons.join(", ")} (UTC)`);
  else errore(`Cron Trigger non valido: ${crons.join(", ")}`);

  // Ogni variabile letta dal codice deve avere il suo nome vuoto in .env.example.
  const tipi = existsSync(percorso("cloudflare-env.d.ts")) ? readFileSync(percorso("cloudflare-env.d.ts"), "utf8") : "";
  const usate = [...tipi.matchAll(/^\s*([A-Z][A-Z0-9_]*)\??\s*:\s*string/gm)].map(m => m[1]);
  const esempio = existsSync(percorso(".env.example")) ? readFileSync(percorso(".env.example"), "utf8") : "";
  const righe = esempio.split("\n").filter(r => r.trim() && !r.startsWith("#"));
  const nomi = righe.map(r => r.split("=")[0]);
  const mancanti = usate.filter(n => !nomi.includes(n));
  const piene = righe.filter(r => !/^[A-Z][A-Z0-9_]*=$/.test(r)).map(r => r.split("=")[0]);
  if (mancanti.length) errore(`.env.example senza: ${mancanti.join(", ")}`);
  if (piene.length) errore(`.env.example deve avere solo nomi vuoti, ha un valore in: ${piene.join(", ")}`);
  if (!mancanti.length && !piene.length) ok(`.env.example elenca le ${usate.length} variabili, tutte vuote`);

  const ignorati = existsSync(percorso(".gitignore")) ? readFileSync(percorso(".gitignore"), "utf8").split("\n").map(r => r.trim()) : [];
  const servono = [".env*", ".dev.vars*", "/.wrangler/"].filter(r => !ignorati.includes(r));
  if (servono.length) errore(`.gitignore non esclude: ${servono.join(", ")}`);
  else ok(".gitignore esclude .env, .dev.vars e lo stato locale di wrangler");

  // L'accesso del gestore online funziona solo con l'invio email (lib/email.ts). La chiave non si vede da qui:
  // sta tra i segreti di Cloudflare, quindi si ricorda soltanto.
  const fornitore = String(vars.OSPITE_EMAIL_FORNITORE ?? "").trim().toLowerCase();
  const mittente = String(vars.OSPITE_EMAIL_MITTENTE ?? "").trim();
  const mittenteOk = /^([^<>\r\n]*<)?[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+>?$/.test(mittente) && (mittente.includes("<") === mittente.endsWith(">"));
  if (!fornitore && !mittente) avviso("invio email non configurato (OSPITE_EMAIL_FORNITORE e OSPITE_EMAIL_MITTENTE vuoti): online il gestore non riceve il link di accesso né gli avvisi (guida, passo 5b)");
  else if (!FORNITORI_EMAIL.includes(fornitore)) errore(`OSPITE_EMAIL_FORNITORE deve essere ${FORNITORI_EMAIL.join(" oppure ")}`);
  else if (!mittenteOk) errore('OSPITE_EMAIL_MITTENTE non valido: scrivi "Ospite <avvisi@tuo-dominio>" o solo l\'indirizzo');
  else ok(`invio email con ${fornitore} da ${mittente} (ricorda \`npx wrangler secret put OSPITE_EMAIL_CHIAVE\`)`);

  // Chat AI (lib/chat.ts): accesa solo con il segreto OSPITE_AI_CHIAVE, che da qui non si vede.
  const tetto = String(vars.OSPITE_AI_TETTO_MESE ?? "").trim();
  if (tetto && !(Number.isInteger(Number(tetto)) && Number(tetto) > 0)) errore("OSPITE_AI_TETTO_MESE deve essere un numero intero maggiore di zero (o vuoto per 1000)");
  else ok(`chat AI: tetto di ${tetto || "1000"} messaggi al mese per locale (si accende con \`npx wrangler secret put OSPITE_AI_CHIAVE\`)`);

  // Impronta degli indirizzi IP (lib/richieste.ts, lib/accesso.ts): la chiave è un segreto che da qui non si vede.
  ok("impronta degli indirizzi IP: ricorda `openssl rand -hex 32 | npx wrangler secret put OSPITE_IP_CHIAVE` (senza, SHA-256 semplice)");

  // Sito di Ospite (strumenti/sito/sito.mjs): l'informativa è una bozza finché ha segnaposto da completare.
  // Solo un avviso: il primo deploy serve anche per le prove, ma il link del sito non va dato a nessuno prima.
  const privacy = existsSync(percorso("public/privacy.html")) ? readFileSync(percorso("public/privacy.html"), "utf8") : "";
  if (privacy.includes("[DA COMPLETARE")) avviso("public/privacy.html è ancora una bozza con punti [DA COMPLETARE]: non far girare il link del sito finché un professionista non l'ha verificata (poi BOZZA=false in strumenti/sito/sito.mjs)");
  else if (privacy) ok("informativa sulla privacy completa");

  return esiti;
}

function argomento(nome) {
  const i = process.argv.indexOf(nome);
  return i > 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cartella = resolve(argomento("--cartella") ?? join(fileURLToPath(import.meta.url), "..", ".."));
  const esiti = controlla(cartella, argomento("--oggi"));
  for (const [stato, messaggio] of esiti) console.log(`${stato.padEnd(7)} ${messaggio}`);
  const errori = esiti.filter(([s]) => s === "ERRORE").length;
  const avvisi = esiti.filter(([s]) => s === "AVVISO").length;
  console.log(`\n${errori ? "NON PRONTO" : "PRONTO"}: ${errori} errori, ${avvisi} avvisi`);
  process.exit(errori ? 1 : 0);
}
