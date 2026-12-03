import {env} from "cloudflare:workers";

// This shared demonstration tenant is independent of every personal workspace.
export const ginepro = {
  id: "f05cb05b-c769-4cea-8383-622233886212",
  owner: "demo:ginepro",
  name: "Trattoria Ginepro",
  // Da wrangler.jsonc (vars); il dominio .invalid non risponde mai, quindi senza configurazione il pulsante resta chiuso.
  origin: (env.OSPITE_DEMO_SITE_URL ?? "").trim().replace(/\/+$/, "") || "https://ginepro.example.invalid",
  info: "Trattoria sarda dimostrativa. Il menù di gruppo costa €45 a persona. Puoi chiedere una cena privata o un catering. Usa solo dati fittizi."
};
export function isDemoManager(email?: string) {
  const allowed = env.OSPITE_DEMO_OWNER_EMAIL?.trim().toLowerCase();
  return Boolean(allowed && email?.trim().toLowerCase() === allowed);
}
// The short-lived test runner is restricted to this demo tenant and expires with OSPITE_DEMO_RUN (token hashed, 13-digit expiry).
export async function demoRunner(request: Request) {
  const configured = env.OSPITE_DEMO_RUN?.split(".");
  if (!configured || configured.length !== 2 || !/^\d{13}$/.test(configured[0]) || Date.now() >= Number(configured[0])) return false;
  const token = request.headers.get("X-Ospite-Demo-Run");
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,"0")).join("");
  return hex === configured[1];
}
export async function prepareGinepro() {
  await env.DB!.prepare("INSERT INTO venues(id,owner,name,origin,info) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING")
    .bind(ginepro.id,ginepro.owner,ginepro.name,ginepro.origin,ginepro.info).run();
}
