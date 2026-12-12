"use client";
import {useEffect,useState} from "react";
import {calendarFile,type Appointment} from "../../lib/booking-calendar";

type Day = {day:string;bookings:number;guests:number};
type Data = {days:Day[];bookings:Appointment[]};
type Props = {demo?:boolean;account:string;channel:string;exportEnabled:boolean;revision:object};
const pad=(n:number)=>String(n).padStart(2,"0");
const isoLocal=(d:Date)=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const displayDay=(iso:string)=>new Date(iso+"T12:00:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});
function download(row:Appointment,channel:string){
  const url=URL.createObjectURL(new Blob([calendarFile(row,channel)],{type:"text/calendar;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;link.download="ospite-"+row.event_date+"-"+row.id.slice(0,8)+".ics";
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function Agenda({demo=false,account,channel,exportEnabled,revision}:Props){
  const [day,setDay]=useState(()=>isoLocal(new Date()));
  const [offset,setOffset]=useState(0);
  const [attempt,retry]=useState(0);
  const [result,setResult]=useState<{key:string;revision:object;data?:Data;error?:string}|null>(null);
  const key=account+"/"+channel+"/"+day+"/"+offset;
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){
      try{
        const params=new URLSearchParams({agenda:day,channel,offset:String(offset)});
        if(demo)params.set("prova","ginepro");
        const res=await fetch("/api/locale?"+params,{headers:{"X-Ospite-Account":account},cache:"no-store",signal:controller.signal});
        if(!res.ok) throw Error(res.status===401||res.status===403?"Rientra nel tuo account per aprire l’agenda.":"Impossibile caricare l’agenda.");
        const data:Data=await res.json();
        if(!controller.signal.aborted)setResult({key,revision,data});
      }catch(e){if(!controller.signal.aborted)setResult({key,revision,error:(e as Error).message});}
    }
    void read();return ()=>controller.abort();
  },[account,channel,day,offset,key,revision,attempt,demo]);
  const current=result?.key===key&&result.revision===revision?result:null;
  const data=current?.data;
  const month=day.slice(0,7);
  const first=new Date(month+"-01T12:00:00");
  const count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  const blank=(first.getDay()+6)%7;
  const booked=new Map(data?.days.map(d=>[d.day,d]));
  const selected=booked.get(day);
  function pick(value:string){setDay(value);setOffset(0);}
  return <section className="panel agenda" aria-label="Agenda delle conferme">
    <div className="row"><h2>{channel==="test"?"Agenda delle prove":channel==="legacy"?"Agenda dello storico":"Agenda delle conferme"}</h2>
      <label>Mese <input type="month" value={month} min="1000-01" max="9999-12" onChange={e=>{if(e.target.validity.valid&&/^\d{4}-\d{2}$/.test(e.target.value))pick(e.target.value+"-01");}}/></label></div>
    <p>Le richieste confermate compaiono nel giorno dell’evento. Se riapri o archivi una richiesta, l’agenda si aggiorna.</p>
    <div className="month-grid" role="group" aria-label="Scegli un giorno">
      {["Lun","Mar","Mer","Gio","Ven","Sab","Dom"].map(w=><span aria-hidden="true" key={w}>{w}</span>)}
      {Array.from({length:blank},(_,i)=><span key={"blank"+i} aria-hidden="true"/>)}
      {Array.from({length:count},(_,i)=>{
        const date=month+"-"+pad(i+1),n=booked.get(date)?.bookings;
        return <button key={date} type="button" aria-pressed={day===date} aria-label={displayDay(date)+(data?", "+(n??0)+" confermate":"")} onClick={()=>pick(date)}>
          {i+1}{!!n&&<small>{n}</small>}</button>;
      })}
    </div>
    <h3>{displayDay(day)}</h3>
    {current?.error?<p role="alert">{current.error} <button onClick={()=>retry(n=>n+1)}>Riprova</button></p>:
      !data?<p role="status">Caricamento dell’agenda…</p>:!selected?<p>Nessuna prenotazione confermata.</p>:<>
      <p>{selected.bookings} {selected.bookings===1?"conferma":"conferme"} · {selected.guests} ospiti</p>
      <ul className="booking-list">{data.bookings.map(row=><li key={row.id}><span><strong>{row.contact}</strong> · {row.guests} ospiti</span>
        {exportEnabled&&<button onClick={()=>download(row,channel)}>Scarica evento .ics</button>}</li>)}</ul>
      {(offset>0||selected.bookings>offset+30)&&<div className="actions"><button disabled={!offset} onClick={()=>setOffset(n=>n-30)}>Precedenti del giorno</button>
        <button disabled={selected.bookings<=offset+30} onClick={()=>setOffset(n=>n+30)}>Successive del giorno</button></div>}
    </>}
  </section>;
}
