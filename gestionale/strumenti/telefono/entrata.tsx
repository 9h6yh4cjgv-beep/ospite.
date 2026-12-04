// Entrata per la prova delle schermate a misura di telefono (strumenti/telefono/schermate.mjs).
// Mostra le pagine vere di app/ con sessione e ambiente finti; le API sono simulate da Playwright.
import "../../app/globals.css";
import type {ReactNode} from "react";
import {createRoot} from "react-dom/client";
import Home from "../../app/page";
import Accesso from "../../app/accesso/page";
import Conferma from "../../app/accesso/conferma/page";
import Gestione from "../../app/gestione/page";
import Ginepro from "../../app/gestione/ginepro/page";
import {Reindirizzo} from "next/navigation";

const query=()=>Promise.resolve(Object.fromEntries(new URLSearchParams(location.search)));
const pagine:Record<string,()=>ReactNode|Promise<ReactNode>>={
  "/":()=>Home(),
  "/accesso":()=>Accesso({searchParams:query()}),
  "/accesso/conferma":()=>Conferma(),
  "/gestione":()=>Gestione(),
  "/gestione/ginepro":()=>Ginepro(),
};
async function mostra(){
  const root=createRoot(document.getElementById("radice")!);
  const pagina=pagine[location.pathname];
  try{root.render(pagina?await pagina():<p>Pagina non trovata</p>);}
  catch(e){if(e instanceof Reindirizzo)root.render(<p data-reindirizzo={e.path}>Reindirizzato a {e.path}</p>);else throw e;}
}
void mostra();
