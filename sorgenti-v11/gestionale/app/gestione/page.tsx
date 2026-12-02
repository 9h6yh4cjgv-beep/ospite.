import {chatGPTSignOutPath,requireChatGPTUser} from "../chatgpt-auth";
import Dashboard from "./dashboard";
export const dynamic="force-dynamic";
export default async function Page(){
  const user=await requireChatGPTUser("/gestione");
  return <main className="shell"><header><a className="brand" href="/">ospite.</a><div className="identity"><span>{user.displayName}</span><a target="_top" href={chatGPTSignOutPath("/")}>Esci</a></div></header><Dashboard account={user.userId}/></main>;
}
