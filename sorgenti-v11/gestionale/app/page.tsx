import {isDemoManager} from "../lib/ginepro";
import {chatGPTSignInPath,getChatGPTUser} from "./chatgpt-auth";
export const dynamic="force-dynamic";
export default async function Home(){
  const user=await getChatGPTUser();
  return <main className="shell entry"><header><span className="brand">ospite.</span><a href="/demo.html">Esplora la demo</a></header><section className="welcome"><h1>Il tuo locale,<br/>in Ospite.</h1><p>Ricevi le richieste dal tuo sito e segui ogni evento, dal primo contatto alla conferma.</p><a className="button" target="_top" href={user?"/gestione":chatGPTSignInPath("/gestione")}>{user?"Apri il tuo pannello":"Accedi con ChatGPT"}</a>{user&&isDemoManager(user.email)&&<p><a href="/gestione/ginepro">Apri la prova Trattoria Ginepro</a></p>}</section></main>;
}
