import {requireChatGPTUser} from "../../chatgpt-auth";
import {ginepro,isDemoManager} from "../../../lib/ginepro";
import Dashboard from "../dashboard";
export const dynamic="force-dynamic";
export default async function Page() {
  const user=await requireChatGPTUser("/gestione/ginepro");
  if (!isDemoManager(user.email)) return <main className="shell"><h1>Area dimostrativa riservata</h1><a href="/gestione">Apri il tuo locale</a></main>;
  return <main className="shell"><header><a className="brand" href="/gestione">ospite.</a><span>{user.displayName}</span></header>
    <p>Locale di prova · <a href={ginepro.origin} target="_blank" rel="noreferrer">Apri il sito come cliente</a></p>
    <Dashboard account={user.userId} demo/></main>;
}
