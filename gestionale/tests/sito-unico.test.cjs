// Sito unico: pulsante pubblico (`ospite.js`, `/api/widget`) e pannello nello stesso Worker.
// Senza OSPITE_INGRESS_URL la richiesta del cliente entra subito nel database del gestionale,
// con riferimento e reinvii conservati, e nessuna chiamata di scambio verso un altro sito.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-sito-unico-'));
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

let chiamateEsterne=0;
const fetch=async()=>{chiamateEsterne++;throw Error('nel sito unico non si chiama nessun altro sito');};
let actor;
// Ambiente reale del sito unico: nessun OSPITE_INGRESS_URL e nessuna chiave di scambio.
const env={DB:db};
function importTS(file,resolve){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolve,Response,Request,crypto,URL,TextDecoder,TextEncoder,Date,Uint8Array,AbortSignal,fetch,console});
  return exports;
}
const model=importTS('lib/restaurant.ts',require);
const workers={env};
const inbox=importTS('lib/guest-inbox.ts',n=>n==='cloudflare:workers'?workers:require(n));
const ginepro=importTS('lib/ginepro.ts',n=>n==='cloudflare:workers'?workers:require(n));
// Invio email (lib/email.ts): qui non è configurato, quindi non parte nulla.
const email=importTS('lib/email.ts',require);
const notifiche=importTS('lib/notifiche.ts',n=>n==='./email'?email:require(n));
// Salvataggio comune a modulo e chat (lib/richieste.ts) e chat AI (lib/chat.ts, spenta senza chiave).
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const esportazione=importTS('lib/esportazione.ts',require);
const deps=n=>n.endsWith('lib/esportazione')?esportazione:n.endsWith('lib/richieste')?richieste:n.endsWith('lib/chat')?chat:n==='cloudflare:workers'?workers:n.endsWith('lib/email')?email:n.endsWith('lib/notifiche')?notifiche:n.endsWith('guest-inbox')?inbox:n.endsWith('lib/ginepro')?ginepro:n.endsWith('/sessione')?{getUser:async()=>actor}:n.endsWith('lib/restaurant')?model:require(n);
const manager=importTS('app/api/locale/route.ts',deps);
const widget=importTS('app/api/widget/[key]/route.ts',deps);

const base='https://gestionale.example';
function req(route,method='GET',data,origin=base){
  const headers={'content-type':'application/json','x-ospite-account':actor?.userId??''};
  if(origin)headers.origin=origin;
  return new Request(base+route,{method,headers,body:data?JSON.stringify(data):undefined});
}
async function setup(owner,origin){
  actor={userId:owner};
  assert.equal((await manager.PUT(req('/api/locale','PUT',{name:owner,origin,info:'Aperti la sera'}))).status,200);
  return (await (await manager.GET(req('/api/locale'))).json()).venue;
}
const lead=over=>({id:crypto.randomUUID(),contact:'Cliente di prova',email:'cliente@example.invalid',eventDate:'2099-06-12',guests:12,notes:'Compleanno',...over});

test('senza ingresso separato il codice da incollare punta a questo sito e il pannello non segnala errori',async()=>{
  assert.equal(inbox.guestOrigin,'');
  const v=await setup('S1','https://s1.example');
  const report=await (await manager.GET(req('/api/locale'))).json();
  assert.equal(report.guestOrigin,base);
  assert.equal(report.ingress,'direct');
  assert.equal(chiamateEsterne,0);
  assert.ok(v.id);
});

test('la richiesta dal sito del locale entra subito nel pannello con lo stesso riferimento, anche al reinvio',async()=>{
  const v=await setup('S2','https://s2.example');
  const path='/api/widget/'+v.id,ctx={params:Promise.resolve({key:v.id})};
  actor=null;
  const data=lead();
  const first=await widget.POST(req(path,'POST',data,v.origin),ctx);
  assert.equal(first.status,201);
  const {reference}=await first.json();
  assert.match(reference,/^[0-9a-f-]{36}$/);
  const again=await widget.POST(req(path,'POST',data,v.origin),ctx);
  assert.equal(again.status,200);
  assert.equal((await again.json()).reference,reference);
  // Stessa ricevuta con contenuto diverso: nessun doppione e nessun riferimento altrui.
  const altered=await widget.POST(req(path,'POST',{...data,guests:13},v.origin),ctx);
  assert.equal(altered.status,429);
  actor={userId:'S2'};
  const report=await (await manager.GET(req('/api/locale?reference='+reference))).json();
  assert.equal(report.rows.length,1);
  assert.equal(report.rows[0].id,reference);
  assert.equal(report.rows[0].status,'Da valutare');
  assert.equal(report.rows[0].submitted_origin,v.origin);
  assert.equal(report.history.length,1);
  const live=await (await manager.GET(req('/api/locale'))).json();
  assert.deepEqual(live.stats,{total:1,open:1,confirmed:0});
  assert.equal(chiamateEsterne,0);
});

test('il pulsante accetta solo il dominio del suo locale, mai un altro locale o una richiesta senza origine',async()=>{
  const a=await setup('S3','https://s3.example');
  const b=await setup('S4','https://s4.example');
  const ctx={params:Promise.resolve({key:a.id})},path='/api/widget/'+a.id;
  actor=null;
  assert.equal((await widget.POST(req(path,'POST',lead(),b.origin),ctx)).status,403);
  assert.equal((await widget.POST(req(path,'POST',lead(),'https://estraneo.example'),ctx)).status,403);
  assert.equal((await widget.POST(req(path,'POST',lead(),null),ctx)).status,403);
  assert.equal((await widget.OPTIONS(req(path,'OPTIONS',null,b.origin),ctx)).status,403);
  const pre=await widget.OPTIONS(req(path,'OPTIONS',null,a.origin),ctx);
  assert.equal(pre.status,204);
  assert.equal(pre.headers.get('access-control-allow-origin'),a.origin);
  actor={userId:'S3'};
  assert.equal((await (await manager.GET(req('/api/locale'))).json()).stats.total,0);
  actor={userId:'S4'};
  assert.equal((await (await manager.GET(req('/api/locale'))).json()).stats.total,0);
});

test('il link di prova sul sito del locale e l\'anteprima interna finiscono in «Prove», non tra le richieste vere',async()=>{
  const v=await setup('S5','https://s5.example');
  const ctx={params:Promise.resolve({key:v.id})};
  actor=null;
  assert.equal((await widget.POST(req('/api/widget/'+v.id+'?test=1','POST',lead(),v.origin),ctx)).status,201);
  assert.equal((await widget.POST(req('/api/widget/'+v.id,'POST',lead(),base),ctx)).status,201);
  actor={userId:'S5'};
  assert.equal((await (await manager.GET(req('/api/locale'))).json()).stats.total,0);
  assert.equal((await (await manager.GET(req('/api/locale?channel=test'))).json()).stats.total,2);
});

test('ospite.js chiama la rotta dello stesso sito da cui è caricato e spiega il link di prova',()=>{
  const js=readFileSync('public/ospite.js','utf8');
  assert.match(js,/new URL\("\/api\/widget\/" \+ key, script\.src\)/);
  assert.match(js,/ospite_prova/);
  assert.match(js,/vista «Prove» del pannello/);
  assert.ok(!/https?:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(js.replace(/http:\/\/www\.w3\.org[^"']*/g,'')),'nessun indirizzo fisso nel pulsante');
});
