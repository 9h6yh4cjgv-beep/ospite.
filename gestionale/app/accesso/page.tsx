import {redirect} from "next/navigation";
import {safeReturnPath} from "../../lib/accesso";
import {getUser} from "../sessione";

export const dynamic="force-dynamic";
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const messages:Record<string,string>={
  email:"Controlla l'indirizzo email e riprova.",
  troppi:"Hai chiesto troppi link in poco tempo. Riprova tra un'ora.",
  scaduto:"Il link è scaduto o è già stato usato. Chiedine uno nuovo.",
  invio:"Non siamo riusciti a mandare l'email in questo momento. Riprova più tardi.",
  servizio:"Il servizio non è disponibile in questo momento. Riprova più tardi.",
};

export default async function Accesso({searchParams}:Props){
  const params=await searchParams;
  const one=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]:v;
  const returnTo=safeReturnPath(one(params.return_to));
  if(await getUser())redirect(returnTo);
  const error=messages[one(params.errore)??""];
  const sent=one(params.inviato)==="1";
  const uscitoOvunque=one(params.uscito)==="tutti";
  return <main className="shell entry"><header><a className="brand" href="/">ospite.</a></header>
    <section className="welcome"><h1>Accedi</h1>
      {sent
        ?<><p role="status">Se l&apos;indirizzo è abilitato per un locale, tra poco ricevi un&apos;email con il link per entrare. Il link vale 15 minuti e si usa una volta sola.</p>
          <p>Non arriva nulla? Controlla lo spam. Se il tuo locale non usa ancora Ospite, <a href="/richiedi.html">richiedilo qui</a>.</p></>
        :<form method="post" action="/api/accesso" className="fields">
          <p>Scrivi l&apos;email del tuo locale: ti mandiamo un link per entrare, senza password. L&apos;accesso è riservato ai locali che usano Ospite.</p>
          {uscitoOvunque&&<p className="notice" role="status">Sei uscito da tutti i dispositivi. Per rientrare chiedi un nuovo link.</p>}
          {error&&<p className="notice" role="alert">{error}</p>}
          <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
          <input type="hidden" name="return_to" value={returnTo}/>
          <div><button className="button" type="submit">Mandami il link</button></div>
        </form>}
    </section></main>;
}
