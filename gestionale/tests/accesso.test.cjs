// Accesso proprio del gestore: link via email, sessione in D1, due gestori isolati.
// Nessuna chiamata esterna: il link si legge dal registro di sviluppo (solo localhost).
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-accesso-'));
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

test('il link porta dentro una volta sola, apre una sessione di 30 giorni e torna alla pagina chiesta',async()=>{
  const {cookie,token,location}=await accedi('Gestore.A@Example.invalid','/gestione/ginepro');
  assert.equal(location,base+'/gestione/ginepro');
  const user=await chi(cookie);
  assert.equal(user.email,'gestore.a@example.invalid');
  // Secondo uso dello stesso link: rifiutato, nessuna nuova sessione.
  const di_nuovo=await entra.POST(modulo('/api/accesso/entra',{token}));
  assert.equal(di_nuovo.headers.get('location'),base+'/accesso?errore=scaduto');
  assert.equal(di_nuovo.headers.get('set-cookie'),null);
  // Stesso gestore da un secondo dispositivo: stesso account, sessione diversa.
  const secondo=await accedi('gestore.a@example.invalid');
  assert.notEqual(secondo.cookie,cookie);
  assert.equal((await chi(secondo.cookie)).userId,user.userId);
});

test('link scaduto dopo 15 minuti, sessione scaduta dopo 30 giorni, token falsi rifiutati',async()=>{
  const t0=new Date('2099-01-01T10:00:00Z');
  const link=await accesso.createLoginLink(db,{email:'tempo@example.invalid',requester:'x',now:t0});
  assert.equal(link.status,'created');
  assert.equal(await accesso.consumeLoginLink(db,link.token,new Date(t0.getTime()+15*60000),{ammessi:'@example.invalid'}),null);
  const fresco=await accesso.createLoginLink(db,{email:'tempo@example.invalid',requester:'x',now:t0});
  const aperta=await accesso.consumeLoginLink(db,fresco.token,new Date(t0.getTime()+14*60000),{ammessi:'@example.invalid'});
  assert.ok(aperta);
  assert.ok(await accesso.sessionManager(db,aperta.sessionToken,new Date(t0.getTime()+29*86400000)));
  assert.equal(await accesso.sessionManager(db,aperta.sessionToken,new Date(t0.getTime()+31*86400000)),null);
  for(const falso of ['', 'abc', 'g'.repeat(64), '0'.repeat(64), null, 42])
    assert.equal(await accesso.consumeLoginLink(db,falso),null);
  assert.equal(await chi('__Host-ospite_sessione='+'0'.repeat(64)),null);
});

test('nel database ci sono solo impronte: né il link né la sessione in chiaro',async()=>{
  const {cookie,token}=await accedi('impronte@example.invalid');
  const sessionToken=cookie.split('=')[1];
  const tutto=JSON.stringify([sqlite.prepare('SELECT * FROM login_links').all(),sqlite.prepare('SELECT * FROM sessions').all()]);
  assert.ok(!tutto.includes(token));
  assert.ok(!tutto.includes(sessionToken));
  assert.ok(!tutto.includes('203.0.113.7'),'l\'indirizzo IP non va salvato in chiaro');
  assert.ok(tutto.includes(await accesso.digest(sessionToken)));
});

test('due gestori: ognuno vede e modifica solo il proprio locale',async()=>{
  const A=await accedi('locale.a@example.invalid');
  const B=await accedi('locale.b@example.invalid');
  const a=await chi(A.cookie),b=await chi(B.cookie);
  assert.notEqual(a.userId,b.userId);
  cookieCorrente=A.cookie;
  assert.equal((await manager.PUT(api('/api/locale','PUT',{name:'Locale A',origin:'https://a.example',info:'Sera'},{account:a.userId}))).status,200);
  const venueA=(await (await manager.GET(api('/api/locale',undefined,undefined,{account:a.userId}))).json()).venue;
  cookieCorrente=B.cookie;
  assert.equal((await (await manager.GET(api('/api/locale',undefined,undefined,{account:b.userId}))).json()).venue,null,'B non vede il locale di A');
  assert.equal((await manager.PUT(api('/api/locale','PUT',{name:'Locale B',origin:'https://b.example',info:'Pranzo'},{account:b.userId}))).status,200);
  const venueB=(await (await manager.GET(api('/api/locale',undefined,undefined,{account:b.userId}))).json()).venue;
  assert.notEqual(venueA.id,venueB.id);
  // Un cliente scrive ad A dal sito di A.
  cookieCorrente=null;
  const id=crypto.randomUUID();
  const sent=await widget.POST(new Request(base+'/api/widget/'+venueA.id,{method:'POST',headers:{origin:'https://a.example','content-type':'application/json'},body:JSON.stringify({id,contact:'Cliente di prova',email:'cliente@example.invalid',eventDate:'2099-06-12',guests:8,notes:'Cena'})}),{params:Promise.resolve({key:venueA.id})});
  assert.equal(sent.status,201);
  const {reference}=await sent.json();
  // B non la vede, nemmeno cercandola per riferimento, e non può cambiarne lo stato.
  cookieCorrente=B.cookie;
  const vistaB=await (await manager.GET(api('/api/locale?reference='+reference,undefined,undefined,{account:b.userId}))).json();
  assert.deepEqual(vistaB.rows,[]);
  assert.equal(vistaB.stats.total,0);
  const cambio=await manager.PATCH(api('/api/locale','PATCH',{id:reference,status:'Confermata',previous:'Da valutare'},{account:b.userId}));
  assert.equal(cambio.status,409);
  // B che finge di essere A con l'intestazione: rifiutato.
  assert.equal((await manager.GET(api('/api/locale',undefined,undefined,{account:a.userId}))).status,403);
  // A la vede e la conferma; la cronologia resta nel suo locale.
  cookieCorrente=A.cookie;
  const vistaA=await (await manager.GET(api('/api/locale',undefined,undefined,{account:a.userId}))).json();
  assert.deepEqual(vistaA.rows.map(r=>[r.id,r.status]),[[reference,'Da valutare']]);
  assert.equal((await manager.PATCH(api('/api/locale','PATCH',{id:reference,status:'Confermata',previous:'Da valutare'},{account:a.userId}))).status,200);
  cookieCorrente=B.cookie;
  assert.deepEqual((await (await manager.GET(api('/api/locale',undefined,undefined,{account:b.userId}))).json()).history,[]);
  // Senza sessione: niente pannello, e la pagina rimanda all'accesso.
  cookieCorrente=null;
  assert.equal((await manager.GET(api('/api/locale',undefined,undefined,{account:''}))).status,401);
  await assert.rejects(sessione.requireUser('/gestione'),e=>e instanceof Redirect&&e.to==='/accesso?return_to=%2Fgestione');
});

test('"Esci" chiude la sessione anche nel database',async()=>{
  const {cookie}=await accedi('esce@example.invalid');
  const user=await chi(cookie);
  const r=await esci.POST(new Request(base+'/api/accesso/esci',{method:'POST',headers:{origin:base,cookie}}));
  assert.equal(r.status,303);
  assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
  assert.equal(await chi(cookie),null);
  cookieCorrente=cookie;
  assert.equal((await manager.GET(api('/api/locale',undefined,undefined,{account:user.userId}))).status,401);
});

test('"Esci da tutti i dispositivi" chiude ogni sessione del gestore, non quelle degli altri',async()=>{
  const telefono=(await accedi('ovunque@example.invalid')).cookie;
  const computer=(await accedi('ovunque@example.invalid')).cookie;
  const altro=(await accedi('resta@example.invalid')).cookie;
  assert.notEqual(telefono,computer);
  const user=await chi(telefono);
  assert.equal((await chi(computer)).userId,user.userId);
  // Da un altro sito non si chiude nulla.
  const fuori=new Request(base+'/api/accesso/esci',{method:'POST',headers:{origin:'https://altro.example',cookie:computer,'content-type':'application/x-www-form-urlencoded'},body:'tutti=1'});
  assert.equal((await esci.POST(fuori)).status,403);
  assert.notEqual(await chi(telefono),null);
  const r=await esci.POST(new Request(base+'/api/accesso/esci',{method:'POST',headers:{origin:base,cookie:computer,'content-type':'application/x-www-form-urlencoded'},body:'tutti=1'}));
  assert.equal(r.status,303);
  assert.equal(r.headers.get('location'),base+'/accesso?uscito=tutti');
  assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
  assert.equal(await chi(telefono),null);
  assert.equal(await chi(computer),null);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM sessions WHERE manager_id=?').get(user.userId).n,0);
  assert.notEqual(await chi(altro),null);
  cookieCorrente=telefono;
  assert.equal((await manager.GET(api('/api/locale',undefined,undefined,{account:user.userId}))).status,401);
  // Senza sessione valida non succede niente (nessun errore, nessuna sessione altrui toccata).
  assert.equal(await accesso.endAllSessions(db,'0'.repeat(64)),0);
  assert.equal(await accesso.endAllSessions(db,'non-un-token'),0);
  assert.notEqual(await chi(altro),null);
});

test('moduli da altri siti rifiutati; stessa risposta per email nuove e già registrate',async()=>{
  const fuori={origin:'https://altro.example'};
  assert.equal((await chiedi.POST(modulo('/api/accesso',{email:'x@example.invalid'},fuori))).status,403);
  assert.equal((await entra.POST(modulo('/api/accesso/entra',{token:'0'.repeat(64)},fuori))).status,403);
  assert.equal((await esci.POST(modulo('/api/accesso/esci',{},fuori))).status,403);
  const nuova=await chiedi.POST(modulo('/api/accesso',{email:'mai.vista@example.invalid'}));
  const nota=await chiedi.POST(modulo('/api/accesso',{email:'locale.a@example.invalid'}));
  assert.equal(nuova.headers.get('location'),nota.headers.get('location'));
  assert.equal((await chiedi.POST(modulo('/api/accesso',{email:'non-una-email'}))).headers.get('location'),base+'/accesso?errore=email');
});

test('troppi link per la stessa email: dal sesto in un\'ora si aspetta',async()=>{
  for(let i=0;i<5;i++)assert.equal((await chiedi.POST(modulo('/api/accesso',{email:'insistente@example.invalid'}))).headers.get('location'),base+'/accesso?inviato=1');
  assert.equal((await chiedi.POST(modulo('/api/accesso',{email:'insistente@example.invalid'}))).headers.get('location'),base+'/accesso?errore=troppi');
  const t=new Date(Date.now()+61*60000);
  assert.equal((await accesso.createLoginLink(db,{email:'insistente@example.invalid',requester:'203.0.113.7',now:t})).status,'created');
});

test('fuori da localhost il link non finisce mai nel registro, anche con la variabile accesa',async()=>{
  const prima=registro.length;
  const url='https://gestionale.example';
  const r=await chiedi.POST(modulo('/api/accesso',{email:'prod@example.invalid'},{origin:url,url}));
  assert.equal(r.headers.get('location'),url+'/accesso?errore=invio');
  assert.equal(registro.length,prima);
});

test('il ritorno dopo l\'accesso resta dentro il sito',()=>{
  for(const cattivo of ['//evil.example','https://evil.example','/\\evil.example','/api/locale','/accesso/conferma','gestione',undefined])
    assert.equal(accesso.safeReturnPath(cattivo),'/gestione');
  assert.equal(accesso.safeReturnPath('/gestione/ginepro?x=1'),'/gestione/ginepro?x=1');
  assert.equal(accesso.signInPath('//evil.example'),'/accesso?return_to=%2Fgestione');
});

// Accesso su invito (OSPITE_GESTORI_AMMESSI): senza, chiunque aprirebbe un locale e userebbe chat AI ed email a spese di Ospite.
test('gestori ammessi: email esatte, interi domini, gestore della demo; lista vuota = nessuno',()=>{
  const lista=' Federico@Melis.example ; pilota@trattoria.example,@melislab.example ';
  assert.equal(accesso.gestoreAmmesso('federico@melis.example',lista),true);
  assert.equal(accesso.gestoreAmmesso(' PILOTA@trattoria.example ',lista),true);
  assert.equal(accesso.gestoreAmmesso('chiunque@melislab.example',lista),true);
  assert.equal(accesso.gestoreAmmesso('altro@trattoria.example',lista),false);
  assert.equal(accesso.gestoreAmmesso('x@sotto.melislab.example',lista),false,'il dominio vale solo esatto');
  assert.equal(accesso.gestoreAmmesso('x@melislab.example.evil',lista),false);
  assert.equal(accesso.gestoreAmmesso('federico@melis.example.evil',lista),false);
  assert.equal(accesso.gestoreAmmesso('demo@ginepro.example',undefined,'Demo@Ginepro.example'),true);
  for(const vuota of [undefined,'',' , ;'])assert.equal(accesso.gestoreAmmesso('federico@melis.example',vuota),false);
  for(const strana of [null,'','non-email','@melislab.example'])assert.equal(accesso.gestoreAmmesso(strana,lista),false);
});

test('email non ammessa: stessa risposta di un invio riuscito, ma nessun link spedito, nessun gestore e nessuna sessione',async()=>{
  const fuori='intruso@altrove.invalid';
  const prima=registro.length;
  const r=await chiedi.POST(new Request(base+'/api/accesso',{method:'POST',headers:{origin:base,'content-type':'application/x-www-form-urlencoded','cf-connecting-ip':'198.51.100.40'},body:new URLSearchParams({email:fuori}).toString()}));
  assert.equal(r.status,303);
  assert.equal(new URL(r.headers.get('location')).search,'?inviato=1');
  const nuove=registro.slice(prima).join(' | ');
  assert.ok(!nuove.includes('/accesso/conferma#')&&!nuove.includes(fuori),nuove);
  // Anche con il token in mano (qui preso dalla funzione, fuori dal sito non esce mai) il link non apre nulla.
  const link=await accesso.createLoginLink(db,{email:fuori,requester:'198.51.100.41',ammessi:env.OSPITE_GESTORI_AMMESSI});
  assert.equal(link.status,'created');
  assert.equal(link.inviare,false);
  const e=await entra.POST(new Request(base+'/api/accesso/entra',{method:'POST',headers:{origin:base,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:link.token}).toString()}));
  assert.equal(e.headers.get('location'),base+'/accesso?errore=scaduto');
  assert.equal(e.headers.get('set-cookie'),null);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM managers WHERE email=?').get(fuori).n,0);
});

test('chi viene tolto dalla lista perde subito l\'accesso, anche con la sessione aperta',async()=>{
  const {cookie}=await accedi('revocato@example.invalid');
  const user=await chi(cookie);
  assert.ok(user);
  const lista=env.OSPITE_GESTORI_AMMESSI;
  try{
    env.OSPITE_GESTORI_AMMESSI='altro@example.invalid';
    assert.equal(await chi(cookie),null);
    cookieCorrente=cookie;
    const r=await manager.GET(api('/api/locale','GET',undefined,{account:user.userId}));
    assert.equal(r.status,401);
  }finally{env.OSPITE_GESTORI_AMMESSI=lista;}
  assert.equal((await chi(cookie)).userId,user.userId);
});
