// Sostituto di app/sessione.ts: il gestore collegato arriva dallo scenario, niente cookie né database.
import {redirect} from "next/navigation";
type Manager={userId:string;email:string;displayName:string};
const utente=()=>(globalThis as {__scenario?:{utente?:Manager|null}}).__scenario?.utente??null;
export async function getUser(){return utente();}
export async function requireUser(returnTo:string){const u=utente();if(!u)redirect("/accesso?return_to="+encodeURIComponent(returnTo));return u;}
