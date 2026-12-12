// Sito di Ospite (strumenti/sito/sito.mjs → public/servizio.html, richiedi.html, grazie.html, privacy.html)
// e richiesta del servizio (/api/servizio, lib/servizio.ts). Tutto simulato: SQLite al posto di D1,
// fornitore email finto, nessuna chiamata esterna. Dati fittizi.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,existsSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');

const sito=()=>import('../strumenti/sito/sito.mjs');
const PAGINE=['servizio.html','richiedi.html','grazie.html','privacy.html'];

// ---------- pagine ----------
test('le pagine in public/ sono aggiornate rispetto al generatore',async()=>{
  const {generaSito}=await sito();
  const pagine=generaSito();
  assert.deepEqual(Object.keys(pagine).sort(),[...PAGINE].sort());
  for(const [nome,html] of Object.entries(pagine))assert.equal(readFileSync(join('public',nome),'utf8'),html,nome+': rigenera con node strumenti/sito/sito.mjs');
});

test('ogni link interno porta a un file che esiste e niente viene caricato da altri siti',async()=>{
  const {generaSito}=await sito();
  for(const [nome,html] of Object.entries(generaSito())){
    for(const [,url] of html.matchAll(/(?:href|src|action)="([^"#]*)(?:#[^"]*)?"/g)){
      assert.ok(!/^(https?:)?\/\//.test(url),nome+': risorsa esterna '+url);
      if(url===''||url==='/'||url.startsWith('/api/'))continue;
      assert.ok(existsSync(join('public',url)),nome+': link rotto '+url);
    }
    assert.ok(!/<link[^>]+stylesheet|@import|fonts\.googleapis/.test(html),nome+': foglio di stile esterno');
    assert.match(html,/<html lang="it">/);
    assert.equal((html.match(/<h1[ >]/g)||[]).length,1,nome+': un solo titolo principale');
  }
});

test('nessun prezzo sul sito finché Federico non decide',async()=>{
  const {generaServizio,generaRichiedi,generaGrazie}=await sito();
  for(const html of [generaServizio(),generaRichiedi(),generaGrazie()]){
    assert.ok(!/€|£|\bEUR\b|\beuro\b/i.test(html),'cifra o valuta trovata');
  }
  assert.match(generaServizio(),/Il listino è in preparazione/);
});

test('finché è una bozza: noindex su ogni pagina, avviso e segnaposto nell\'informativa, avviso nel controllo prima del deploy',async()=>{
  const {BOZZA,generaSito,generaPrivacy}=await sito();
  assert.equal(BOZZA,true);
  for(const html of Object.values(generaSito()))assert.match(html,/<meta name="robots" content="noindex">/);
  const privacy=generaPrivacy();
  assert.match(privacy,/class="bozza"/);
  assert.match(privacy,/\[DA COMPLETARE: nome o ragione sociale/);
  for(const voce of ['12 mesi','art. 6.1.b','Garante','Cloudflare','cookie'])assert.ok(privacy.includes(voce),voce);
  const {controlla}=await import('../strumenti/controllo-messa-online.mjs');
  const avvisi=controlla('.','2026-12-05').filter(([s])=>s==='AVVISO').map(([,m])=>m);
  assert.ok(avvisi.some(m=>/privacy\.html è ancora una bozza/.test(m)),JSON.stringify(avvisi));
});

test('modulo in due passaggi: ogni campo ha la sua etichetta, i tipi di locale sono quelli accettati dal server',async()=>{
  const {generaRichiedi,TIPI_LOCALE}=await sito();
  const html=generaRichiedi();
  // I campi nascosti (type="hidden", la campagna) non si vedono e non hanno etichetta.
  const campi=[...html.matchAll(/<(?:input|select|textarea)(?![^>]*type="hidden")[^>]*\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.match(html,/<input type="hidden" id="origine" name="origine" value="">/);
  assert.deepEqual(campi,['locale','citta','tipo','sito','nome','email','telefono','messaggio','sito_secondario','informativa']);
  for(const id of campi)assert.match(html,new RegExp(`<label for="${id}"`),id+' senza etichetta');
  assert.match(html,/<fieldset id="passo-1">[\s\S]*name="locale"[\s\S]*<\/fieldset>\s*<fieldset id="passo-2">[\s\S]*name="email"/);
  assert.match(html,/<form id="richiesta" method="post" action="\/api\/servizio"/);
  assert.match(html,/<div class="trappola" aria-hidden="true">[\s\S]*tabindex="-1"/);
  // Senza JavaScript i pulsanti dei passi restano nascosti e si vede tutto il modulo.
  assert.match(html,/id="avanti" hidden/);
  assert.match(html,/id="indietro" hidden/);
  for(const e of ['campi','troppi','tecnico'])assert.match(html,new RegExp(`id="errore-${e}"`));
  const servizio=importTS('lib/servizio.ts',require);
  assert.deepEqual([...servizio.TIPI_LOCALE],TIPI_LOCALE);
  for(const t of TIPI_LOCALE)assert.ok(html.includes(`<option>${t}</option>`),t);
  // Lo script conosce un messaggio per ogni campo che il server può segnalare.
  const js=readFileSync('public/richiedi.js','utf8');
  for(const c of ['locale','citta','tipo','sito','nome','email','telefono','messaggio','informativa'])assert.match(js,new RegExp(`\\b${c}: "`),c);
});

// ---------- richiesta del servizio ----------
const temp=mkdtempSync(join(tmpdir(),'ospite-sito-'));
const sqlite=new DatabaseSync(join(temp,'db.sqlite'));
after(()=>{sqlite.close();rmSync(temp,{recursive:true,force:true});});
for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
function prepare(sql,args=[]){
  return {bind:(...values)=>prepare(sql,values),first:()=>sqlite.prepare(sql).get(...args),run:()=>{
    const stmt=sqlite.prepare(sql);
    if(stmt.columns().length)return {results:stmt.all(...args),meta:{}};
    const result=stmt.run(...args);return {results:[],meta:{changes:Number(result.changes)}};
  }};
}
const db={prepare,batch:statements=>{
  sqlite.exec('BEGIN');
  try{const rows=statements.map(s=>s.run());sqlite.exec('COMMIT');return rows;}
  catch(error){sqlite.exec('ROLLBACK');throw error;}
}};
const inviate=[];
const fetch=async(url,init)=>{if(String(url).startsWith('https://api.brevo.com/')){inviate.push(JSON.parse(init.body));return new Response('{}',{status:201});}throw Error('chiamata esterna inattesa '+url);};
const registro=[];
const console={info:(...a)=>registro.push(a.join(' ')),warn:(...a)=>registro.push(a.join(' ')),error:(...a)=>registro.push(a.join(' ')),log:(...a)=>registro.push(a.join(' '))};
const fintaChiave=['fin','ta','-','chiave'].join('');
const env={DB:db,OSPITE_EMAIL_FORNITORE:'brevo',OSPITE_EMAIL_MITTENTE:'Ospite <avvisi@example.invalid>',OSPITE_EMAIL_CHIAVE:fintaChiave,OSPITE_AVVISI_SERVIZIO:'federico.finto@example.invalid'};
function importTS(file,resolve){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolve,Response,Request,Headers,crypto,URL,URLSearchParams,TextDecoder,TextEncoder,Date,Uint8Array,AbortSignal,fetch,console,Object});
  return exports;
}
const model=importTS('lib/restaurant.ts',require);
const email=importTS('lib/email.ts',require);
const richieste=importTS('lib/richieste.ts',require);
const servizio=importTS('lib/servizio.ts',require);
const deps=n=>n==='cloudflare:workers'?{env}:n.endsWith('lib/richieste')?richieste:n.endsWith('lib/servizio')?servizio:n.endsWith('lib/email')?email:n.endsWith('lib/restaurant')?model:require(n);
const rotta=importTS('app/api/servizio/route.ts',deps);

const base='https://ospite.example';
let ipN=0;
const nuovoIp=()=>'198.51.100.'+(++ipN);
const valida=(over={})=>({locale:'Trattoria Fittizia del Ponte',citta:'Bologna',tipo:'Trattoria o osteria',sito:'trattoria-fittizia.example',
  nome:'Anna Finta',email:'Anna.Finta@example.invalid',telefono:'+39 051 000 0000',messaggio:'Abbiamo molte richieste per gruppi.',informativa:true,sito_secondario:'',...over});
function invia(corpo,{ip=nuovoIp(),origin=base,modulo=false}={}){
  const headers={'content-type':modulo?'application/x-www-form-urlencoded':'application/json','cf-connecting-ip':ip};
  if(origin)headers.origin=origin;
  const body=modulo?new URLSearchParams(Object.entries(corpo).map(([k,v])=>[k,v===true?'si':String(v)])).toString():JSON.stringify(corpo);
  return rotta.POST(new Request(base+'/api/servizio',{method:'POST',headers,body}));
}
const righe=()=>sqlite.prepare('SELECT * FROM richieste_servizio ORDER BY creata').all();

test('una richiesta valida viene salvata con la versione dell\'informativa e arriva per email a chi gestisce Ospite',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');inviate.length=0;
  const r=await invia(valida());
  assert.equal(r.status,201);
  assert.deepEqual(await r.json(),{ricevuta:true});
  const [riga]=righe();
  assert.equal(riga.locale,'Trattoria Fittizia del Ponte');
  assert.equal(riga.email,'anna.finta@example.invalid');
  assert.equal(riga.sito,'https://trattoria-fittizia.example/');
  assert.equal(riga.informativa,servizio.VERSIONE_INFORMATIVA);
  assert.equal(riga.stato,'Nuova');
  assert.equal(inviate.length,1);
  assert.deepEqual(inviate[0].to,[{email:'federico.finto@example.invalid'}]);
  assert.match(inviate[0].subject,/Trattoria Fittizia del Ponte \(Bologna\)/);
  assert.match(inviate[0].textContent,/Email: anna\.finta@example\.invalid/);
  assert.match(inviate[0].textContent,new RegExp('Riferimento: '+riga.id));
  assert.ok(!registro.some(m=>m.includes('@')),'nel registro niente indirizzi');
});

test('l\'email dell\'avviso protegge i testi: niente HTML del cliente nel messaggio',()=>{
  const c=servizio.emailRichiestaServizio({...servizio.leggiRichiestaServizio(valida({locale:'<b>Locale</b>',messaggio:'<script>x</script>'})).dati},'id-finto');
  assert.ok(!c.html.includes('<script>'));
  assert.ok(c.html.includes('&lt;b&gt;Locale&lt;/b&gt;'));
  assert.ok(!/[\r\n]/.test(c.oggetto));
});

test('senza indirizzo per gli avvisi la richiesta si salva lo stesso e nessuno chiama il fornitore',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');inviate.length=0;
  const prima=env.OSPITE_AVVISI_SERVIZIO;delete env.OSPITE_AVVISI_SERVIZIO;
  try{
    assert.equal((await invia(valida())).status,201);
    assert.equal(righe().length,1);
    assert.equal(inviate.length,0);
  }finally{env.OSPITE_AVVISI_SERVIZIO=prima;}
});

test('campi mancanti o sbagliati: niente salvato, il server dice quali',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');
  const casi=[
    [{locale:''},['locale']],
    [{citta:'  '},['citta']],
    [{tipo:'Discoteca'},['tipo']],
    [{sito:'javascript:alert(1)'},['sito']],
    [{sito:'non un sito'},['sito']],
    [{email:'anna@'},['email']],
    [{telefono:'chiamami'},['telefono']],
    [{informativa:false},['informativa']],
    [{messaggio:'x'.repeat(1001)},['messaggio']],
    [{locale:'x'.repeat(91),nome:''},['locale','nome']],
  ];
  for(const [over,attesi] of casi){
    const r=await invia(valida(over));
    assert.equal(r.status,400,JSON.stringify(over).slice(0,60));
    assert.deepEqual((await r.json()).campi,attesi);
  }
  const vuoto=await rotta.POST(new Request(base+'/api/servizio',{method:'POST',headers:{'content-type':'text/plain',origin:base},body:'ciao'}));
  assert.equal(vuoto.status,400);
  const enorme=await invia(valida({messaggio:'x'.repeat(9000)}));
  assert.equal(enorme.status,400);
  assert.equal(righe().length,0);
});

test('il sito è facoltativo e si accetta anche senza https://',()=>{
  assert.equal(servizio.leggiRichiestaServizio(valida({sito:''})).dati.sito,'');
  assert.equal(servizio.leggiRichiestaServizio(valida({sito:'https://www.esempio.example/menu'})).dati.sito,'https://www.esempio.example/menu');
  assert.equal(servizio.leggiRichiestaServizio(valida({sito:'http://esempio.example'})).dati.sito,'http://esempio.example/');
  assert.equal(servizio.leggiRichiestaServizio(valida({sito:'ftp://esempio.example'})).ok,false);
  assert.equal(servizio.leggiRichiestaServizio(valida({sito:'https://utente:pw@esempio.example'})).ok,false);
});

test('campo trappola pieno: risposta «ricevuta» ma niente salvato e nessun avviso',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');inviate.length=0;
  const r=await invia(valida({sito_secondario:'https://spam.example'}));
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{ricevuta:true});
  assert.equal(righe().length,0);
  assert.equal(inviate.length,0);
});

test('senza JavaScript il modulo funziona: redirect alla conferma o di nuovo al modulo con l\'errore in vista',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');
  const ok=await invia(valida(),{modulo:true});
  assert.equal(ok.status,303);
  assert.equal(ok.headers.get('location'),'/grazie.html');
  assert.equal(righe().length,1);
  assert.equal(righe()[0].tipo,'Trattoria o osteria');
  const ko=await invia(valida({email:'no'}),{modulo:true});
  assert.equal(ko.status,303);
  assert.equal(ko.headers.get('location'),'/richiedi.html?errore=campi#errore-campi');
  // Casella dell'informativa non spuntata: il browser non manda il campo.
  const {informativa,...senza}=valida();
  const ko2=await invia(senza,{modulo:true});
  assert.equal(ko2.headers.get('location'),'/richiedi.html?errore=campi#errore-campi');
  assert.equal(righe().length,1);
});

test('invii da altri siti rifiutati',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');
  const r=await invia(valida(),{origin:'https://altro-sito.example'});
  assert.equal(r.status,403);
  assert.equal(righe().length,0);
});

test('tetti: 5 invii all\'ora dalla stessa connessione e 200 al giorno in tutto',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');
  const ip='203.0.113.77';
  for(let i=0;i<servizio.SERVIZIO_ORA_IP;i++)assert.equal((await invia(valida({locale:'Locale Fittizio '+i}),{ip})).status,201);
  const troppi=await invia(valida(),{ip});
  assert.equal(troppi.status,429);
  assert.match((await troppi.json()).error,/Troppi invii/);
  const troppiModulo=await invia(valida(),{ip,modulo:true});
  assert.equal(troppiModulo.headers.get('location'),'/richiedi.html?errore=troppi#errore-troppi');
  assert.equal(righe().length,servizio.SERVIZIO_ORA_IP);
  // Il contatore del sito è separato da quello del pulsante dei clienti.
  assert.equal(await richieste.contaInvio(db,ip),true);
  // Tetto giornaliero: con 200 richieste nelle ultime 24 ore la successiva non si salva.
  const ins=sqlite.prepare("INSERT INTO richieste_servizio(id,creata,locale,citta,tipo,sito,nome,email,telefono,messaggio,informativa,stato) VALUES(?,?,'L','C','Pizzeria','','N','n@example.invalid','','','v','Nuova')");
  for(let i=righe().length;i<servizio.SERVIZIO_GIORNO;i++)ins.run(crypto.randomUUID(),new Date().toISOString());
  const pieno=await invia(valida());
  assert.equal(pieno.status,503);
  assert.equal(righe().length,servizio.SERVIZIO_GIORNO);
});

test('pulizia: via le richieste più vecchie di 12 mesi',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');
  const ora=new Date('2027-12-05T03:17:00Z');
  const ins=sqlite.prepare("INSERT INTO richieste_servizio(id,creata,locale,citta,tipo,sito,nome,email,telefono,messaggio,informativa,stato) VALUES(?,?,'L','C','Pizzeria','','N','n@example.invalid','','','v','Nuova')");
  ins.run('vecchia','2026-12-04T10:00:00.000Z');
  ins.run('al-limite','2026-12-05T10:00:00.000Z');
  assert.equal(await servizio.pulisciRichiesteServizio(db,ora),1);
  assert.deepEqual(righe().map(r=>r.id),['al-limite']);
});

// ---------- origine (campagna delle inserzioni) ----------
test('origine: la campagna del link marcato si salva con la richiesta e compare nell\'avviso',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');inviate.length=0;
  const r=await invia(valida({origine:' A-IT '}));
  assert.equal(r.status,201);
  assert.equal(righe()[0].origine,'a-it');
  assert.match(inviate[0].textContent,/Origine: a-it/);
  // Senza campagna: vuota nel database, «diretta» nell'avviso.
  sqlite.exec('DELETE FROM richieste_servizio');inviate.length=0;
  await invia(valida());
  assert.equal(righe()[0].origine,'');
  assert.match(inviate[0].textContent,/Origine: diretta/);
});

test('origine strana: si salva vuota e la richiesta passa lo stesso',async()=>{
  sqlite.exec('DELETE FROM richieste_servizio');
  for(const strana of ['<script>','a b','x'.repeat(61),'-inizio',42,{a:1},'a-it@example.invalid']){
    const r=await invia(valida({origine:strana}));
    assert.equal(r.status,201,String(strana));
  }
  assert.deepEqual(righe().map(x=>x.origine),Array(7).fill(''));
  assert.equal(servizio.leggiOrigine('b-uk'),'b-uk');
  assert.equal(servizio.leggiOrigine('x'.repeat(60)),'x'.repeat(60));
});

test('origine senza JavaScript: letta da utm_campaign della pagina di partenza, solo se è il nostro sito',async()=>{
  const conReferer=(referer,corpo=valida())=>{
    const body=new URLSearchParams(Object.entries(corpo).map(([k,v])=>[k,v===true?'si':String(v)])).toString();
    return rotta.POST(new Request(base+'/api/servizio',{method:'POST',body,headers:{'content-type':'application/x-www-form-urlencoded','cf-connecting-ip':nuovoIp(),origin:base,referer}}));
  };
  sqlite.exec('DELETE FROM richieste_servizio');
  assert.equal((await conReferer(base+'/richiedi.html?utm_source=instagram&utm_campaign=b-uk')).status,303);
  assert.equal((await conReferer('https://altro-sito.example/richiedi.html?utm_campaign=falsa')).status,303);
  assert.equal((await conReferer(base+'/richiedi.html?utm_campaign=%3Cb%3E')).status,303);
  // Il campo del modulo vince sulla pagina di partenza.
  assert.equal((await conReferer(base+'/richiedi.html?utm_campaign=b-uk',valida({origine:'a-it'}))).status,303);
  assert.deepEqual(righe().map(x=>x.origine),['b-uk','','','a-it']);
});

test('origine nel browser: richiedi.js riempie il campo da utm_campaign della pagina o della pagina precedente del nostro sito',()=>{
  const js=readFileSync('public/richiedi.js','utf8');
  const prova=(cerca,referrer)=>{
    const campo={value:''};
    const vuoto={hidden:false,classList:{add(){}},addEventListener(){},querySelector:()=>({focus(){}})};
    const modulo={...vuoto,elements:{origine:campo},querySelectorAll:()=>[]};
    const document={referrer,getElementById:id=>id==='richiesta'?modulo:{...vuoto}};
    const window={fetch(){},FormData:function(){},URLSearchParams,location:{search:cerca,origin:base}};
    vm.runInNewContext(js,{window,document,URL,URLSearchParams});
    return campo.value;
  };
  assert.equal(prova('?utm_source=instagram&utm_campaign=A-IT',''),'a-it');
  assert.equal(prova('',base+'/servizio.html?utm_campaign=b-it'),'b-it');
  assert.equal(prova('','https://altro-sito.example/?utm_campaign=falsa'),'');
  assert.equal(prova('',''),'');
});

// Con il segreto OSPITE_IP_CHIAVE anche il contatore della richiesta del servizio usa l'impronta HMAC
// (prima provato solo su pulsante, chat e link di accesso), e il tetto orario continua a contare.
test('con OSPITE_IP_CHIAVE il contatore di /api/servizio usa l\'impronta HMAC e il tetto resta',async()=>{
  const {createHash,createHmac}=require('node:crypto');
  const chiaveIp=['chiave','-servizio-','finta'].join('');
  const ip='203.0.113.150';
  const hmac=createHmac('sha256',chiaveIp).update('servizio:'+ip).digest('hex').slice(0,32);
  const sha=createHash('sha256').update('servizio:'+ip).digest('hex').slice(0,32);
  sqlite.exec('DELETE FROM richieste_servizio');
  env.OSPITE_IP_CHIAVE=chiaveIp;
  try{
    for(let i=0;i<servizio.SERVIZIO_ORA_IP;i++)assert.equal((await invia(valida({locale:'Locale Chiave '+i}),{ip})).status,201);
    assert.equal((await invia(valida(),{ip})).status,429,'tetto orario con la chiave');
    const contatori=sqlite.prepare("SELECT chiave FROM chat_contatori WHERE chiave LIKE 'servizio-ip:%'").all().map(r=>r.chiave);
    assert.ok(contatori.some(c=>c.startsWith(`servizio-ip:${hmac}:`)),'contatore con HMAC');
    assert.ok(!contatori.some(c=>c.startsWith(`servizio-ip:${sha}:`)),'niente SHA-256 semplice');
    assert.ok(!JSON.stringify(sqlite.prepare('SELECT * FROM chat_contatori').all()).includes(ip),'IP in chiaro nei contatori');
    assert.ok(!JSON.stringify(sqlite.prepare('SELECT * FROM chat_contatori').all()).includes(chiaveIp),'la chiave non finisce nel database');
  }finally{delete env.OSPITE_IP_CHIAVE;}
});
