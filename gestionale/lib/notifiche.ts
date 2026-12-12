// Avviso email al gestore quando arriva una nuova richiesta dal pulsante del suo sito.
// Parte solo per richieste nuove (un reinvio dello stesso modulo non manda un secondo avviso),
// solo se il locale ha un gestore con account (la demo Ginepro no) e solo con l'email configurata.
// Un errore di invio non tocca mai la richiesta del cliente, che è già salvata.
import {emailConfigurata, emailNuovaRichiesta, inviaEmail, type EmailEnv, type Esito} from "./email";

type Statement = {bind(...values: unknown[]): Statement; first<T>(): Promise<T | null> | T | null | undefined};
type Db = {prepare(sql: string): Statement};
type Fetch = Parameters<typeof inviaEmail>[2];

export type NuovaRichiesta = {venueId: string; locale: string; riferimento: string; data: string; ospiti: number; prova: boolean};

export async function avvisaGestore(db: Db, env: EmailEnv, r: NuovaRichiesta, sito: string, fetchFn?: Fetch): Promise<Esito | {inviato: false; motivo: "nessun-gestore"}> {
  if (!emailConfigurata(env)) return {inviato: false, motivo: "non-configurato"};
  try {
    const gestore = await db.prepare("SELECT m.email FROM venues v JOIN managers m ON m.id=v.owner WHERE v.id=?").bind(r.venueId).first<{email: string}>();
    if (!gestore?.email) return {inviato: false, motivo: "nessun-gestore"};
    const contenuto = emailNuovaRichiesta({locale: r.locale, riferimento: r.riferimento, data: r.data, ospiti: r.ospiti, prova: r.prova, pannello: new URL("/gestione", sito).toString()});
    return await inviaEmail(env, {a: gestore.email, ...contenuto}, fetchFn);
  } catch {
    console.warn("[email] avviso al gestore non riuscito: errore interno");
    return {inviato: false, motivo: "rete"};
  }
}
