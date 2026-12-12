// Lingua del locale (impostazioni, migrazione 0010): assistente AI e messaggi del server in inglese per i locali di Cambridge.
// Test simulato: AI e fornitore email finti, come in tests/chat.test.cjs (stesso banco di prova).
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-lingua-'));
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

// AI finta: ogni chiamata prende la prossima risposta dalla coda. Email finta: registra e risponde 200.
const chiamateAI=[],email=[];
let coda=[];
const fetch=async(url,init)=>{
  if(url==='https://api.anthropic.com/v1/messages'){
    chiamateAI.push({init,body:JSON.parse(init.body)});
    const prossima=coda.shift();
    if(!prossima)throw new Error('nessuna risposta finta in coda');
    return typeof prossima==='function'?prossima():Response.json(prossima);
  }
  email.push(JSON.parse(init.body));
  return new Response('{"id":"x"}',{status:200});
};
const registro=[];
const fakeConsole={info:m=>registro.push(m),warn:m=>registro.push(m),log:m=>registro.push(m),error:m=>registro.push(m)};
const CHIAVE_AI='chiave-ai-finta-'+'abcdef0123456789';
const env={DB:db,OSPITE_AI_CHIAVE:CHIAVE_AI,OSPITE_EMAIL_FORNITORE:'resend',OSPITE_EMAIL_MITTENTE:'Ospite <avvisi@ospite.example>',OSPITE_EMAIL_CHIAVE:'chiave-email-'+'finta'};
const workers={env};
let actor;
function importTS(file,resolveDep){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolveDep,Response,Request,FormData,URLSearchParams,crypto,URL,TextDecoder,TextEncoder,Date,Intl,Uint8Array,AbortSignal,fetch,console:fakeConsole});
  return exports;
}
const emailLib=importTS('lib/email.ts',require);
const accesso=importTS('lib/accesso.ts',require);
const notifiche=importTS('lib/notifiche.ts',n=>n==='./email'?emailLib:require(n));
const model=importTS('lib/restaurant.ts',require);
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const inbox=importTS('lib/guest-inbox.ts',n=>n==='cloudflare:workers'?workers:require(n));
const ginepro=importTS('lib/ginepro.ts',n=>n==='cloudflare:workers'?workers:require(n));
const esportazione=importTS('lib/esportazione.ts',require);
const deps=n=>n.endsWith('lib/esportazione')?esportazione:n==='cloudflare:workers'?workers:n.endsWith('lib/richieste')?richieste:n.endsWith('lib/chat')?chat:n.endsWith('lib/email')?emailLib:n.endsWith('lib/notifiche')?notifiche:
  n.endsWith('lib/accesso')?accesso:n.endsWith('guest-inbox')?inbox:n.endsWith('lib/ginepro')?ginepro:n.endsWith('/sessione')?{getUser:async()=>actor}:n.endsWith('lib/restaurant')?model:require(n);
const manager=importTS('app/api/locale/route.ts',deps);
const widget=importTS('app/api/widget/[key]/route.ts',deps);
const chatRoute=importTS('app/api/chat/[key]/route.ts',deps);

const base='https://gestionale.example';
function req(route,method='GET',data,origin=base,extra={}){
  const headers={'content-type':'application/json','x-ospite-account':actor?.userId??'','cf-connecting-ip':'198.51.100.7',...extra};
  if(origin)headers.origin=origin;
  return new Request(base+route,{method,headers,body:data?JSON.stringify(data):undefined});
}
const ctx=v=>({params:Promise.resolve({key:v.id})});
const salvaLocale=async(id,dati)=>{actor={userId:id};try{return await manager.PUT(req('/api/locale','PUT',dati));}finally{actor=null;}};
const leggiLocale=async id=>{actor={userId:id};try{return (await (await manager.GET(req('/api/locale'))).json()).venue;}finally{actor=null;}};
async function gestoreConLocale(id,indirizzo,nome,origin,lingua){
  sqlite.prepare('INSERT INTO managers(id,email,created) VALUES(?,?,?)').run(id,indirizzo,'2026-12-01T00:00:00Z');
  const dati={name:nome,origin,info:'Open in the evening from 7pm.'};
  if(lingua!==undefined)dati.lingua=lingua;
  assert.equal((await salvaLocale(id,dati)).status,200);
  return leggiLocale(id);
}
const testo=t=>({content:[{type:'text',text:t}],stop_reason:'end_turn'});
const strumento=input=>({content:[{type:'tool_use',id:'tu_'+crypto.randomUUID(),name:'invia_richiesta',input}],stop_reason:'tool_use'});
const dati=over=>({data:'2099-06-12',ospiti:6,nome:'Sam Guest',email:'sam.guest@example.invalid',note:'8pm, birthday',...over});
const turno=(...testi)=>({conversazione:crypto.randomUUID(),messaggi:testi.map((t,i)=>({ruolo:i%2?'assistente':'cliente',testo:t}))});
const svuota=()=>{chiamateAI.length=0;email.length=0;registro.length=0;coda=[];sqlite.exec('DELETE FROM chat_contatori');};
const errore=async r=>(await r.json()).error;

test('lingua del locale: italiano se non indicata, inglese se scelta, valori sconosciuti rifiutati, si può tornare all\'italiano',async()=>{
  const it=await gestoreConLocale('L1','titolare@uno.example','Uno','https://uno.example');
  assert.equal(it.lingua,'it');
  const en=await gestoreConLocale('L2','owner@two.example','Two','https://two.example','en');
  assert.equal(en.lingua,'en');
  assert.equal((await salvaLocale('L2',{name:'Two',origin:'https://two.example',info:'',lingua:'fr'})).status,400);
  assert.equal((await leggiLocale('L2')).lingua,'en','un salvataggio rifiutato non cambia la lingua');
  // Il pulsante riceve la lingua con le informazioni del locale.
  const g=await (await widget.GET(req('/api/widget/'+en.id,'GET',undefined,en.origin),ctx(en))).json();
  assert.equal(g.lingua,'en');
  assert.equal((await (await widget.GET(req('/api/widget/'+it.id,'GET',undefined,it.origin),ctx(it))).json()).lingua,'it');
  assert.equal((await salvaLocale('L2',{name:'Two',origin:'https://two.example',info:'',lingua:'it'})).status,200);
  assert.equal((await leggiLocale('L2')).lingua,'it');
  // Il locale già salvato prima della migrazione 0010 resta italiano (valore predefinito della colonna).
  const colonna=sqlite.prepare("SELECT dflt_value,\"notnull\" FROM pragma_table_info('venues') WHERE name='lingua'").get();
  assert.deepEqual({...colonna},{dflt_value:"'it'",notnull:1});
});

test('messaggi d\'errore del modulo nella lingua del locale',async()=>{
  const en=await gestoreConLocale('L3','owner@three.example','Three','https://three.example','en');
  const it=await gestoreConLocale('L4','titolare@quattro.example','Quattro','https://quattro.example','it');
  const sbagliati={id:crypto.randomUUID(),contact:'',email:'no',eventDate:'2020-01-01',guests:0};
  assert.equal(await errore(await widget.POST(req('/api/widget/'+en.id,'POST',sbagliati,en.origin),ctx(en))),'Check the date, number of guests and contact details.');
  assert.equal(await errore(await widget.POST(req('/api/widget/'+it.id,'POST',sbagliati,it.origin),ctx(it))),'Controlla data, ospiti e recapito.');
  assert.equal(await errore(await widget.POST(req('/api/widget/'+en.id,'POST',sbagliati,'https://altro.example'),ctx(en))),'This website is not set up for the assistant.');
  assert.equal(await errore(await widget.POST(req('/api/widget/'+it.id,'POST',sbagliati,'https://altro.example'),ctx(it))),'Dominio non configurato.');
  // Tetto orario per indirizzo: 20 invii, il 21° riceve il messaggio in inglese.
  const ip={'cf-connecting-ip':'203.0.113.21'};
  for(let i=0;i<20;i++){
    const r=await widget.POST(req('/api/widget/'+en.id,'POST',{id:crypto.randomUUID(),contact:'Sam',email:'sam@example.invalid',eventDate:'2099-01-0'+(1+i%9),guests:2+i,notes:''},en.origin,ip),ctx(en));
    assert.equal(r.status,201);
  }
  const oltre=await widget.POST(req('/api/widget/'+en.id,'POST',{id:crypto.randomUUID(),contact:'Sam',email:'sam@example.invalid',eventDate:'2099-02-01',guests:2,notes:''},en.origin,ip),ctx(en));
  assert.equal(oltre.status,429);
  assert.equal(await errore(oltre),'Too many requests from this connection. Try again in an hour or contact the restaurant.');
});

test('assistente AI in inglese: istruzioni, strumento, riferimento aggiunto dal server ed esito in inglese',async()=>{
  svuota();
  const en=await gestoreConLocale('L5','owner@five.example','The Five Bells','https://five.example','en');
  coda=[strumento(dati()),testo('Done! The restaurant will email you.')];
  const r=await chatRoute.POST(req('/api/chat/'+en.id,'POST',turno('Yes, please send it'),en.origin),ctx(en));
  assert.equal(r.status,200);
  const {risposta,riferimento}=await r.json();
  assert.ok(risposta.endsWith('\n\nReference: '+riferimento),risposta);
  const prima=chiamateAI[0].body;
  assert.match(prima.system,/^You are the assistant of the restaurant "The Five Bells"/);
  assert.match(prima.system,/Today is [A-Z][a-z]+day \d{4}-\d{2}-\d{2} \(UK time\)/);
  assert.match(prima.system,/<informazioni>\nOpen in the evening from 7pm\.\n<\/informazioni>/);
  assert.ok(!/Sei l'assistente|Rispondi/.test(prima.system),'nessuna istruzione in italiano');
  assert.equal(prima.tools[0].name,'invia_richiesta','il nome dello strumento resta lo stesso');
  assert.match(prima.tools[0].description,/^Send the guest's request to the restaurant/);
  assert.equal(prima.tools[0].input_schema.properties.data.description,'Day in the format YYYY-MM-DD');
  const esito=JSON.parse(chiamateAI.at(-1).body.messages.at(-1).content[0].content);
  assert.deepEqual(esito,{ok:true,riferimento,duplicato:false,stato:"waiting for the restaurant's reply"});
  // L'avviso al gestore parte come per i locali italiani.
  assert.equal(email.length,1);
});

test('assistente AI in inglese: AI giù, messaggio non valido e chat spenta con messaggi in inglese',async()=>{
  svuota();
  const en=await gestoreConLocale('L6','owner@six.example','Six','https://six.example','en');
  coda=[()=>new Response('{}',{status:529})];
  const giu=await chatRoute.POST(req('/api/chat/'+en.id,'POST',turno('Hello'),en.origin),ctx(en));
  assert.equal(giu.status,502);
  assert.equal((await giu.json()).risposta,'The assistant is not replying right now. You can leave your request with the “Groups and events” form.');
  assert.equal(await errore(await chatRoute.POST(req('/api/chat/'+en.id,'POST',{conversazione:'x',messaggi:[]},en.origin),ctx(en))),'This message could not be read. Please try again.');
  assert.equal(await errore(await chatRoute.POST(req('/api/chat/'+en.id,'POST',turno('Hi'),'https://altro.example'),ctx(en))),'This website is not set up for the assistant.');
  delete env.OSPITE_AI_CHIAVE;
  try{assert.equal(await errore(await chatRoute.POST(req('/api/chat/'+en.id,'POST',turno('Hi'),en.origin),ctx(en))),'Chat not available.');}
  finally{env.OSPITE_AI_CHIAVE=CHIAVE_AI;}
});

test('giorno di oggi nel fuso del locale: a mezzanotte e mezza di Roma, a Londra è ancora ieri',()=>{
  const ora=new Date('2026-12-07T23:30:00Z');
  assert.deepEqual({...chat.oggi(ora,'it')},{giorno:'martedì',data:'2026-12-08'});
  assert.deepEqual({...chat.oggi(ora,'en')},{giorno:'Monday',data:'2026-12-07'});
  assert.match(chat.istruzioni({name:'X',info:'',lingua:'en'},ora),/Today is Monday 2026-12-07 \(UK time\)/);
  assert.match(chat.istruzioni({name:'X',info:''},ora),/Oggi è martedì 2026-12-08 \(ora italiana\)/);
  assert.match(chat.istruzioni({name:'X',info:'',lingua:'xx'},ora),/^Sei l'assistente/,'lingua sconosciuta = italiano');
});

test('gestionale e pulsante: scelta della lingua nelle impostazioni, codice con data-lingua, errori del server mostrati anche in inglese',()=>{
  const pannello=readFileSync('app/gestione/dashboard.tsx','utf8');
  assert.match(pannello,/<select name="lingua"[^>]*><option value="it">Italiano<\/option><option value="en">/);
  assert.match(pannello,/v\.lingua==="en"\?' data-lingua="en"':""/);
  const pulsante=readFileSync('public/ospite.js','utf8');
  assert.ok(!/en\|\|!data\.error|en\?T\.noReply/.test(pulsante),'in inglese il pulsante non nasconde più i messaggi del server');
  assert.match(pulsante,/throw new Error\(data\.error\|\|T\.serverError\)/);
});

// Testi fissi nelle due lingue: una chiave mancante in inglese mostrerebbe «undefined» al cliente,
// una parola italiana rimasta nei testi inglesi si vedrebbe sul sito di un locale di Cambridge.
const PAROLE_ITALIANE=/\b(il|lo|la|gli|le|del|della|dei|che|non|per|con|una|locale|richiesta|prova|pannello|riprova|invia|chiudi|nome|ospiti)\b|[«»àèéìòù]/i;
function controllaTesti(it,en,dove){
  assert.deepEqual(Object.keys(en).sort(),Object.keys(it).sort(),dove+': stesse chiavi in italiano e in inglese');
  for(const [k,v] of Object.entries(en)){
    if(typeof v!=='string')continue;
    assert.ok(v.trim().length>0,dove+'.'+k+': testo inglese vuoto');
    assert.ok(!PAROLE_ITALIANE.test(v),dove+'.'+k+': parola italiana nel testo inglese: «'+v+'»');
    assert.notEqual(v,it[k],dove+'.'+k+': testo inglese uguale all\'italiano');
  }
}

test('testi del pulsante e del server: stesse chiavi nelle due lingue, niente vuoti, niente italiano nei testi inglesi',()=>{
  // Pulsante: l'oggetto T di public/ospite.js valutato con en=true ed en=false, senza browser.
  const pulsante=readFileSync('public/ospite.js','utf8');
  const inizio=pulsante.indexOf('const T = en ?'),fine=pulsante.indexOf('function mount()');
  assert.ok(inizio>0&&fine>inizio,'tabella dei testi trovata in public/ospite.js');
  const tabella=pulsante.slice(inizio+'const T = '.length,fine).trim().replace(/;$/,'');
  const T=en=>vm.runInNewContext('('+tabella+')',{en});
  const itP=T(false),enP=T(true);
  assert.equal(itP.lang,'it');assert.equal(enP.lang,'en');
  const {lang:_a,...itPulsante}=itP,{lang:_b,...enPulsante}=enP;
  controllaTesti(itPulsante,enPulsante,'pulsante');
  // Server: messaggi per i clienti (lib/restaurant.ts) e descrizioni dello strumento dell'AI (lib/chat.ts).
  const itS=model.testiPer('it'),enS=model.testiPer('en');
  const {riferimento:_c,...itServer}=itS,{riferimento:_d,...enServer}=enS;
  controllaTesti(itServer,enServer,'server');
  assert.equal(enS.riferimento,'Reference');
  const desc=l=>{const s=chat.strumenti(l)[0];return {strumento:s.description,data:s.input_schema.properties.data.description,note:s.input_schema.properties.note.description};};
  controllaTesti(desc('it'),desc('en'),'strumento AI');
  assert.deepEqual(chat.strumenti('en')[0].input_schema.required,chat.strumenti('it')[0].input_schema.required,'stessi campi obbligatori');
});
