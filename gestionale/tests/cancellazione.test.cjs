// Cancellazione di una richiesta dal pannello (art. 17 GDPR): solo nel proprio locale, con conferma, cronologia compresa.
// Banco di prova copiato da cronologia.test.cjs. Nessuna chiamata esterna.

const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-cancellazione-'));
const sqlite=new DatabaseSync(join(temp,'db.sqlite'));
after(()=>{sqlite.close();rmSync(temp,{recursive:true,force:true});});
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
function prepare(sql,args=[]){
  return {bind:(...values)=>prepare(sql,values),first:()=>sqlite.prepare(sql).get(...args),run:()=>{
    const stmt=sqlite.prepare(sql);
    if(stmt.columns().length)return {results:stmt.all(...args)};
    const result=stmt.run(...args);return {meta:{changes:Number(result.changes)}};
  }};
}
const db={prepare,batch:statements=>{
  sqlite.exec('BEGIN');
  try{const rows=statements.map(s=>s.run());sqlite.exec('COMMIT');return rows;}
  catch(error){sqlite.exec('ROLLBACK');throw error;}
}};

const registro=[];
const fakeConsole={info:m=>registro.push(m),log:()=>{},error:()=>{},warn:()=>{}};
const env={DB:db,OSPITE_ACCESSO_LINK_IN_CONSOLE:'1',OSPITE_GESTORI_AMMESSI:'@example.invalid'};
const workers={env};
let cookieCorrente=null; // cookie che il browser del test manda alle pagine e rotte del pannello
class Redirect extends Error{constructor(to){super('redirect '+to);this.to=to;}}
const nextHeaders={cookies:async()=>({get:name=>{
  const value=accesso.readCookie(cookieCorrente,name);return value===null?undefined:{name,value};
}})};
const nextNavigation={redirect:to=>{throw new Redirect(to);}};
function importTS(file,resolve){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolve,Response,Request,FormData,URLSearchParams,crypto,URL,TextDecoder,TextEncoder,Date,Uint8Array,AbortSignal,console:fakeConsole,fetch:async()=>{throw Error('nessuna chiamata esterna');}});
  return exports;
}
const accesso=importTS('lib/accesso.ts',require);
const model=importTS('lib/restaurant.ts',require);
const inbox=importTS('lib/guest-inbox.ts',n=>n==='cloudflare:workers'?workers:require(n));
const ginepro=importTS('lib/ginepro.ts',n=>n==='cloudflare:workers'?workers:require(n));
const sessione=importTS('app/sessione.ts',n=>n==='cloudflare:workers'?workers:n==='next/headers'?nextHeaders:n==='next/navigation'?nextNavigation:n.endsWith('lib/accesso')?accesso:require(n));
// Invio email (lib/email.ts): qui non è configurato, quindi non parte nulla.
const email=importTS('lib/email.ts',require);
const notifiche=importTS('lib/notifiche.ts',n=>n==='./email'?email:require(n));
// Salvataggio comune a modulo e chat (lib/richieste.ts) e chat AI (lib/chat.ts, spenta senza chiave).
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const esportazione=importTS('lib/esportazione.ts',require);
const deps=n=>n.endsWith('lib/esportazione')?esportazione:n.endsWith('lib/richieste')?richieste:n.endsWith('lib/chat')?chat:n==='cloudflare:workers'?workers:n.endsWith('lib/email')?email:n.endsWith('lib/notifiche')?notifiche:n.endsWith('lib/accesso')?accesso:n.endsWith('/sessione')?sessione:n.endsWith('guest-inbox')?inbox:n.endsWith('lib/ginepro')?ginepro:n.endsWith('lib/restaurant')?model:require(n);
const chiedi=importTS('app/api/accesso/route.ts',deps);
const entra=importTS('app/api/accesso/entra/route.ts',deps);
const esci=importTS('app/api/accesso/esci/route.ts',deps);
const manager=importTS('app/api/locale/route.ts',deps);
const widget=importTS('app/api/widget/[key]/route.ts',deps);

const base='http://localhost:5173';
function modulo(path,campi,{origin=base,url=base}={}){
  return new Request(url+path,{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded','cf-connecting-ip':'203.0.113.7'},body:new URLSearchParams(campi).toString()});
}
// Chiede il link, lo legge dal registro di sviluppo, preme "Entra" e restituisce il cookie di sessione.
async function accedi(email,returnTo='/gestione'){
  const prima=registro.length;
  const r=await chiedi.POST(modulo('/api/accesso',{email,return_to:returnTo}));
  assert.equal(r.status,303);
  assert.equal(new URL(r.headers.get('location')).search,'?inviato=1');
  assert.equal(registro.length,prima+1);
  const link=new URL(registro.at(-1).split(': ').pop());
  assert.equal(link.origin+link.pathname,base+'/accesso/conferma');
  const token=link.hash.slice(1);
  assert.match(token,/^[0-9a-f]{64}$/);
  const e=await entra.POST(modulo('/api/accesso/entra',{token}));
  assert.equal(e.status,303);
  const setCookie=e.headers.get('set-cookie');
  assert.match(setCookie,/^__Host-ospite_sessione=[0-9a-f]{64}; Path=\/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax$/);
  return {cookie:setCookie.split(';')[0],token,location:e.headers.get('location')};
}
async function chi(cookie){cookieCorrente=cookie;return sessione.getUser();}
function api(route,method='GET',data,{account,origin=base}={}){
  const headers={'content-type':'application/json',origin};
  if(account!==undefined)headers['x-ospite-account']=account;
  return new Request(base+route,{method,headers,body:data?JSON.stringify(data):undefined});
}
async function come(utente,route='/api/locale'){
  cookieCorrente=utente.cookie;
  const r=await manager.GET(api(route,undefined,undefined,{account:utente.id}));
  assert.equal(r.status,200);
  return r.json();
}
async function cambia(utente,id,previous,status){
  cookieCorrente=utente.cookie;
  return manager.PATCH(api('/api/locale','PATCH',{id,status,previous},{account:utente.id}));
}
async function gestore(email,locale,origin){
  const {cookie}=await accedi(email);
  const id=(await chi(cookie)).userId;
  const utente={cookie,id,email};
  cookieCorrente=cookie;
  assert.equal((await manager.PUT(api('/api/locale','PUT',{name:locale,origin,info:''},{account:id}))).status,200);
  utente.venue=(await come(utente)).venue;
  return utente;
}
let clienti=0;
// Ogni richiesta arriva da un cliente diverso (indirizzo IP diverso): il modulo accetta al massimo 20 invii all'ora per indirizzo.
async function richiesta(venue,origin,contact,submittedDaysAgo=0){
  cookieCorrente=null;
  const ip='198.51.100.'+(++clienti%250);
  const id=crypto.randomUUID();
  const r=await widget.POST(new Request(base+'/api/widget/'+venue.id,{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':ip},body:JSON.stringify({id,contact,email:'cliente@example.invalid',eventDate:'2099-06-12',guests:6,notes:''})}),{params:Promise.resolve({key:venue.id})});
  assert.equal(r.status,201);
  const {reference}=await r.json();
  if(submittedDaysAgo)sqlite.prepare('UPDATE inquiries SET submitted=? WHERE id=?').run(new Date(Date.now()-submittedDaysAgo*86400000).toISOString(),reference);
  return reference;
}
const passi=lista=>lista.map(a=>[a.previous,a.status,a.actor]);

async function cancella(utente,id,conferma,{origin=base,account=utente.id}={}){
  cookieCorrente=utente.cookie;
  return manager.DELETE(api('/api/locale','DELETE',{id,conferma},{account,origin}));
}
const conta=(tabella,ref)=>sqlite.prepare(`SELECT count(*) AS n FROM ${tabella} WHERE ${tabella==='activity'?'inquiry':'id'}=?`).get(ref).n;

let A,B;
test('il gestore cancella una richiesta del suo locale: spariscono richiesta, cronologia e agenda',async()=>{
  A=await gestore('cancella.a@example.invalid','Locale A','https://a.example');
  B=await gestore('cancella.b@example.invalid','Locale B','https://b.example');
  const ref=await richiesta(A.venue,'https://a.example','Famiglia  Rossi');
  const resta=await richiesta(A.venue,'https://a.example','Famiglia Bianchi');
  assert.equal((await cambia(A,ref,'Da valutare','Confermata')).status,200);
  assert.equal(conta('activity',ref),2);
  const prima=registro.length;
  // Spazi e maiuscole non contano nella conferma.
  const r=await cancella(A,ref,'  famiglia rossi ');
  assert.equal(r.status,200);
  assert.deepEqual([conta('inquiries',ref),conta('activity',ref)],[0,0]);
  // Il registro dice solo che c'è stata una cancellazione: niente nome, email o riferimento.
  assert.deepEqual(registro.slice(prima),['[cancellazione] una richiesta cancellata dal gestore']);
  const vista=await come(A);
  assert.deepEqual(vista.rows.map(x=>x.id),[resta]);
  assert.ok(!vista.timeline.some(a=>a.inquiry===ref));
  assert.ok(!vista.history.some(a=>a.contact.includes('Rossi')));
  assert.deepEqual((await come(A,'/api/locale?reference='+ref)).rows,[]);
  const agenda=await come(A,'/api/locale?agenda=2099-06-12');
  assert.deepEqual(agenda.bookings,[]);
  // Una seconda volta: non c'è più.
  assert.equal((await cancella(A,ref,'Famiglia Rossi')).status,404);
  assert.equal(conta('inquiries',resta),1);
});

test('un gestore non può cancellare le richieste di un altro locale, nemmeno conoscendo riferimento e nome',async()=>{
  const ref=await richiesta(A.venue,'https://a.example','Riservato A');
  const r=await cancella(B,ref,'Riservato A');
  assert.equal(r.status,404);
  assert.deepEqual([conta('inquiries',ref),conta('activity',ref)],[1,1]);
  assert.equal((await come(A,'/api/locale?reference='+ref)).rows.length,1);
});

test('senza la conferma giusta, da un\'altra origine o senza sessione non si cancella nulla',async()=>{
  const ref=await richiesta(A.venue,'https://a.example','Tavolo Nove');
  assert.equal((await cancella(A,ref,'Tavolo Otto')).status,400);
  assert.equal((await cancella(A,ref,'')).status,400);
  assert.equal((await cancella(A,ref,'Tavolo Nove',{origin:'https://cattivo.example'})).status,403);
  assert.equal((await cancella(A,ref,'Tavolo Nove',{account:B.id})).status,403);
  cookieCorrente=null;
  assert.equal((await manager.DELETE(api('/api/locale','DELETE',{id:ref,conferma:'Tavolo Nove'},{account:A.id}))).status,401);
  // Campi in più, id non valido o corpo non JSON: rifiutati.
  cookieCorrente=A.cookie;
  assert.equal((await manager.DELETE(api('/api/locale','DELETE',{id:ref,conferma:'Tavolo Nove',tutte:true},{account:A.id}))).status,400);
  assert.equal((await manager.DELETE(api('/api/locale','DELETE',{id:'non-un-id',conferma:'Tavolo Nove'},{account:A.id}))).status,400);
  assert.deepEqual([conta('inquiries',ref),conta('activity',ref)],[1,1]);
  assert.equal((await cancella(A,ref,'Tavolo Nove')).status,200);
  assert.equal(conta('inquiries',ref),0);
});

test('le richieste del locale dimostrativo Ginepro non si cancellano',async()=>{
  const delGinepro=utente=>{cookieCorrente=utente.cookie;return manager.DELETE(new Request(base+'/api/locale?prova=ginepro',{method:'DELETE',headers:{'content-type':'application/json',origin:base,'x-ospite-account':utente.id},body:JSON.stringify({id:crypto.randomUUID(),conferma:'x'})}));};
  // Un gestore qualsiasi non entra nella prova.
  assert.equal((await delGinepro(A)).status,403);
  // Il gestore della prova entra, ma la cancellazione è rifiutata.
  env.OSPITE_DEMO_OWNER_EMAIL='prova.ginepro@example.invalid';
  try{
    const {cookie}=await accedi('prova.ginepro@example.invalid');
    const G={cookie,id:(await chi(cookie)).userId};
    const r=await delGinepro(G);
    assert.equal(r.status,405);
    assert.equal((await r.json()).error,'Le richieste del locale dimostrativo non si cancellano.');
  }finally{delete env.OSPITE_DEMO_OWNER_EMAIL;}
});

test('il pannello offre la cancellazione con il nome da riscrivere, tranne nel locale dimostrativo',()=>{
  const src=readFileSync('app/gestione/dashboard.tsx','utf8');
  assert.match(src,/\{!demo&&<details className="erase"><summary>Cancella richiesta<\/summary>/);
  assert.match(src,/save\("DELETE",\{id:r\.id,conferma\},"Richiesta cancellata\."\)/);
  assert.match(src,/<input name="conferma" required/);
});
