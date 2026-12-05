import {requireUser} from "../../sessione";
import {ginepro,isDemoManager} from "../../../lib/ginepro";
import Dashboard from "../dashboard";
export const dynamic="force-dynamic";
export default async function Page() {
  const user=await requireUser("/gestione/ginepro");
  if (!isDemoManager(user.email)) return <main className="shell"><header><a className="brand" href="/">ospite.</a></header><div className="desk"><h1>Area dimostrativa riservata</h1><a className="link" href="/gestione">Apri il tuo locale</a></div></main>;
  return <main className="shell"><header><a className="brand" href="/gestione">ospite.</a><span>{user.displayName}</span></header>
    <p>Locale di prova · <a href={ginepro.origin} target="_blank" rel="noreferrer">Apri il sito come cliente</a></p>
    <Dashboard account={user.userId} demo/></main>;
}
