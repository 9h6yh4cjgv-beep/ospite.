"use client";
import {useEffect,useState} from "react";

// Il token arriva dopo il "#" del link, quindi non passa dai server né dai registri.
// Si usa solo premendo "Entra": chi apre il link in anteprima (antivirus delle email) non lo consuma.
export default function Conferma(){
  const [token,setToken]=useState<string|null>(null);
  useEffect(()=>{
    const value=window.location.hash.slice(1);
    setToken(/^[0-9a-f]{64}$/.test(value)?value:"");
    if(value)history.replaceState(null,"",window.location.pathname);
  },[]);
  if(token===null)return <p>Un momento…</p>;
  if(!token)return <p>Questo link non è completo. <a href="/accesso">Chiedine uno nuovo</a>.</p>;
  return <form method="post" action="/api/accesso/entra">
    <p>Premi il pulsante per entrare nel pannello del tuo locale da questo dispositivo. Resterai collegato per 30 giorni.</p>
    <input type="hidden" name="token" value={token}/>
    <button className="button" type="submit">Entra</button>
  </form>;
}
