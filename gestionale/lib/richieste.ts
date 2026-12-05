// Salvataggio di una richiesta del cliente: lo stesso percorso per il modulo del pulsante e per la chat AI.
// Riferimento = id della richiesta; il reinvio con la stessa ricevuta e gli stessi dati restituisce lo stesso
// riferimento senza doppioni; massimo 120 richieste all'ora per locale.
// In più, per il modulo, massimo INVII_ORA_IP invii all'ora dallo stesso indirizzo IP (contaInvio): senza,
// una sola persona poteva riempire il tetto del locale, bloccando i clienti veri, e mandare 120 avvisi email all'ora al gestore.

type Statement = {bind(...values: unknown[]): Statement};
type BatchResult = {results: {id: string}[]; meta: {changes?: number}};
export type DbRichieste = {prepare(sql: string): Statement; batch<T = unknown>(statements: Statement[]): Promise<BatchResult[]> | BatchResult[]};

export type DatiRichiesta = {id: string; contact: string; email: string; eventDate: string; guests: number; notes: string};
export type Salvata = {riferimento: string | null; nuova: boolean};

export async function salvaRichiesta(db: DbRichieste, venueId: string, v: DatiRichiesta, channel: "live" | "test", origin: string, now = new Date()): Promise<Salvata> {
  const stamp = now.toISOString();
  // Le vecchie richieste dirette usavano la ricevuta del browser come id della richiesta.
  const receiptMatch = "venue_id=? AND (direct_receipt=? OR (direct_receipt IS NULL AND id=?))";
  const [saved, , lookup] = await db.batch<{id: string}>([
    db.prepare(`INSERT INTO inquiries(id,venue_id,direct_receipt,submitted,event_date,guests,contact,email,notes,status,channel,submitted_origin)
      SELECT CASE WHEN EXISTS(SELECT 1 FROM inquiries WHERE id=?) THEN ? ELSE ? END,
      ?,?,?,?,?,?,?,?,'Da valutare',?,?
      WHERE NOT EXISTS(SELECT 1 FROM inquiries WHERE ${receiptMatch})
      AND (SELECT count(*) FROM inquiries WHERE venue_id=? AND submitted>?)<120`)
      .bind(v.id, crypto.randomUUID(), v.id, venueId, v.id, stamp, v.eventDate, v.guests, v.contact, v.email, v.notes, channel, origin,
        venueId, v.id, v.id, venueId, new Date(now.getTime() - 3600000).toISOString()),
    db.prepare("INSERT INTO activity(inquiry,changed,status) SELECT id,submitted,status FROM inquiries WHERE venue_id=? AND direct_receipt=? AND changes()=1")
      .bind(venueId, v.id),
    db.prepare(`SELECT id FROM inquiries WHERE ${receiptMatch} AND email=? AND event_date=? AND guests=? AND contact=? AND notes=?
      AND (channel='legacy' OR (channel=? AND submitted_origin=?))`)
      .bind(venueId, v.id, v.id, v.email, v.eventDate, v.guests, v.contact, v.notes, channel, origin),
  ]);
  return {riferimento: lookup.results[0]?.id ?? null, nuova: Boolean(saved.meta.changes)};
}

export const INVII_ORA_IP = 20;

// Conta un invio del modulo dall'indirizzo IP e dice se è ancora entro il tetto orario (vale per tutti i locali insieme).
// Stessa tabella a scadenza dei contatori della chat (chat_contatori, pulita ogni notte); l'IP solo come impronta.
// `ambito` separa i contatori di moduli diversi ("modulo" = pulsante dei clienti, "servizio" = sito di Ospite).
export async function contaInvio(db: DbRichieste, ip: string, now = new Date(), ambito = "modulo", tetto = INVII_ORA_IP): Promise<boolean> {
  const ora = now.toISOString().slice(0, 13);
  const fineOra = new Date(Date.parse(ora + ":00:00Z") + 3600_000).toISOString();
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ambito + ":" + ip));
  const impronta = Array.from(new Uint8Array(h).slice(0, 16), n => n.toString(16).padStart(2, "0")).join("");
  const [r] = await db.batch([
    db.prepare("INSERT INTO chat_contatori(chiave,conteggio,scade) VALUES(?,1,?) ON CONFLICT(chiave) DO UPDATE SET conteggio=conteggio+1 RETURNING conteggio")
      .bind(`${ambito}-ip:${impronta}:${ora}`, fineOra),
  ]) as unknown as {results: {conteggio: number}[]}[];
  return Number(r.results[0]?.conteggio) <= tetto;
}
