// Invio email: link di accesso e avviso di nuova richiesta al gestore (test simulato).
// Nessuna chiamata vera: fetch è finto e registra cosa sarebbe partito verso il fornitore.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync,cpSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join,resolve}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-email-'));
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

// Fornitore finto: registra le chiamate e risponde come gli si dice.
const inviate=[];
let risposta=()=>new Response('{"id":"x"}',{status:200});
const fetch=async(url,init)=>{inviate.push({url,init,body:JSON.parse(init.body)});return risposta();};
const registro=[];
const fakeConsole={info:m=>registro.push(m),warn:m=>registro.push(m),log:()=>{},error:()=>{}};
const CHIAVE='chiave-finta-'+'0123456789';
const env={DB:db,OSPITE_EMAIL_FORNITORE:'resend',OSPITE_EMAIL_MITTENTE:'Ospite <avvisi@ospite.example>',OSPITE_EMAIL_CHIAVE:CHIAVE,OSPITE_GESTORI_AMMESSI:'@example.invalid'};
const workers={env};
let actor;
function importTS(file,resolveDep){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolveDep,Response,Request,FormData,URLSearchParams,crypto,URL,TextDecoder,TextEncoder,Date,Intl,Uint8Array,AbortSignal,fetch,console:fakeConsole});
  return exports;
}
const email=importTS('lib/email.ts',require);
const accesso=importTS('lib/accesso.ts',require);
const notifiche=importTS('lib/notifiche.ts',n=>n==='./email'?email:require(n));
const model=importTS('lib/restaurant.ts',require);
const inbox=importTS('lib/guest-inbox.ts',n=>n==='cloudflare:workers'?workers:require(n));
const ginepro=importTS('lib/ginepro.ts',n=>n==='cloudflare:workers'?workers:require(n));
// Salvataggio comune a modulo e chat (lib/richieste.ts) e chat AI (lib/chat.ts, spenta senza chiave).
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const esportazione=importTS('lib/esportazione.ts',require);
const deps=n=>n.endsWith('lib/esportazione')?esportazione:n.endsWith('lib/richieste')?richieste:n.endsWith('lib/chat')?chat:n==='cloudflare:workers'?workers:n.endsWith('lib/email')?email:n.endsWith('lib/notifiche')?notifiche:n.endsWith('lib/accesso')?accesso:
  n.endsWith('guest-inbox')?inbox:n.endsWith('lib/ginepro')?ginepro:n.endsWith('/sessione')?{getUser:async()=>actor}:n.endsWith('lib/restaurant')?model:require(n);
const chiedi=importTS('app/api/accesso/route.ts',deps);
const manager=importTS('app/api/locale/route.ts',deps);
const widget=importTS('app/api/widget/[key]/route.ts',deps);

const base='https://gestionale.example';
function req(route,method='GET',data,origin=base){
  const headers={'content-type':'application/json','x-ospite-account':actor?.userId??''};
  if(origin)headers.origin=origin;
  return new Request(base+route,{method,headers,body:data?JSON.stringify(data):undefined});
}
// Gestore con account (come dopo il primo accesso) e il suo locale.
async function gestoreConLocale(id,indirizzo,nome,origin){
  sqlite.prepare('INSERT INTO managers(id,email,created) VALUES(?,?,?)').run(id,indirizzo,'2026-12-01T00:00:00Z');
  actor={userId:id};
  assert.equal((await manager.PUT(req('/api/locale','PUT',{name:nome,origin,info:'Aperti la sera'}))).status,200);
  const v=(await (await manager.GET(req('/api/locale'))).json()).venue;
  actor=null;
  return v;
}
const lead=over=>({id:crypto.randomUUID(),contact:'Mario Cliente',email:'mario.cliente@example.invalid',eventDate:'2099-06-12',guests:12,notes:'Allergia alle noci',...over});
const svuota=()=>{inviate.length=0;registro.length=0;risposta=()=>new Response('{"id":"x"}',{status:200});};

test('Resend e Brevo ricevono la richiesta nel loro formato; senza configurazione non parte nulla',async()=>{
  svuota();
  const msg={a:'gestore@example.invalid',oggetto:'Riga uno\r\nBcc: altro@example.invalid',testo:'t',html:'<p>h</p>'};
  assert.deepEqual({...await email.inviaEmail(env,msg,fetch)},{inviato:true});
  assert.equal(inviate[0].url,'https://api.resend.com/emails');
  assert.equal(inviate[0].init.headers.authorization,'Bearer '+CHIAVE);
  assert.deepEqual(inviate[0].body,{from:'Ospite <avvisi@ospite.example>',to:['gestore@example.invalid'],subject:'Riga uno Bcc: altro@example.invalid',text:'t',html:'<p>h</p>'});
  assert.ok(inviate[0].init.signal,'ogni invio ha un tempo massimo');
  await email.inviaEmail({...env,OSPITE_EMAIL_FORNITORE:'Brevo',OSPITE_EMAIL_MITTENTE:'avvisi@ospite.example'},msg,fetch);
  assert.equal(inviate[1].url,'https://api.brevo.com/v3/smtp/email');
  assert.equal(inviate[1].init.headers['api-key'],CHIAVE);
  assert.deepEqual(inviate[1].body,{sender:{email:'avvisi@ospite.example'},to:[{email:'gestore@example.invalid'}],subject:'Riga uno Bcc: altro@example.invalid',textContent:'t',htmlContent:'<p>h</p>'});
  for(const sbagliato of [{OSPITE_EMAIL_FORNITORE:''},{OSPITE_EMAIL_FORNITORE:'sendmail'},{OSPITE_EMAIL_CHIAVE:' '},{OSPITE_EMAIL_MITTENTE:'Ospite'},{OSPITE_EMAIL_MITTENTE:'Osp\nite <a@b.example>'}]){
    assert.equal(email.emailConfigurata({...env,...sbagliato}),false,JSON.stringify(sbagliato));
    assert.equal((await email.inviaEmail({...env,...sbagliato},msg,fetch)).motivo,'non-configurato');
  }
  assert.equal((await email.inviaEmail(env,{...msg,a:'non un indirizzo'},fetch)).motivo,'indirizzo');
  assert.equal(inviate.length,2);
});

test('rifiuto o rete giù: esito chiaro e nel registro né indirizzi né chiave',async()=>{
  svuota();
  const msg={a:'gestore@example.invalid',oggetto:'o',testo:'t',html:'h'};
  risposta=()=>new Response('{"message":"invalid key"}',{status:401});
  assert.deepEqual({...await email.inviaEmail(env,msg,fetch)},{inviato:false,motivo:'rifiutato',stato:401});
  risposta=()=>{throw new TypeError('rete giù');};
  assert.deepEqual({...await email.inviaEmail(env,msg,fetch)},{inviato:false,motivo:'rete'});
  assert.equal(registro.length,2);
  assert.ok(!registro.join(' ').includes('@')&&!registro.join(' ').includes(CHIAVE),registro.join(' | '));
});

test('il link di accesso parte per email anche fuori da localhost e non finisce nel registro',async()=>{
  svuota();
  const modulo=new Request(base+'/api/accesso',{method:'POST',headers:{origin:base,'content-type':'application/x-www-form-urlencoded','cf-connecting-ip':'203.0.113.20'},
    body:new URLSearchParams({email:' Nuovo.Gestore@Example.invalid ',return_to:'/gestione'}).toString()});
  const r=await chiedi.POST(modulo);
  assert.equal(r.status,303);
  assert.match(r.headers.get('location'),/inviato=1/);
  assert.equal(inviate.length,1);
  assert.deepEqual(inviate[0].body.to,['nuovo.gestore@example.invalid']);
  const link=/https:\/\/gestionale\.example\/accesso\/conferma#[0-9a-f]{64}/.exec(inviate[0].body.text)?.[0];
  assert.ok(link,'il testo contiene il link di conferma');
  assert.ok(inviate[0].body.html.includes(link),'anche la versione HTML');
  assert.match(inviate[0].body.text,/15 minuti/);
  assert.equal(registro.length,0);
  // Il link ricevuto funziona davvero: si consuma una volta e apre la sessione.
  const token=link.split('#')[1];
  const ammissione={ammessi:env.OSPITE_GESTORI_AMMESSI};
  assert.ok(await accesso.consumeLoginLink(db,token,new Date(),ammissione));
  assert.equal(await accesso.consumeLoginLink(db,token,new Date(),ammissione),null);
  // Se il fornitore rifiuta, il gestore vede «invio non riuscito» invece di aspettare un'email che non arriva.
  risposta=()=>new Response('no',{status:500});
  const r2=await chiedi.POST(new Request(modulo.url,{method:'POST',headers:modulo.headers,body:new URLSearchParams({email:'altro.gestore@example.invalid'}).toString()}));
  assert.match(r2.headers.get('location'),/errore=invio/);
});

test('nuova richiesta: un solo avviso al gestore del locale, senza i dati del cliente, anche se il modulo viene reinviato',async()=>{
  svuota();
  const v=await gestoreConLocale('E1','titolare@trattoria.example','Trattoria Prova','https://trattoria.example');
  const ctx={params:Promise.resolve({key:v.id})},path='/api/widget/'+v.id;
  const data=lead();
  const first=await widget.POST(req(path,'POST',data,v.origin),ctx);
  assert.equal(first.status,201);
  const {reference}=await first.json();
  assert.equal((await widget.POST(req(path,'POST',data,v.origin),ctx)).status,200);
  assert.equal(inviate.length,1,'il reinvio non manda un secondo avviso');
  const m=inviate[0].body;
  assert.deepEqual(m.to,['titolare@trattoria.example']);
  assert.equal(m.subject,'Nuova richiesta: venerdì 12 giugno 2099, 12 persone · Trattoria Prova');
  assert.ok(m.text.includes(reference)&&m.html.includes(reference));
  assert.ok(m.text.includes('https://gestionale.example/gestione'));
  for(const privato of ['Mario','mario.cliente','noci'])assert.ok(!m.text.includes(privato)&&!m.html.includes(privato),'nell\'avviso non c\'è '+privato);
  assert.equal(registro.length,0);
});

test('le prove sono segnate come prova, la demo senza gestore non manda nulla, un fornitore giù non blocca il cliente',async()=>{
  svuota();
  const v=await gestoreConLocale('E2','titolare@osteria.example','Osteria <Prova> & Figli','https://osteria.example');
  const ctx={params:Promise.resolve({key:v.id})},path='/api/widget/'+v.id;
  assert.equal((await widget.POST(req(path+'?test=1','POST',lead({guests:1}),v.origin),ctx)).status,201);
  assert.equal(inviate.length,1);
  assert.match(inviate[0].body.subject,/^Prova · Nuova richiesta: venerdì 12 giugno 2099, 1 persona · Osteria <Prova> & Figli$/);
  assert.ok(inviate[0].body.html.includes('Osteria &lt;Prova&gt; &amp; Figli')&&!inviate[0].body.html.includes('<Prova>'),'nome del locale protetto nell\'HTML');
  // Locale senza gestore con account (come la demo Ginepro, owner "demo:ginepro").
  sqlite.prepare("INSERT INTO venues(id,owner,name,origin,info) VALUES(?,?,?,?,?)").run('00000000-0000-4000-8000-0000000000aa','demo:prova','Demo','https://demo.example','');
  const demo={params:Promise.resolve({key:'00000000-0000-4000-8000-0000000000aa'})};
  assert.equal((await widget.POST(req('/api/widget/00000000-0000-4000-8000-0000000000aa','POST',lead(),'https://demo.example'),demo)).status,201);
  assert.equal(inviate.length,1);
  // Fornitore che non risponde: la richiesta resta salvata e il cliente ha il suo riferimento.
  risposta=()=>{throw new TypeError('rete giù');};
  const r=await widget.POST(req(path,'POST',lead(),v.origin),ctx);
  assert.equal(r.status,201);
  assert.match((await r.json()).reference,/^[0-9a-f-]{36}$/);
  assert.ok(!registro.join(' ').includes('@'));
  // Senza email configurata il pulsante funziona come prima e non chiama nessuno.
  const prima=inviate.length;
  delete env.OSPITE_EMAIL_CHIAVE;
  try{assert.equal((await widget.POST(req(path,'POST',lead(),v.origin),ctx)).status,201);}
  finally{env.OSPITE_EMAIL_CHIAVE=CHIAVE;}
  assert.equal(inviate.length,prima);
});

test('sul Worker l\'avviso parte dopo la risposta al cliente (waitUntil)',async()=>{
  svuota();
  const v=await gestoreConLocale('E3','titolare@pizzeria.example','Pizzeria Prova','https://pizzeria.example');
  const inAttesa=[];
  const conWaitUntil={env,waitUntil:p=>inAttesa.push(p)};
  const widgetWorker=importTS('app/api/widget/[key]/route.ts',n=>n==='cloudflare:workers'?conWaitUntil:deps(n));
  const r=await widgetWorker.POST(req('/api/widget/'+v.id,'POST',lead(),v.origin),{params:Promise.resolve({key:v.id})});
  assert.equal(r.status,201);
  assert.equal(inAttesa.length,1);
  await Promise.all(inAttesa);
  assert.deepEqual(inviate[0].body.to,['titolare@pizzeria.example']);
});

test('il controllo prima del deploy riconosce email configurata, fornitore sbagliato e chiave in chiaro',async()=>{
  const {controlla}=await import(require('node:url').pathToFileURL(resolve('strumenti/controllo-messa-online.mjs')).href);
  const prova=(sostituzioni)=>{
    const dir=join(temp,'c'+Math.random().toString(16).slice(2));
    for(const f of ['wrangler.jsonc','cloudflare-env.d.ts','.env.example','.gitignore','worker/index.ts'])cpSync(f,join(dir,f));
    cpSync('drizzle',join(dir,'drizzle'),{recursive:true});
    let w=readFileSync(join(dir,'wrangler.jsonc'),'utf8').replace('00000000-0000-4000-8000-000000000000','3f2a9c1e-7b4d-4e8a-9c0f-12ab34cd56ef');
    for(const [da,a] of sostituzioni){assert.ok(w.includes(da));w=w.replace(da,a);}
    require('node:fs').writeFileSync(join(dir,'wrangler.jsonc'),w);
    const esiti=controlla(dir,'2026-12-04');
    return {errori:esiti.filter(([s])=>s==='ERRORE').map(([,m])=>m),esiti};
  };
  const ok=prova([['"OSPITE_EMAIL_FORNITORE": ""','"OSPITE_EMAIL_FORNITORE": "resend"'],['"OSPITE_EMAIL_MITTENTE": ""','"OSPITE_EMAIL_MITTENTE": "Ospite <avvisi@esempio.it>"']]);
  assert.deepEqual(ok.errori,[]);
  assert.ok(ok.esiti.some(([s,m])=>s==='OK'&&/invio email con resend/.test(m)&&/secret put OSPITE_EMAIL_CHIAVE/.test(m)));
  assert.ok(!ok.esiti.some(([,m])=>/invio email non configurato/.test(m)));
  assert.match(prova([['"OSPITE_EMAIL_FORNITORE": ""','"OSPITE_EMAIL_FORNITORE": "gmail"']]).errori.join(),/deve essere resend oppure brevo/);
  assert.match(prova([['"OSPITE_EMAIL_FORNITORE": ""','"OSPITE_EMAIL_FORNITORE": "brevo"'],['"OSPITE_EMAIL_MITTENTE": ""','"OSPITE_EMAIL_MITTENTE": "Ospite"']]).errori.join(),/MITTENTE non valido/);
  assert.match(prova([['"OSPITE_EMAIL_MITTENTE": ""','"OSPITE_EMAIL_MITTENTE": "", "OSPITE_EMAIL_CHIAVE": "x"']]).errori.join(),/segreti scritti in vars .*OSPITE_EMAIL_CHIAVE/);
  const esempio=readFileSync('.env.example','utf8');
  for(const n of ['OSPITE_EMAIL_FORNITORE','OSPITE_EMAIL_MITTENTE','OSPITE_EMAIL_CHIAVE'])assert.match(esempio,new RegExp('^'+n+'=$','m'));
});
