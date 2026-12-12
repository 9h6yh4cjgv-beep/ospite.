// Esportazione dei dati del locale (art. 15 e 20 GDPR, fine contratto): solo il proprio locale, JSON e CSV.
// Banco di prova copiato da cancellazione.test.cjs. Nessuna chiamata esterna.

const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-esportazione-'));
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
const esportazione=importTS('lib/esportazione.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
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
async function richiesta(venue,origin,contact,submittedDaysAgo=0,notes=''){
  cookieCorrente=null;
  const ip='198.51.100.'+(++clienti%250);
  const id=crypto.randomUUID();
  const r=await widget.POST(new Request(base+'/api/widget/'+venue.id,{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':ip},body:JSON.stringify({id,contact,email:'cliente@example.invalid',eventDate:'2099-06-12',guests:6,notes})}),{params:Promise.resolve({key:venue.id})});
  assert.equal(r.status,201);
  const {reference}=await r.json();
  if(submittedDaysAgo)sqlite.prepare('UPDATE inquiries SET submitted=? WHERE id=?').run(new Date(Date.now()-submittedDaysAgo*86400000).toISOString(),reference);
  return reference;
}

async function scarica(utente,formato,{account=utente.id,query=''}={}){
  cookieCorrente=utente.cookie;
  return manager.GET(api('/api/locale?esporta='+formato+query,undefined,undefined,{account}));
}
// Legge un CSV semplice (RFC 4180) per controllare celle con virgole, virgolette e a capo.
function leggiCsv(testo){
  const righe=[];let riga=[],cella='',dentro=false;
  for(let i=0;i<testo.length;i++){const c=testo[i];
    if(dentro){if(c==='"'&&testo[i+1]==='"'){cella+='"';i++;}else if(c==='"')dentro=false;else cella+=c;}
    else if(c==='"')dentro=true;else if(c===',' ){riga.push(cella);cella='';}
    else if(c==='\r'&&testo[i+1]==='\n'){riga.push(cella);righe.push(riga);riga=[];cella='';i++;}
    else cella+=c;}
  return righe;
}

let A,B,vecchia,confermata,prova;
test('il gestore scarica in JSON tutte le richieste del suo locale, di ogni periodo e tipo, con la cronologia',async()=>{
  A=await gestore('esporta.a@example.invalid','Locale A','https://a.example');
  B=await gestore('esporta.b@example.invalid','Locale B','https://b.example');
  vecchia=await richiesta(A.venue,'https://a.example','Cliente Vecchio',400);
  confermata=await richiesta(A.venue,'https://a.example','Famiglia Rossi',0,'Tavolo vicino alla finestra, "se possibile"');
  await richiesta(B.venue,'https://b.example','Segreto di B');
  // Una prova (canale test) dal link di prova del locale.
  sqlite.prepare("UPDATE inquiries SET channel='test' WHERE id=?").run(vecchia);
  prova=vecchia;
  assert.equal((await cambia(A,confermata,'Da valutare','Confermata')).status,200);
  const prima=registro.length;
  const r=await scarica(A,'json');
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-type'),/^application\/json; charset=utf-8$/);
  assert.match(r.headers.get('content-disposition'),/^attachment; filename="ospite-dati-\d{4}-\d{2}-\d{2}\.json"$/);
  assert.equal(r.headers.get('cache-control'),'private, no-store');
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  const dati=JSON.parse(await r.text());
  assert.equal(dati.formato,'ospite-esportazione-1');
  assert.deepEqual(dati.locale,{nome:'Locale A',dominio:'https://a.example',informazioni:'',lingua:'it',informativa:''});
  assert.deepEqual(dati.richieste.map(x=>x.contact),['Cliente Vecchio','Famiglia Rossi']);
  const rossi=dati.richieste.find(x=>x.id===confermata);
  assert.equal(rossi.status,'Confermata');
  assert.equal(rossi.email,'cliente@example.invalid');
  assert.deepEqual(rossi.cronologia.map(a=>[a.previous,a.status,a.actor]),[[null,'Da valutare',null],['Da valutare','Confermata','esporta.a@example.invalid']]);
  assert.equal(dati.richieste.find(x=>x.id===prova).channel,'test');
  // Niente dati di B, e il registro non scrive i dati esportati.
  assert.ok(!JSON.stringify(dati).includes('Segreto di B'));
  assert.deepEqual(registro.slice(prima),['[esportazione] dati del locale scaricati dal gestore (json)']);
});

test('il CSV si apre con Excel: BOM, intestazioni italiane, virgolette e formule neutralizzate',async()=>{
  const formula=await richiesta(A.venue,'https://a.example','=HYPERLINK("http://cattivo.example","clic")',0,'+39 333 000 0000\nseconda riga');
  const r=await scarica(A,'csv');
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-type'),/^text\/csv; charset=utf-8$/);
  assert.match(r.headers.get('content-disposition'),/filename="ospite-dati-\d{4}-\d{2}-\d{2}\.csv"$/);
  const testo=await r.text();
  // TextDecoder di Response.text() toglie il BOM: lo si controlla sui byte.
  const byte=new Uint8Array(await (await scarica(A,'csv')).arrayBuffer());
  assert.deepEqual([...byte.slice(0,3)],[0xEF,0xBB,0xBF]);
  const righe=leggiCsv(testo);
  assert.deepEqual(righe[0],['Riferimento','Tipo','Ricevuta','Provenienza','Data evento','Ospiti','Nome','Email','Note','Stato']);
  assert.equal(righe.length,4);
  const perId=Object.fromEntries(righe.slice(1).map(x=>[x[0],x]));
  assert.equal(perId[prova][1],'prova');
  assert.equal(perId[confermata][1],'vera');
  assert.equal(perId[confermata][8],'Tavolo vicino alla finestra, "se possibile"');
  assert.equal(perId[confermata][9],'Confermata');
  assert.equal(perId[formula][6],'\'=HYPERLINK("http://cattivo.example","clic")');
  assert.equal(perId[formula][8],'\'+39 333 000 0000\nseconda riga');
  assert.ok(!testo.includes('Segreto di B'));
});

test('un gestore scarica solo il proprio locale; senza sessione, con un altro account o un formato strano non scarica nulla',async()=>{
  const r=await scarica(B,'json');
  assert.equal(r.status,200);
  const dati=JSON.parse(await r.text());
  assert.deepEqual(dati.richieste.map(x=>x.contact),['Segreto di B']);
  assert.ok(!JSON.stringify(dati).includes('Famiglia Rossi'));
  assert.equal((await scarica(A,'json',{account:B.id})).status,403);
  assert.equal((await scarica(A,'xlsx')).status,400);
  assert.equal((await scarica(A,'')).status,400);
  cookieCorrente=null;
  assert.equal((await manager.GET(api('/api/locale?esporta=json',undefined,undefined,{account:A.id}))).status,401);
  // Un gestore senza locale configurato non riceve un file.
  const {cookie}=await accedi('senza.locale@example.invalid');
  const C={cookie,id:(await chi(cookie)).userId};
  const vuoto=await scarica(C,'json');
  assert.deepEqual(await vuoto.json(),{venue:null});
});

test('una richiesta cancellata non compare più nell\'esportazione',async()=>{
  cookieCorrente=A.cookie;
  const d=await manager.DELETE(api('/api/locale','DELETE',{id:confermata,conferma:'Famiglia Rossi'},{account:A.id}));
  assert.equal(d.status,200);
  const dati=JSON.parse(await (await scarica(A,'json')).text());
  assert.ok(!dati.richieste.some(x=>x.id===confermata));
  assert.ok(!(await (await scarica(A,'csv')).text()).includes('Famiglia Rossi'));
});

test('il pannello offre i due download con l\'intestazione dell\'account',()=>{
  const src=readFileSync('app/gestione/dashboard.tsx','utf8');
  assert.match(src,/<h2>Dati del locale<\/h2>/);
  assert.match(src,/onClick=\{\(\)=>esporta\("csv"\)\}>Scarica CSV<\/button>/);
  assert.match(src,/onClick=\{\(\)=>esporta\("json"\)\}>Scarica JSON<\/button>/);
  assert.match(src,/fetch\("\/api\/locale\?"\+params,\{cache:"no-store",headers:\{"X-Ospite-Account":account\}\}\)/);
});

test('cellaCsv: formule, virgolette e valori vuoti',()=>{
  const {cellaCsv}=esportazione;
  assert.equal(cellaCsv(null),'');
  assert.equal(cellaCsv(6),'6');
  assert.equal(cellaCsv('-2+3'),"'-2+3");
  assert.equal(cellaCsv('@SUM(A1)'),"'@SUM(A1)");
  assert.equal(cellaCsv('\tx'),"'\tx");
  assert.equal(cellaCsv('a "b", c'),'"a ""b"", c"');
  assert.equal(cellaCsv('Caffè ☕'),'Caffè ☕');
});
