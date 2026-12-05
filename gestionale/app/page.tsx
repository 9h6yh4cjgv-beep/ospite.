import {isDemoManager} from "../lib/ginepro";
import {signInPath} from "../lib/accesso";
import {getUser} from "./sessione";
export const dynamic="force-dynamic";
export default async function Home(){
  const user=await getUser();
  return <main className="shell entry"><header><span className="brand">ospite.</span><nav aria-label="Sito di Ospite"><a href="/servizio.html">Il servizio</a> <a href="/demo.html">Esplora la demo</a></nav></header><section className="welcome"><h1>Il tuo locale,<br/>in Ospite.</h1><p>Ricevi le richieste dal tuo sito e segui ogni evento, dal primo contatto alla conferma.</p><a className="button" href={user?"/gestione":signInPath("/gestione")}>{user?"Apri il tuo pannello":"Accedi"}</a>{user&&isDemoManager(user.email)&&<p><a href="/gestione/ginepro">Apri la prova Trattoria Ginepro</a></p>}</section></main>;
}
