import {z} from "zod";

export const states = ["Da valutare", "In lavorazione", "Confermata", "Archiviata"] as const;
const domain = z.string().trim().max(255).url().refine(value => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash;
  } catch { return false; }
}, "Inserisci il dominio HTTPS, senza un percorso.").transform(value => new URL(value).origin);
export const profile = z.object({
  name:z.string().trim().min(1).max(90),
  origin:domain,
  info:z.string().trim().max(1200)
});
export const statusChange = z.object({ id:z.string().uuid(), status:z.enum(states), previous:z.enum(states) });
export const agendaDay = z.string().date();
export const calendarSetting = z.object({service:z.literal("calendar-export"),enabled:z.boolean()}).strict();
export const booking = z.object({
  id:z.string().uuid(),
  contact:z.string().trim().min(1).max(120),
  email:z.string().trim().email().max(254),
  eventDate:z.string().date().refine(value => value >= new Date(Date.now()-86400000).toISOString().slice(0,10)),
  guests:z.number().int().min(1).max(10000),
  notes:z.string().trim().max(1200)
});
export async function readInput(request:Request,limite=12000) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks:Uint8Array[]=[]; let size=0;
  try {
    while (true) {
      const {done,value}=await reader.read(); if(done) break;
      size+=value.byteLength;
      if(size>limite){await reader.cancel();return null;}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size); let pos=0;
    for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {return null;}
}
export function json(data:unknown,status=200,headers:Record<string,string>={}) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store",...headers}});
}
