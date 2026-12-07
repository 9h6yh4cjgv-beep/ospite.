// Messa online indipendente: controllo prima del deploy e pulizia notturna di sessioni e link.
// Nessuna chiamata a Cloudflare: si leggono file locali e un database SQLite costruito dalle migrazioni.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ospite-online-'));
after(()=>fs.rmSync(temp,{recursive:true,force:true}));
const strumento=path.resolve('strumenti/controllo-messa-online.mjs');
const carica=()=>import(require('node:url').pathToFileURL(strumento).href);
const ID_FINTO='3f2a9c1e-7b4d-4e8a-9c0f-12ab34cd56ef';

// Copia dei soli file che il controllo legge, da modificare in ogni prova.
let n=0;
function copia(modifica=()=>{}){
 const dir=path.join(temp,'c'+(n++));
 for(const f of ['wrangler.jsonc','cloudflare-env.d.ts','.env.example','.gitignore','worker/index.ts'])fs.cpSync(f,path.join(dir,f));
 fs.cpSync('drizzle',path.join(dir,'drizzle'),{recursive:true});
 modifica(dir);
 return dir;
}
const sostituisci=(dir,file,da,a)=>{const p=path.join(dir,file);const t=fs.readFileSync(p,'utf8');assert.ok(t.includes(da),file+' non contiene '+da);fs.writeFileSync(p,t.replace(da,a));};
const conIdVero=dir=>sostituisci(dir,'wrangler.jsonc','00000000-0000-4000-8000-000000000000',ID_FINTO);
const errori=esiti=>esiti.filter(([s])=>s==='ERRORE').map(([,m])=>m);

test('così com\'è nel repository l\'unico errore è il database_id segnaposto, e il deploy si blocca',async()=>{
 const {controlla}=await carica();
 const e=errori(controlla('.','2026-12-03'));
 assert.equal(e.length,1);
 assert.match(e[0],/database_id è ancora il segnaposto/);
 assert.throws(()=>execFileSync(process.execPath,[strumento,'--oggi','2026-12-03'],{stdio:'pipe'}),err=>err.status===1&&/NON PRONTO: 1 errori/.test(String(err.stdout)));
 const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
 assert.equal(pkg.scripts.predeploy,'node strumenti/controllo-messa-online.mjs','npm deve lanciare il controllo prima di `npm run deploy`');
});

test('con un id D1 vero il controllo passa e avvisa che l\'email non è ancora configurata',async()=>{
 const {controlla}=await carica();
 const dir=copia(conIdVero);
 const esiti=controlla(dir,'2026-12-03');
 assert.deepEqual(errori(esiti),[]);
 assert.ok(esiti.some(([s,m])=>s==='AVVISO'&&/invio email non configurato/.test(m)));
 assert.ok(esiti.some(([s,m])=>s==='OK'&&/pulizia programmata: 17 3 \* \* \*/.test(m)));
 const out=execFileSync(process.execPath,[strumento,'--cartella',dir,'--oggi','2026-12-03'],{encoding:'utf8'});
 assert.match(out,/PRONTO: 0 errori/);
});

test('il controllo trova segreti, date future, migrazioni con buchi, cron sbagliati e .env.example con valori',async()=>{
 const {controlla}=await carica();
 const casi=[
  [d=>sostituisci(d,'wrangler.jsonc','"OSPITE_DEMO_SITE_URL": ""','"OSPITE_DEMO_SITE_URL": "", "OSPITE_EXCHANGE_KEY": "x"'),/segreti scritti in vars .*: OSPITE_EXCHANGE_KEY/],
  [d=>sostituisci(d,'wrangler.jsonc','"OSPITE_DEMO_SITE_URL": ""','"OSPITE_DEMO_SITE_URL": "", "ALTRO": "'+'sk_'+'live_abcdefghijklmnop"'),/sembrano chiavi in vars: ALTRO/],
  [d=>sostituisci(d,'wrangler.jsonc','"OSPITE_DEMO_SITE_URL": ""','"OSPITE_DEMO_SITE_URL": "", "OSPITE_ACCESSO_LINK_IN_CONSOLE": "1"'),/solo di sviluppo accese in produzione/],
  [d=>sostituisci(d,'wrangler.jsonc','"2026-05-15"','"2027-01-01"'),/nel futuro/],
  [d=>fs.renameSync(path.join(d,'drizzle/0003_fast_red_shift.sql'),path.join(d,'drizzle/0007_fast_red_shift.sql')),/non numerate di seguito/],
  [d=>sostituisci(d,'wrangler.jsonc','"17 3 * * *"','"ogni notte"'),/Cron Trigger non valido/],
  [d=>sostituisci(d,'.env.example','OSPITE_EXCHANGE_KEY=','OSPITE_EXCHANGE_KEY=abc'),/solo nomi vuoti/],
  [d=>sostituisci(d,'.env.example','OSPITE_DEMO_RUN=\n',''),/\.env\.example senza: OSPITE_DEMO_RUN/],
  [d=>sostituisci(d,'.gitignore','.dev.vars*\n',''),/non esclude: \.dev\.vars\*/],
  [d=>sostituisci(d,'wrangler.jsonc','ospite-gestionale",\n  "main','Ospite Gestionale",\n  "main'),/nome del Worker mancante o non valido/],
  [d=>sostituisci(d,'wrangler.jsonc',ID_FINTO,'non-un-id'),/forma di un id D1/],
 ];
 for(const [modifica,atteso] of casi){
  const e=errori(controlla(copia(d=>{conIdVero(d);modifica(d);}),'2026-12-03'));
  assert.equal(e.length,1,String(atteso)+' → '+JSON.stringify(e));
  assert.match(e[0],atteso);
 }
});

test('i commenti JSONC si tolgono senza rovinare gli indirizzi dentro le stringhe',async()=>{
 const {leggiJsonc}=await carica();
 const conf=leggiJsonc('{\n // commento\n "a": "https://x.example/y", /* blocco */ "b": "c\\"//d",\n "e": [1,2,],\n}');
 assert.deepEqual(conf,{a:'https://x.example/y',b:'c"//d',e:[1,2]});
});

// --- Pulizia notturna ---
const sqlite=new DatabaseSync(':memory:');
for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync('drizzle/'+f,'utf8'));
function prepare(sql,args=[]){
 return {bind:(...v)=>prepare(sql,v),first:()=>sqlite.prepare(sql).get(...args),run:()=>({meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}})};
}
const db={prepare,batch:statements=>statements.map(s=>s.run())};
function importTS(file,resolve,extra={}){
 const exports={};
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(js,{exports,require:resolve,crypto,TextEncoder,Uint8Array,Date,URL,...extra});
 return exports;
}
const accesso=importTS('lib/accesso.ts',require);
const model=importTS('lib/restaurant.ts',require);
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const servizio=importTS('lib/servizio.ts',require);
const conta=t=>sqlite.prepare('SELECT COUNT(*) AS n FROM '+t).get().n;

test('la pulizia toglie sessioni scadute e link vecchi, e lascia quelli che servono al limite orario',async()=>{
 const ora=new Date('2026-12-03T03:17:00Z');
 const ore=h=>new Date(ora.getTime()+h*3600_000).toISOString();
 sqlite.exec("INSERT INTO managers(id,email,created) VALUES('m1','gestore@example.invalid','2026-11-01T00:00:00Z')");
 const sess=sqlite.prepare('INSERT INTO sessions(token_hash,manager_id,created,expires) VALUES(?,?,?,?)');
 sess.run('s-scaduta','m1',ore(-800),ore(-1));
 sess.run('s-valida','m1',ore(-10),ore(700));
 const link=sqlite.prepare('INSERT INTO login_links(token_hash,email,return_to,requester,created,expires) VALUES(?,?,?,?,?,?)');
 link.run('l-vecchio','gestore@example.invalid','/gestione','r',ore(-30),ore(-29.75));
 for(let i=0;i<5;i++)link.run('l-recente-'+i,'gestore@example.invalid','/gestione','r',ore(-0.5),ore(-0.25));
 assert.deepEqual({...await accesso.purgeExpired(db,ora)},{links:1,sessions:1});
 assert.equal(conta('sessions'),1);
 assert.equal(sqlite.prepare("SELECT token_hash FROM sessions").get().token_hash,'s-valida');
 assert.equal(conta('login_links'),5);
 // I 5 link dell'ultima mezz'ora contano ancora: un sesto link resta bloccato.
 const r=await accesso.createLoginLink(db,{email:'gestore@example.invalid',requester:'203.0.113.9',now:ora});
 assert.equal(r.status,'limited');
 assert.deepEqual({...await accesso.purgeExpired(db,ora)},{links:0,sessions:0});
});

test('il Worker espone la pulizia programmata, registra solo conteggi e senza database non fa nulla',async()=>{
 const registro=[];
 const fetchHandler={fetch:()=>new Response('pagina')};
 const worker=importTS('worker/index.ts',n=>n==='vinext/server/fetch-handler'?{__esModule:true,default:fetchHandler}:n==='../lib/accesso'?accesso:n==='../lib/chat'?chat:n==='../lib/servizio'?servizio:n==='../lib/richieste'?richieste:n==='../lib/sicurezza'?importTS('lib/sicurezza.ts',require,{Response,Object}):require(n),{console:{info:m=>registro.push(m)},Response}).default;
 const pagina=await worker.fetch(new Request('https://x.example/'),{},{});
 assert.equal(await pagina.text(),'pagina');
 assert.equal(pagina.headers.get('x-frame-options'),'DENY','intestazioni di sicurezza su ogni risposta');
 await worker.scheduled({},{},{});
 assert.equal(registro.length,0);
 // Il Worker usa l'orologio vero: i link del test precedente (date fisse) diventano vecchi col passare
 // dei giorni, quindi si parte da una tabella vuota e da righe costruite rispetto ad adesso.
 sqlite.exec('DELETE FROM login_links');
 const adesso=Date.now();
 const link=sqlite.prepare('INSERT INTO login_links(token_hash,email,return_to,requester,created,expires) VALUES(?,?,?,?,?,?)');
 link.run('l-vecchio-2020','gestore@example.invalid','/gestione','r','2020-01-01T00:00:00Z','2020-01-01T00:15:00Z');
 link.run('l-appena-chiesto','gestore@example.invalid','/gestione','r',new Date(adesso-600_000).toISOString(),new Date(adesso+300_000).toISOString());
 sqlite.prepare('INSERT INTO sessions(token_hash,manager_id,created,expires) VALUES(?,?,?,?)').run('s-appena-scaduta','m1','2020-01-01T00:00:00Z','2020-01-31T00:00:00Z');
 // Contatori della chat AI: quello dell'ora passata va via, quello del mese in corso resta.
 const contatore=sqlite.prepare('INSERT INTO chat_contatori(chiave,conteggio,scade) VALUES(?,?,?)');
 contatore.run('ip:vecchio:2020-01-01T10',3,'2020-01-01T11:00:00.000Z');
 contatore.run('locale:v:mese-in-corso',7,new Date(adesso+86400_000).toISOString());
 // Richieste del servizio: via quella di oltre 12 mesi fa, resta quella di ieri (informativa in public/privacy.html).
 const rs=sqlite.prepare("INSERT INTO richieste_servizio(id,creata,locale,citta,tipo,sito,nome,email,telefono,messaggio,informativa,stato) VALUES(?,?,'Locale Fittizio','Città','Pizzeria','','Nome Finto','finto@example.invalid','','','v','Nuova')");
 rs.run('rs-vecchia',new Date(adesso-400*86400_000).toISOString());
 rs.run('rs-recente',new Date(adesso-86400_000).toISOString());
 // Richieste dei clienti: via quella di 3 anni fa (con la sua cronologia), resta quella di ieri.
 const giorno=ms=>new Date(ms).toISOString().slice(0,10);
 sqlite.exec("INSERT OR IGNORE INTO venues(id,owner,name,origin,info) VALUES('v-pulizia','o-pulizia','Locale Fittizio','https://locale.example','{}')");
 const inq=sqlite.prepare("INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status,channel) VALUES(?,'v-pulizia',?,?,2,'Nome Finto','finto@example.invalid','','Da valutare','live')");
 inq.run('q-vecchia',new Date(adesso-1100*86400_000).toISOString(),giorno(adesso-1090*86400_000));
 inq.run('q-recente',new Date(adesso-86400_000).toISOString(),giorno(adesso+10*86400_000));
 sqlite.exec("INSERT INTO activity(inquiry,changed,status) SELECT id,submitted,status FROM inquiries WHERE venue_id='v-pulizia'");
 await worker.scheduled({},{DB:db},{});
 assert.deepEqual(registro,['[pulizia] link tolti: 1, sessioni tolte: 1, contatori chat tolti: 1, richieste del servizio tolte: 1, richieste dei clienti tolte: 1']);
 assert.deepEqual(sqlite.prepare("SELECT id FROM inquiries WHERE venue_id='v-pulizia'").all().map(r=>r.id),['q-recente']);
 assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM activity WHERE inquiry='q-vecchia'").get().n,0);
 assert.deepEqual(sqlite.prepare('SELECT id FROM richieste_servizio').all().map(r=>r.id),['rs-recente']);
 assert.equal(conta('chat_contatori'),1);
 assert.equal(conta('login_links'),1);
 assert.ok(!/@|[0-9a-f]{32}/.test(registro.join(' ')),'nel registro niente email né token');
 const conf=fs.readFileSync('wrangler.jsonc','utf8');
 assert.match(conf,/"triggers": \{ "crons": \["17 3 \* \* \*"\] \}/);
});

test('richieste dei clienti: si cancellano solo quando invio e data dell\'evento sono oltre 24 mesi, con la cronologia',async()=>{
 const ora=new Date('2026-12-07T03:17:00Z');
 assert.equal(richieste.CONSERVAZIONE_RICHIESTE_MESI,24);
 sqlite.exec("INSERT OR IGNORE INTO venues(id,owner,name,origin,info) VALUES('v-cons','o-cons','Locale Fittizio','https://locale.example','{}')");
 const inq=sqlite.prepare("INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status,channel) VALUES(?,'v-cons',?,?,2,'Nome Finto','finto@example.invalid','','Confermata',?)");
 inq.run('c-vecchia','2024-11-01T10:00:00.000Z','2024-11-20','live');        // tutto oltre 24 mesi: via
 inq.run('c-prova-vecchia','2024-10-01T10:00:00.000Z','2024-10-05','test');   // anche le prove
 inq.run('c-evento-recente','2024-11-01T10:00:00.000Z','2025-01-10','live');  // inviata presto, evento entro 24 mesi: resta
 inq.run('c-al-limite','2024-12-07T09:00:00.000Z','2024-12-07','live');       // proprio al limite (stesso giorno): resta
 inq.run('c-recente','2026-11-30T10:00:00.000Z','2026-12-20','live');
 sqlite.exec("INSERT INTO activity(inquiry,changed,status) SELECT id,submitted,'Da valutare' FROM inquiries WHERE venue_id='v-cons'");
 assert.equal(await richieste.pulisciRichiesteVecchie(db,ora),2);
 assert.deepEqual(sqlite.prepare("SELECT id FROM inquiries WHERE venue_id='v-cons' ORDER BY id").all().map(r=>r.id),['c-al-limite','c-evento-recente','c-recente']);
 assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM activity WHERE inquiry IN ('c-vecchia','c-prova-vecchia')").get().n,0,'nessuna cronologia orfana');
 assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM activity a LEFT JOIN inquiries i ON i.id=a.inquiry WHERE i.id IS NULL").get().n,0);
 assert.equal(await richieste.pulisciRichiesteVecchie(db,ora),0,'la seconda volta non toglie niente');
});
