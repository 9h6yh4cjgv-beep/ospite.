// Definizioni minime di Cloudflare Workers per controllare i tipi di gestionale/ senza
// @cloudflare/workers-types (l'ambiente cloud non installa pacchetti). Firme copiate dal
// pacchetto ufficiale per le sole parti usate dal codice; al primo `npm ci` vale quello vero.
interface D1Meta { duration: number; changes: number; last_row_id: number; changed_db: boolean; size_after: number; rows_read: number; rows_written: number; [key: string]: unknown }
interface D1Response { success: true; meta: D1Meta & Record<string, unknown>; error?: never }
type D1Result<T = unknown> = D1Response & { results: T[] };
interface D1ExecResult { count: number; duration: number }
declare abstract class D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName: string): Promise<T | null>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
}
declare abstract class D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<D1ExecResult>;
}
interface ExecutionContext { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void }
interface ScheduledController { readonly scheduledTime: number; readonly cron: string; noRetry(): void }

declare module "cloudflare:workers" {
  export const env: Cloudflare.Env;
  export function waitUntil(promise: Promise<unknown>): void;
}
declare module "vinext/server/fetch-handler" {
  const handler: { fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext): Promise<Response> };
  export default handler;
}

// Le sole funzioni di Next usate da app/sessione.ts (vinext le fornisce con le stesse firme).
declare module "next/headers" {
  export function cookies(): Promise<{ get(name: string): { name: string; value: string } | undefined }>;
}
declare module "next/navigation" {
  export function redirect(url: string): never;
  export function notFound(): never;
}
