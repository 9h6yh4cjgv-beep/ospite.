import {env} from "cloudflare:workers";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {SESSION_COOKIE, sessionManager, signInPath, type Manager} from "../lib/accesso";

// Al posto di app/chatgpt-auth.ts: il gestore è chi ha un cookie di sessione valido in D1.
export async function getUser(): Promise<Manager | null> {
  if (!env.DB) return null;
  const store = await cookies();
  return sessionManager(env.DB, store.get(SESSION_COOKIE)?.value);
}

export async function requireUser(returnTo: string): Promise<Manager> {
  const user = await getUser();
  if (user) return user;
  redirect(signInPath(returnTo));
}
