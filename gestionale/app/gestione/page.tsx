import {requireUser} from "../sessione";
import Dashboard from "./dashboard";
import Esci from "./esci";
export const dynamic="force-dynamic";
export default async function Page(){
  const user=await requireUser("/gestione");
  return <main className="shell"><header><a className="brand" href="/">ospite.</a><div className="identity"><span>{user.displayName}</span><Esci/></div></header><Dashboard account={user.userId}/></main>;
}
