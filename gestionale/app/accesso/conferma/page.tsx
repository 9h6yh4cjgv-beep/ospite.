import Conferma from "./conferma";
export const dynamic="force-dynamic";

export default function Page(){
  return <main className="shell entry"><header><a className="brand" href="/">ospite.</a></header>
    <section className="welcome"><h1>Entra in Ospite</h1><Conferma/></section></main>;
}
