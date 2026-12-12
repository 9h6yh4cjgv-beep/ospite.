// Revisione di sicurezza (docs/gestionale.md, sezione 9i): intestazioni HTTP, tetto per indirizzo IP
// sul modulo del pulsante, nessun dato personale nel registro. Tutto simulato: SQLite al posto di D1,
// fornitore email finto, nessuna chiamata esterna.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const temp=mkdtempSync(join(tmpdir(),'ospite-sicurezza-'));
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

// Fornitore email finto che rifiuta sempre: così passa anche dal ramo di errore che scrive nel registro.
let avvisi=0;
const fetch=async url=>{if(String(url).startsWith('https://api.brevo.com/')){avvisi++;return new Response('{}',{status:500});}throw Error('chiamata esterna inattesa '+url);};
const registro=[];
const console={info:(...a)=>registro.push(a.join(' ')),warn:(...a)=>registro.push(a.join(' ')),error:(...a)=>registro.push(a.join(' ')),log:(...a)=>registro.push(a.join(' '))};
const fintaChiave=['fin','ta','-','chiave'].join('');
const env={DB:db,OSPITE_EMAIL_FORNITORE:'brevo',OSPITE_EMAIL_MITTENTE:'Ospite <avvisi@example.invalid>',OSPITE_EMAIL_CHIAVE:fintaChiave};
function importTS(file,resolve){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolve,Response,Request,Headers,crypto,URL,TextDecoder,TextEncoder,Date,Uint8Array,AbortSignal,fetch,console,Object});
  return exports;
}
const workers={env};
const model=importTS('lib/restaurant.ts',require);
const email=importTS('lib/email.ts',require);
const notifiche=importTS('lib/notifiche.ts',n=>n==='./email'?email:require(n));
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const sicurezza=importTS('lib/sicurezza.ts',require);
const deps=n=>n.endsWith('lib/richieste')?richieste:n.endsWith('lib/chat')?chat:n==='cloudflare:workers'?workers:n.endsWith('lib/email')?email:n.endsWith('lib/notifiche')?notifiche:n.endsWith('lib/restaurant')?model:require(n);
const widget=importTS('app/api/widget/[key]/route.ts',deps);

const base='https://gestionale.example';
function venue(owner,origin){
  const id=crypto.randomUUID();
  sqlite.prepare('INSERT INTO managers(id,email,created) VALUES(?,?,?)').run(owner,owner.toLowerCase()+'@gestore.example.invalid',new Date().toISOString());
  sqlite.prepare('INSERT INTO venues(id,owner,name,origin,info) VALUES(?,?,?,?,?)').run(id,owner,'Locale '+owner,origin,'Aperti la sera');
  return {id,origin};
}
function invio(v,ip,over={}){
  const data={id:crypto.randomUUID(),contact:'Mario Cliente Fittizio',email:'mario.fittizio@example.invalid',eventDate:'2099-06-12',guests:8,notes:'Allergia fittizia',...over};
  const headers={'content-type':'application/json',origin:v.origin};
  if(ip)headers['cf-connecting-ip']=ip;
  return widget.POST(new Request(base+'/api/widget/'+v.id,{method:'POST',headers,body:JSON.stringify(data)}),{params:Promise.resolve({key:v.id})});
}
const richiesteDi=id=>sqlite.prepare('SELECT COUNT(*) AS n FROM inquiries WHERE venue_id=?').get(id).n;

test('ogni risposta riceve le intestazioni di sicurezza senza perdere quelle della rotta',async()=>{
  const cors=sicurezza.conIntestazioni(new Response('{}',{status:201,headers:{'Access-Control-Allow-Origin':'https://locale.example','Cache-Control':'private, no-store'}}));
  assert.equal(cors.status,201);
  assert.equal(cors.headers.get('access-control-allow-origin'),'https://locale.example');
  assert.equal(cors.headers.get('cache-control'),'private, no-store');
  assert.equal(await cors.text(),'{}');
  for(const [nome,valore] of Object.entries(sicurezza.INTESTAZIONI_SICUREZZA))assert.equal(cors.headers.get(nome),valore,nome);
  assert.match(cors.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.equal(cors.headers.get('x-frame-options'),'DENY');
  // Response.redirect ha intestazioni immutabili: senza la copia qui ci sarebbe un'eccezione.
  const redirect=sicurezza.conIntestazioni(Response.redirect(base+'/accesso?inviato=1',303));
  assert.equal(redirect.status,303);
  assert.equal(redirect.headers.get('location'),base+'/accesso?inviato=1');
  assert.equal(redirect.headers.get('x-content-type-options'),'nosniff');
  // Una rotta che sceglie una sua politica la tiene.
  const propria=sicurezza.conIntestazioni(new Response(null,{status:204,headers:{'Referrer-Policy':'no-referrer'}}));
  assert.equal(propria.headers.get('referrer-policy'),'no-referrer');
});

test('il Worker applica le intestazioni a tutto e i file statici hanno le stesse regole in public/_headers',()=>{
  const worker=readFileSync('worker/index.ts','utf8');
  assert.match(worker,/import \{conIntestazioni\} from "\.\.\/lib\/sicurezza"/);
  assert.match(worker,/return conIntestazioni\(await handler\.fetch\(request, env, ctx\)\)/);
  const blocchi=leggiHeaders();
  assert.equal(blocchi[0].percorso,'/*');
  assert.deepEqual(blocchi[0].intestazioni,{...sicurezza.INTESTAZIONI_SICUREZZA});
});

// public/_headers come lo legge Cloudflare: righe senza rientro = percorso, righe rientrate = intestazioni, «#» = commento.
function leggiHeaders(){
  const blocchi=[];
  for(const r of readFileSync('public/_headers','utf8').split('\n')){
    if(!r.trim()||r.trim().startsWith('#'))continue;
    if(!/^\s/.test(r)){blocchi.push({percorso:r.trim(),intestazioni:{}});continue;}
    const at=r.indexOf(':');blocchi.at(-1).intestazioni[r.slice(0,at).trim()]=r.slice(at+1).trim();
  }
  return blocchi;
}

test('le pagine del sito di Ospite hanno una Content-Security-Policy completa e nessuno script in linea',()=>{
  const csp=sicurezza.CSP_PAGINE_SITO;
  const direttive=Object.fromEntries(csp.split(';').map(d=>d.trim().split(/\s+/)).map(([n,...v])=>[n,v.join(' ')]));
  assert.equal(direttive['default-src'],"'none'");
  assert.equal(direttive['script-src'],"'self'",'niente unsafe-inline né domini esterni per gli script');
  assert.equal(direttive['connect-src'],"'self'",'i dati del modulo vanno solo a questo sito');
  // Le regole valide per tutto il sito restano anche qui (la politica si somma a quella di «/*»).
  for(const d of ['frame-ancestors','object-src','form-action'])assert.ok(direttive[d],'manca '+d);
  const blocchi=leggiHeaders().slice(1);
  assert.deepEqual(blocchi.map(b=>b.percorso),[...sicurezza.PAGINE_SITO],'un blocco per ogni pagina, con e senza .html');
  for(const b of blocchi)assert.deepEqual(b.intestazioni,{'Content-Security-Policy':csp},b.percorso);
  // Le pagine scritte da sito.mjs e hub.mjs devono restare compatibili: script solo da file di questo sito,
  // nessun gestore in linea (onclick=…), nessuna risorsa da altri domini.
  for(const pagina of new Set(sicurezza.PAGINE_SITO.filter(x=>x.endsWith('.html')))){
    const html=readFileSync('public'+pagina,'utf8');
    for(const tag of html.match(/<script\b[^>]*>/gi)??[])assert.match(tag,/\ssrc="\/[\w.-]+\.js"/,pagina+': script in linea '+tag);
    assert.doesNotMatch(html,/\son[a-z]+\s*=/i,pagina+': gestore di eventi in linea');
    assert.doesNotMatch(html,/<(script|img|iframe|link|source|video|audio)\b[^>]*\s(src|href)="(https?:)?\/\//i,pagina+': risorsa da un altro dominio');
    assert.doesNotMatch(html,/url\(\s*["']?(https?:)?\/\//i,pagina+': stile che carica da un altro dominio');
  }
});

test('dallo stesso indirizzo IP al massimo 20 invii all\'ora: il resto non entra e non manda avvisi',async()=>{
  const v=venue('SIC1','https://sic1.example');
  avvisi=0;
  for(let i=0;i<richieste.INVII_ORA_IP;i++)assert.equal((await invio(v,'203.0.113.7')).status,201,'invio '+(i+1));
  assert.equal(avvisi,richieste.INVII_ORA_IP);
  const oltre=await invio(v,'203.0.113.7');
  assert.equal(oltre.status,429);
  assert.match((await oltre.json()).error,/Troppi invii/);
  assert.equal(oltre.headers.get('access-control-allow-origin'),v.origin,'il sito del locale può leggere il messaggio');
  assert.equal(richiesteDi(v.id),richieste.INVII_ORA_IP);
  assert.equal(avvisi,richieste.INVII_ORA_IP,'nessun avviso oltre il tetto');
  // Un altro cliente (altro indirizzo) passa ancora: il tetto del locale (120) non è stato riempito da uno solo.
  assert.equal((await invio(v,'198.51.100.20')).status,201);
  assert.equal(richiesteDi(v.id),richieste.INVII_ORA_IP+1);
});

test('il tetto per indirizzo vale anche su più locali e riparte l\'ora dopo',async()=>{
  const a=venue('SIC2','https://sic2.example'),b=venue('SIC3','https://sic3.example');
  const ip='203.0.113.99',adesso=new Date('2099-01-01T10:15:00Z');
  for(let i=0;i<richieste.INVII_ORA_IP;i++)assert.equal(await richieste.contaInvio(db,ip,adesso),true);
  assert.equal((await invio(a,ip)).status,201,'ora vera diversa dalla finta: contatore separato');
  assert.equal(await richieste.contaInvio(db,ip,new Date('2099-01-01T10:59:00Z')),false);
  assert.equal(await richieste.contaInvio(db,ip,new Date('2099-01-01T11:00:00Z')),true);
  for(let i=1;i<richieste.INVII_ORA_IP;i++)await invio(a,'203.0.113.50');
  assert.equal((await invio(b,'203.0.113.50')).status,201,'ventesimo invio, su un altro locale');
  assert.equal((await invio(b,'203.0.113.50')).status,429,'ventunesimo, su un altro locale');
  // Scadenza alla fine dell'ora: la pulizia notturna (pulisciContatori) li toglie.
  const riga=sqlite.prepare("SELECT scade FROM chat_contatori WHERE chiave LIKE 'modulo-ip:%:2099-01-01T10'").get();
  assert.equal(riga.scade,'2099-01-01T11:00:00.000Z');
  assert.ok(await chat.pulisciContatori(db,new Date('2099-01-02T00:00:00Z'))>=2);
});

test('nel database e nel registro non finiscono indirizzi IP, recapiti o note del cliente',async()=>{
  registro.length=0;
  const v=venue('SIC4','https://sic4.example');
  assert.equal((await invio(v,'192.0.2.44',{contact:'Giulia Fittizia',email:'giulia.fittizia@example.invalid',notes:'Nota riservata fittizia'})).status,201);
  assert.ok(registro.some(r=>r.includes('[email] invio non riuscito')),'il ramo di errore è stato percorso');
  const tutto=registro.join('\n');
  for(const dato of ['192.0.2.44','Giulia','giulia.fittizia','Nota riservata','sic4@gestore','@',fintaChiave])assert.ok(!tutto.includes(dato),'nel registro: '+dato);
  const contatori=JSON.stringify(sqlite.prepare('SELECT * FROM chat_contatori').all());
  assert.ok(!contatori.includes('192.0.2.44')&&!contatori.includes('203.0.113'),'IP in chiaro nei contatori');
});

// Impronta con chiave (OSPITE_IP_CHIAVE): HMAC-SHA-256 al posto dello SHA-256 semplice, che per un IPv4
// si può far risalire all'indirizzo provando tutti i 4 miliardi di valori.
const {createHash,createHmac}=require('node:crypto');
const hmac=(k,v)=>createHmac('sha256',k).update(v).digest('hex');
const sha=v=>createHash('sha256').update(v).digest('hex');
const chiaveIp=['chiave','-ip-','finta'].join('');

test('impronta degli IP: con la chiave è un HMAC, senza resta lo SHA-256 di prima',async()=>{
  assert.equal(await richieste.improntaIp('modulo:203.0.113.7'),sha('modulo:203.0.113.7').slice(0,32),'senza chiave: contatori di prima');
  assert.equal(await richieste.improntaIp('modulo:203.0.113.7','  '),sha('modulo:203.0.113.7').slice(0,32),'chiave vuota = nessuna chiave');
  assert.equal(await richieste.improntaIp('modulo:203.0.113.7',chiaveIp),hmac(chiaveIp,'modulo:203.0.113.7').slice(0,32));
  assert.notEqual(await richieste.improntaIp('modulo:203.0.113.7',chiaveIp),await richieste.improntaIp('modulo:203.0.113.7',chiaveIp+'2'),'chiavi diverse, impronte diverse');
});

test('con OSPITE_IP_CHIAVE i contatori del modulo e della chat usano l\'impronta con chiave',async()=>{
  const v=venue('SIC5','https://sic5.example');
  env.OSPITE_IP_CHIAVE=chiaveIp;
  try{
    assert.equal((await invio(v,'192.0.2.77')).status,201);
    const ora=new Date().toISOString().slice(0,13);
    const atteso=`modulo-ip:${hmac(chiaveIp,'modulo:192.0.2.77').slice(0,32)}:${ora}`;
    assert.ok(sqlite.prepare('SELECT 1 FROM chat_contatori WHERE chiave=?').get(atteso),'contatore del modulo con HMAC');
    assert.ok(!sqlite.prepare('SELECT 1 FROM chat_contatori WHERE chiave=?').get(`modulo-ip:${sha('modulo:192.0.2.77').slice(0,32)}:${ora}`),'niente SHA-256 semplice');
    const adesso=new Date('2099-03-01T09:10:00Z');
    assert.equal(await chat.contaMessaggio(db,env,v.id,'192.0.2.78',adesso),'ok');
    assert.ok(sqlite.prepare('SELECT 1 FROM chat_contatori WHERE chiave=?').get(`ip:${hmac(chiaveIp,'192.0.2.78').slice(0,32)}:2099-03-01T09`),'contatore della chat con HMAC');
    assert.ok(!JSON.stringify(sqlite.prepare('SELECT * FROM chat_contatori').all()).includes(chiaveIp),'la chiave non finisce nel database');
  }finally{delete env.OSPITE_IP_CHIAVE;}
});

test('con la chiave anche chi chiede il link di accesso è salvato con l\'impronta HMAC',async()=>{
  const accesso=importTS('lib/accesso.ts',require);
  const ora=new Date('2099-04-01T08:00:00Z');
  assert.equal((await accesso.createLoginLink(db,{email:'hmac@example.invalid',requester:'192.0.2.90',now:ora,chiave:chiaveIp})).status,'created');
  assert.equal((await accesso.createLoginLink(db,{email:'sha@example.invalid',requester:'192.0.2.91',now:ora})).status,'created');
  const di=e=>sqlite.prepare('SELECT requester FROM login_links WHERE email=?').get(e).requester;
  assert.equal(di('hmac@example.invalid'),hmac(chiaveIp,'richiedente:192.0.2.90'));
  assert.equal(di('sha@example.invalid'),sha('richiedente:192.0.2.91'),'senza chiave come prima');
  // Il tetto per richiedente continua a contare con la chiave.
  for(let i=1;i<accesso.LINKS_PER_REQUESTER_PER_HOUR;i++)
    assert.equal((await accesso.createLoginLink(db,{email:`h${i}@example.invalid`,requester:'192.0.2.90',now:ora,chiave:chiaveIp})).status,'created');
  assert.equal((await accesso.createLoginLink(db,{email:'oltre@example.invalid',requester:'192.0.2.90',now:ora,chiave:chiaveIp})).status,'limited');
});
