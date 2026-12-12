#!/usr/bin/env node
// Fine del contratto con un locale: cancellazione completa dei suoi dati da D1
// (punto 12 dell'accordo art. 28, punto 7.2 delle condizioni di servizio).
//
// Non chiama Cloudflare: scrive due file SQL in una cartella temporanea (fuori dal repository,
// perché contengono l'email del gestore) e stampa i comandi `wrangler` da lanciare a mano.
//   1. conteggio.sql  → quante righe ci sono per quel gestore (non cambia nulla)
//   2. cancella.sql   → cancella locale, richieste, cronologia, contatori della chat, sessioni,
//                       link di accesso e account del gestore
// Rilanciare cancella.sql non fa danni: se una parte è già sparita, cancella solo il resto.
//
// Uso: node strumenti/fine-contratto.mjs --email gestore@esempio.it [--database ospite-gestionale]
import {mkdtempSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

// Tabelle legate a un locale o al suo gestore, nell'ordine in cui si cancellano (prima le figlie).
export const TABELLE_COPERTE = ["activity", "chat_contatori", "inquiries", "venues", "sessions", "login_links", "managers"];
// Tabelle che non contengono dati di un locale: restano come sono.
//  richieste_servizio: chi chiede il servizio dal sito di Ospite (si cancella da sola dopo 12 mesi).
//  d1_migrations, _cf_*, sqlite_*: tabelle interne di D1 e SQLite.
export const TABELLE_NON_LEGATE = ["richieste_servizio"];

// Solo caratteri sicuri: niente apici, spazi o punti e virgola, quindi l'email non può uscire dalla stringa SQL.
export function emailGestore(valore) {
  const email = String(valore ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) return null;
  return email;
}

function parti(email) {
  const e = emailGestore(email);
  if (!e) throw new Error("Email del gestore non valida.");
  const lit = "'" + e.replace(/'/g, "''") + "'";
  const gestore = `SELECT id FROM managers WHERE email=${lit}`;
  const locali = `SELECT id FROM venues WHERE owner IN (${gestore})`;
  const richieste = `SELECT id FROM inquiries WHERE venue_id IN (${locali})`;
  const contatori = `EXISTS (SELECT 1 FROM venues v WHERE v.owner IN (${gestore}) AND chat_contatori.chiave LIKE 'locale:' || v.id || ':%')`;
  return {
    activity: `inquiry IN (${richieste})`,
    chat_contatori: contatori,
    inquiries: `venue_id IN (${locali})`,
    venues: `owner IN (${gestore})`,
    sessions: `manager_id IN (${gestore})`,
    login_links: `email=${lit}`,
    managers: `email=${lit}`,
  };
}

export function sqlConteggio(email) {
  const w = parti(email);
  return "SELECT " + TABELLE_COPERTE.map(t => `(SELECT COUNT(*) FROM ${t} WHERE ${w[t]}) AS ${t}`).join(",\n  ") + ";\n";
}

export function sqlCancella(email) {
  const w = parti(email);
  return "-- Fine contratto: cancellazione completa del locale e del suo gestore. Ordine: prima le tabelle figlie.\n"
    + TABELLE_COPERTE.map(t => `DELETE FROM ${t} WHERE ${w[t]};`).join("\n") + "\n";
}

function main(argv) {
  const arg = nome => { const i = argv.indexOf(nome); return i >= 0 ? argv[i + 1] : undefined; };
  const email = emailGestore(arg("--email"));
  if (!email) {
    console.error("Uso: node strumenti/fine-contratto.mjs --email gestore@esempio.it [--database ospite-gestionale]");
    return 2;
  }
  const database = arg("--database") ?? "ospite-gestionale";
  if (!/^[a-z0-9-]+$/.test(database)) { console.error("Nome del database non valido."); return 2; }
  const cartella = mkdtempSync(join(tmpdir(), "ospite-fine-contratto-"));
  const conteggio = join(cartella, "conteggio.sql"), cancella = join(cartella, "cancella.sql");
  writeFileSync(conteggio, sqlConteggio(email));
  writeFileSync(cancella, sqlCancella(email));
  console.log(`File scritti in ${cartella} (fuori dal repository: contengono l'email del gestore).

Prima di cancellare:
  - il locale ha avuto 30 giorni per scaricare i dati (pannello → «Dati del locale»);
  - l'email è stata tolta da OSPITE_GESTORI_AMMESSI, così non può rientrare e ricreare il locale;
  - c'è una copia del database: npx wrangler d1 export ${database} --remote --output copia.sql (fuori dal repository).

1. Conta le righe (non cambia nulla):
   npx wrangler d1 execute ${database} --remote --file "${conteggio}"
2. Cancella:
   npx wrangler d1 execute ${database} --remote --file "${cancella}"
3. Conta di nuovo: devono essere tutti 0. Poi conferma al locale per email e cancella la cartella dei file.`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
