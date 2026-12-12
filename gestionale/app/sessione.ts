import {env} from "cloudflare:workers";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {gestoreAmmesso, SESSION_COOKIE, sessionManager, signInPath, type Manager} from "../lib/accesso";

// Al posto di app/chatgpt-auth.ts: il gestore è chi ha un cookie di sessione valido in D1.
export async function getUser(): Promise<Manager | null> {
  if (!env.DB) return null;
  const store = await cookies();
  const user = await sessionManager(env.DB, store.get(SESSION_COOKIE)?.value);
  // Chi viene tolto da OSPITE_GESTORI_AMMESSI perde subito l'accesso, anche con una sessione ancora aperta.
  return user && gestoreAmmesso(user.email, env.OSPITE_GESTORI_AMMESSI, env.OSPITE_DEMO_OWNER_EMAIL) ? user : null;
}

export async function requireUser(returnTo: string): Promise<Manager> {
  const user = await getUser();
  if (user) return user;
  redirect(signInPath(returnTo));
}
