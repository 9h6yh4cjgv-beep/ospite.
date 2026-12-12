// Accesso del gestore con link via email (decisione A in docs/gestionale.md).
// Il gestore scrive la sua email, riceve un link valido 15 minuti e usabile una volta sola,
// conferma con un pulsante (così i programmi che aprono i link nelle email non lo consumano)
// e resta collegato 30 giorni su quel dispositivo con un cookie HttpOnly.
// Token del link e della sessione stanno nel database solo come impronta SHA-256.
import {z} from "zod";

export const LINK_MINUTES = 15;
export const SESSION_DAYS = 30;
export const LINKS_PER_EMAIL_PER_HOUR = 5;
export const LINKS_PER_REQUESTER_PER_HOUR = 20;
export const SESSION_COOKIE = "__Host-ospite_sessione";
export const SIGN_IN_PATH = "/accesso";
export const CONFIRM_PATH = "/accesso/conferma";

export type Manager = {userId: string; email: string; displayName: string};

// Sottoinsieme di D1 usato qui (lo stesso che i test simulano con SQLite).
type Statement = {
  bind(...values: unknown[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null> | T | null | undefined;
  run(): Promise<{meta?: {changes?: number}}> | {meta?: {changes?: number}};
};
export type Db = {prepare(sql: string): Statement};

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export function normalizeEmail(value: unknown): string | null {
  const parsed = emailSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
}

// Con `chiave` (segreto OSPITE_IP_CHIAVE) l'impronta è un HMAC-SHA-256: serve per l'indirizzo IP di chi chiede il link,
// che con uno SHA-256 semplice si ritroverebbe provando tutti gli IPv4. I token sono casuali e non ne hanno bisogno.
export async function digest(value: string, chiave?: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const k = chiave?.trim();
  const hash = k
    ? await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", new TextEncoder().encode(k), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]), data)
    : await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}

const validToken = (token: unknown): token is string => typeof token === "string" && /^[0-9a-f]{64}$/.test(token);

export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/gestione";
  let url: URL;
  try { url = new URL(value, "https://app.local"); } catch { return "/gestione"; }
  if (url.origin !== "https://app.local" || url.pathname.startsWith("/accesso") || url.pathname.startsWith("/api/")) return "/gestione";
  return `${url.pathname}${url.search}${url.hash}`;
}

export function signInPath(returnTo = "/gestione"): string {
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

// Gestori ammessi (accesso su invito finché non c'è la registrazione con abbonamento).
// `ammessi` è il segreto OSPITE_GESTORI_AMMESSI: email separate da virgole, spazi o punti e virgola;
// una voce che inizia con "@" ammette tutto il dominio (es. "@melislab.example").
// Lista vuota o mancante = nessun nuovo gestore, tranne il gestore del locale demo (OSPITE_DEMO_OWNER_EMAIL).
// Senza questo controllo chiunque potrebbe aprire un locale e usare chat AI ed email a spese di Ospite.
export function gestoreAmmesso(email: unknown, ammessi?: string, demo?: string): boolean {
  const e = normalizeEmail(email);
  if (!e) return false;
  if (demo && normalizeEmail(demo) === e) return true;
  const dominio = e.slice(e.lastIndexOf("@"));
  return (ammessi ?? "").split(/[\s,;]+/).map(v => v.trim().toLowerCase()).filter(Boolean)
    .some(v => v.startsWith("@") ? v === dominio : v === e);
}

type Ammissione = {ammessi?: string; demo?: string};
type LinkResult = {status: "created"; token: string; inviare: boolean} | {status: "invalid"} | {status: "limited"};

// Crea un link di accesso. Chi chiede il link è identificato solo da un'impronta (dell'indirizzo IP),
// mai dall'indirizzo in chiaro. Le risposte all'esterno non dicono se l'email esiste già.
// Per un'email non ammessa il link si registra lo stesso (così limiti e risposte sono identici e nessuno
// scopre chi è ammesso), ma `inviare` è falso: la rotta non lo spedisce e il link non apre comunque nulla.
export async function createLoginLink(db: Db, input: {email: unknown; returnTo?: unknown; requester: string; now?: Date; chiave?: string} & Ammissione): Promise<LinkResult> {
  const email = normalizeEmail(input.email);
  if (!email) return {status: "invalid"};
  const now = input.now ?? new Date();
  const hourAgo = new Date(now.getTime() - 3600_000).toISOString();
  const requester = await digest("richiedente:" + input.requester, input.chiave);
  await db.prepare("DELETE FROM login_links WHERE expires<?").bind(new Date(now.getTime() - 86400_000).toISOString()).run();
  const byEmail = await db.prepare("SELECT COUNT(*) AS n FROM login_links WHERE email=? AND created>=?").bind(email, hourAgo).first<{n: number}>();
  const byRequester = await db.prepare("SELECT COUNT(*) AS n FROM login_links WHERE requester=? AND created>=?").bind(requester, hourAgo).first<{n: number}>();
  if (Number(byEmail?.n ?? 0) >= LINKS_PER_EMAIL_PER_HOUR || Number(byRequester?.n ?? 0) >= LINKS_PER_REQUESTER_PER_HOUR) return {status: "limited"};
  const token = randomToken();
  await db.prepare("INSERT INTO login_links(token_hash,email,return_to,requester,created,expires) VALUES(?,?,?,?,?,?)")
    .bind(await digest(token), email, safeReturnPath(input.returnTo), requester, now.toISOString(), new Date(now.getTime() + LINK_MINUTES * 60_000).toISOString())
    .run();
  return {status: "created", token, inviare: gestoreAmmesso(email, input.ammessi, input.demo)};
}

// Usa il link (una volta sola, entro la scadenza) e apre una sessione di 30 giorni.
export async function consumeLoginLink(db: Db, token: unknown, now = new Date(), ammissione: Ammissione = {}): Promise<{sessionToken: string; returnTo: string; manager: Manager} | null> {
  if (!validToken(token)) return null;
  const hash = await digest(token);
  const stamp = now.toISOString();
  const used = await db.prepare("UPDATE login_links SET used=? WHERE token_hash=? AND used IS NULL AND expires>?").bind(stamp, hash, stamp).run();
  if (!used.meta?.changes) return null;
  const link = await db.prepare("SELECT email,return_to FROM login_links WHERE token_hash=?").bind(hash).first<{email: string; return_to: string}>();
  if (!link) return null;
  // Secondo controllo: un link di un'email non (più) ammessa non crea gestori né sessioni.
  if (!gestoreAmmesso(link.email, ammissione.ammessi, ammissione.demo)) return null;
  await db.prepare("INSERT INTO managers(id,email,created) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING").bind(crypto.randomUUID(), link.email, stamp).run();
  const manager = await db.prepare("SELECT id,email FROM managers WHERE email=?").bind(link.email).first<{id: string; email: string}>();
  if (!manager) return null;
  const sessionToken = randomToken();
  await db.prepare("INSERT INTO sessions(token_hash,manager_id,created,expires) VALUES(?,?,?,?)")
    .bind(await digest(sessionToken), manager.id, stamp, new Date(now.getTime() + SESSION_DAYS * 86400_000).toISOString())
    .run();
  return {sessionToken, returnTo: safeReturnPath(link.return_to), manager: {userId: manager.id, email: manager.email, displayName: manager.email}};
}

export async function sessionManager(db: Db, token: unknown, now = new Date()): Promise<Manager | null> {
  if (!validToken(token)) return null;
  const row = await db.prepare("SELECT m.id,m.email FROM sessions s JOIN managers m ON m.id=s.manager_id WHERE s.token_hash=? AND s.expires>?")
    .bind(await digest(token), now.toISOString()).first<{id: string; email: string}>();
  return row ? {userId: row.id, email: row.email, displayName: row.email} : null;
}

export async function endSession(db: Db, token: unknown): Promise<void> {
  if (!validToken(token)) return;
  await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
}

// "Esci da tutti i dispositivi": chiude ogni sessione del gestore a cui appartiene il token
// (telefono perso, computer condiviso). Le sessioni degli altri gestori restano. Restituisce quante ne ha chiuse.
export async function endAllSessions(db: Db, token: unknown, now = new Date()): Promise<number> {
  const manager = await sessionManager(db, token, now);
  if (!manager) return 0;
  const done = await db.prepare("DELETE FROM sessions WHERE manager_id=?").bind(manager.userId).run();
  return Number(done.meta?.changes ?? 0);
}

// Pulizia periodica (Cron Trigger del Worker, vedi worker/index.ts e wrangler.jsonc):
// toglie le sessioni scadute e i link scaduti da più di un giorno. I link dell'ultima ora
// restano sempre, perché servono a contare il limite di 5 link all'ora per email.
export async function purgeExpired(db: Db, now = new Date()): Promise<{links: number; sessions: number}> {
  const links = await db.prepare("DELETE FROM login_links WHERE expires<?").bind(new Date(now.getTime() - 86400_000).toISOString()).run();
  const sessions = await db.prepare("DELETE FROM sessions WHERE expires<=?").bind(now.toISOString()).run();
  return {links: Number(links.meta?.changes ?? 0), sessions: Number(sessions.meta?.changes ?? 0)};
}

export function readCookie(header: string | null, name = SESSION_COOKIE): string | null {
  for (const part of (header ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

// Le scritture di accesso arrivano solo da moduli di questo stesso sito.
export function sameOrigin(request: Request): boolean {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export function confirmUrl(request: Request, token: string): string {
  return `${new URL(request.url).origin}${CONFIRM_PATH}#${token}`;
}
