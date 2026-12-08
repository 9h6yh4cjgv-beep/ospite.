// Cronologia degli stati: da quale stato, verso quale, quando e quale gestore. Nessuna chiamata esterna.

const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-cronologia-'));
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

let A,B;
test('ogni cambio di stato registra stato di partenza, nuovo stato e gestore; l\'arrivo resta "Ricevuta"',async()=>{
  A=await gestore('cronologia.a@example.invalid','Locale A','https://a.example');
  B=await gestore('cronologia.b@example.invalid','Locale B','https://b.example');
  const ref=await richiesta(A.venue,'https://a.example','Famiglia Prova');
  let vista=await come(A);
  assert.deepEqual(passi(vista.timeline),[[null,'Da valutare',null]]);
  assert.deepEqual(vista.timeline.map(a=>a.inquiry),[ref]);
  assert.equal((await cambia(A,ref,'Da valutare','In lavorazione')).status,200);
  assert.equal((await cambia(A,ref,'In lavorazione','Confermata')).status,200);
  vista=await come(A);
  // Dalla più vecchia alla più recente nella scheda; dalla più recente in "Attività recenti".
  assert.deepEqual(passi(vista.timeline),[[null,'Da valutare',null],['Da valutare','In lavorazione','te'],['In lavorazione','Confermata','te']]);
  assert.deepEqual(passi(vista.history),[['In lavorazione','Confermata','te'],['Da valutare','In lavorazione','te'],[null,'Da valutare',null]]);
  // Nel database c'è l'id del gestore, non la sua email.
  const righe=sqlite.prepare('SELECT previous,status,manager_id FROM activity WHERE inquiry=? ORDER BY id').all(ref).map(r=>({...r}));
  assert.deepEqual(righe,[{previous:null,status:'Da valutare',manager_id:null},{previous:'Da valutare',status:'In lavorazione',manager_id:A.id},{previous:'In lavorazione',status:'Confermata',manager_id:A.id}]);
  // Ricerca per riferimento: stessa cronologia.
  assert.deepEqual(passi((await come(A,'/api/locale?reference='+ref)).timeline),passi(vista.timeline));
});

test('un cambio fatto su uno stato vecchio non lascia tracce nella cronologia',async()=>{
  const ref=await richiesta(A.venue,'https://a.example','Gruppo Lento');
  assert.equal((await cambia(A,ref,'Da valutare','Archiviata')).status,200);
  // Secondo dispositivo con il pannello non aggiornato: crede che sia ancora "Da valutare".
  assert.equal((await cambia(A,ref,'Da valutare','Confermata')).status,409);
  // Stesso stato: nessun cambio, nessuna riga.
  assert.equal((await cambia(A,ref,'Archiviata','Archiviata')).status,409);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM activity WHERE inquiry=?').get(ref).n,2);
  // Una richiesta archiviata si può riaprire: il ripensamento resta scritto.
  assert.equal((await cambia(A,ref,'Archiviata','In lavorazione')).status,200);
  const vista=await come(A,'/api/locale?reference='+ref);
  assert.deepEqual(passi(vista.timeline),[[null,'Da valutare',null],['Da valutare','Archiviata','te'],['Archiviata','In lavorazione','te']]);
});

test('la cronologia di un locale non si vede dall\'altro, nemmeno col riferimento',async()=>{
  const ref=await richiesta(A.venue,'https://a.example','Riservato A');
  const vistaB=await come(B);
  assert.deepEqual([vistaB.timeline,vistaB.history],[[],[]]);
  const cercaB=await come(B,'/api/locale?reference='+ref);
  assert.deepEqual([cercaB.rows,cercaB.timeline,cercaB.history],[[],[],[]]);
  assert.equal((await cambia(B,ref,'Da valutare','Confermata')).status,409);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM activity WHERE inquiry=? AND manager_id IS NOT NULL').get(ref).n,0);
});

test('cambi di un altro gestore dello stesso locale mostrano la sua email; un gestore tolto resta "un altro gestore"',async()=>{
  // Oggi ogni locale ha un solo gestore: la riga è scritta a mano per provare la lettura, pensata per il personale futuro.
  const ref=await richiesta(A.venue,'https://a.example','Tavolo Condiviso');
  const now=new Date().toISOString();
  sqlite.prepare("INSERT INTO activity(inquiry,changed,status,previous,manager_id) VALUES(?,?,?,?,?)").run(ref,now,'In lavorazione','Da valutare',B.id);
  sqlite.prepare("INSERT INTO activity(inquiry,changed,status,previous,manager_id) VALUES(?,?,?,?,?)").run(ref,now,'Confermata','In lavorazione','id-che-non-esiste-piu');
  const vista=await come(A,'/api/locale?reference='+ref);
  assert.deepEqual(passi(vista.timeline).slice(1),[['Da valutare','In lavorazione',B.email],['In lavorazione','Confermata','un altro gestore']]);
});

test('la cronologia segue la pagina: solo le richieste mostrate, al massimo 30',async()=>{
  const C=await gestore('cronologia.c@example.invalid','Locale C','https://c.example');
  const vecchia=await richiesta(C.venue,'https://c.example','Ottobre',60);
  const recenti=[];
  for(let i=0;i<31;i++)recenti.push(await richiesta(C.venue,'https://c.example','Cliente '+i));
  const prima=await come(C);
  assert.equal(prima.rows.length,30);
  assert.deepEqual(new Set(prima.timeline.map(a=>a.inquiry)),new Set(prima.rows.map(r=>r.id)));
  const seconda=await come(C,'/api/locale?offset=30');
  assert.deepEqual(seconda.timeline.map(a=>a.inquiry),seconda.rows.map(r=>r.id));
  assert.equal(seconda.rows.length,1);
  // Fuori dal periodo di 30 giorni: non nella pagina, ma il riferimento la ritrova con la sua cronologia.
  assert.ok(!prima.timeline.some(a=>a.inquiry===vecchia));
  assert.deepEqual((await come(C,'/api/locale?reference='+vecchia)).timeline.map(a=>a.inquiry),[vecchia]);
});

test('la migrazione 0006 lascia valide le righe già presenti',()=>{
  const vecchio=new DatabaseSync(':memory:');
  const files=readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort();
  assert.ok(files.includes('0006_cronologia_stati.sql'));
  for(const f of files.filter(x=>x<'0006'))vecchio.exec(readFileSync('drizzle/'+f,'utf8'));
  vecchio.exec("INSERT INTO venues(id,owner,name,origin,info) VALUES('v','o','L','https://l.example','')");
  vecchio.exec("INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status) VALUES('i','v','2026-11-01T10:00:00Z','2026-12-01',2,'X','x@example.invalid','','Confermata')");
  vecchio.exec("INSERT INTO activity(inquiry,changed,status) VALUES('i','2026-11-01T10:00:00Z','Da valutare'),('i','2026-11-02T10:00:00Z','Confermata')");
  vecchio.exec(readFileSync('drizzle/0006_cronologia_stati.sql','utf8'));
  assert.deepEqual(vecchio.prepare('SELECT status,previous,manager_id FROM activity ORDER BY id').all().map(r=>({...r})),[{status:'Da valutare',previous:null,manager_id:null},{status:'Confermata',previous:null,manager_id:null}]);
  vecchio.close();
});

test('il pannello mostra la cronologia in ogni scheda e i passaggi nelle attività recenti',()=>{
  const src=readFileSync('app/gestione/dashboard.tsx','utf8');
  assert.match(src,/<h3>Cronologia<\/h3>/);
  assert.match(src,/"Ricevuta · "\+a\.status/);
  assert.match(src,/a\.previous\+" → "\+a\.status/);
  assert.match(src,/\{date\(a\.changed\)\} · \{a\.contact\} · \{step\(a\)\}/);
});
