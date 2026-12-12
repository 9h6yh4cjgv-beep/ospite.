// Flusso «ci chiedono il servizio» (strumenti/vendita/risposta.mjs, docs/bozze/flusso-ci-chiedono.md):
// dalla richiesta del modulo a demo + email in bozza. Nessuna rete, nessun invio.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,mkdtempSync,rmSync,readdirSync,existsSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {execFileSync,spawnSync}=require('node:child_process');

const richiesta=()=>JSON.parse(readFileSync('strumenti/vendita/esempi/richiesta-esempio.json','utf8'));
const listino=()=>JSON.parse(readFileSync('strumenti/vendita/esempi/listino-esempio.json','utf8'));
const mod=()=>import('../strumenti/vendita/risposta.mjs');
const BASE='https://ospite.example';

test('dalla richiesta d\'esempio nascono una demo valida e un\'email in bozza',async()=>{
  const {preparaRisposta}=await mod();
  const {controllaDati}=await import('../strumenti/demo/genera.mjs');
  const r=preparaRisposta(richiesta(),{base:BASE});
  assert.equal(r.ok,true,JSON.stringify(r.errori));
  assert.deepEqual(controllaDati(r.dati),[]);
  assert.equal(r.dati.fittizio,true,'la demo ha sempre piatti e prezzi di esempio');
  assert.equal(r.dati.stile,'osteria','trattoria → stile osteria');
  assert.equal(r.dati.per_locale,true);
  assert.match(r.demoHtml,/Demo preparata da Ospite per questo locale: testi, piatti e prezzi sono di esempio/);
  assert.doesNotMatch(r.demoHtml,/locale, piatti e prezzi sono inventati|locale di esempio/,'il locale è vero: l\'avviso non deve dire che è inventato');
  assert.match(r.demoHtml,/noindex/);
  assert.equal(r.email.a,'mario.rossi@example.com');
  assert.ok(r.email.testo.includes(r.email.demo));
  assert.ok(r.email.html.includes(r.email.demo));
  assert.match(r.email.testo,/^Buongiorno Mario,/);
  assert.match(r.email.testo,/privacy\.html/);
  assert.match(r.email.testo,/no grazie/);
  assert.equal(preparaRisposta(richiesta(),{base:BASE}).email.testo,r.email.testo,'stessa richiesta, stessa bozza');
});

test('senza listino deciso l\'email non è pronta: il prezzo resta un segnaposto',async()=>{
  const {preparaRisposta}=await mod();
  const senza=preparaRisposta({...richiesta(),messaggio:''},{base:BASE});
  assert.deepEqual(senza.email.segnaposto.length,1);
  assert.match(senza.email.segnaposto[0],/listino/);
  assert.doesNotMatch(senza.email.testo,/€/,'nessuna cifra inventata');
  assert.match(senza.promemoria,/Pronta da inviare: \*\*no\*\*/);
  const con=preparaRisposta({...richiesta(),messaggio:''},{base:BASE,listino:listino()});
  assert.deepEqual(con.email.segnaposto,[]);
  assert.match(con.email.testo,/99\s€/);
  assert.match(con.email.testo,/29\s€ al mese \(IVA esclusa\)/);
  assert.match(con.promemoria,/Pronta da inviare: sì/);
});

test('un messaggio nel modulo chiede una risposta scritta a mano',async()=>{
  const {preparaRisposta}=await mod();
  const r=preparaRisposta(richiesta(),{base:BASE,listino:listino()});
  assert.equal(r.email.segnaposto.length,1);
  assert.match(r.email.segnaposto[0],/risposta a questa domanda/);
  assert.match(r.email.testo,/WhatsApp/);
});

test('l\'indirizzo della demo non si ricava dal nome del locale',async()=>{
  const {slugDemo,suffisso}=await mod();
  const a=richiesta(),b={...richiesta(),id:'00000000-0000-4000-8000-000000000001'};
  assert.match(slugDemo(a),/^trattoria-esempio-da-gino-[0-9a-f]{8}$/);
  assert.notEqual(slugDemo(a),slugDemo(b));
  assert.equal(slugDemo(a),slugDemo(richiesta()));
  assert.ok(!a.id.replace(/-/g,'').includes(suffisso(a.id)),'il suffisso non è un pezzo del riferimento');
  assert.equal(slugDemo({...a,locale:'Città & Caffè «Ò»'}).split('-').slice(0,-1).join('-'),'citta-caffe-o');
});

test('i testi della richiesta non diventano HTML nell\'email',async()=>{
  const {preparaRisposta}=await mod();
  const r=preparaRisposta({...richiesta(),locale:'<b>Osteria</b> "X"',nome:'<img src=x onerror=alert(1)>',messaggio:'<script>alert(1)</script>'},{base:BASE});
  assert.equal(r.ok,true,JSON.stringify(r.errori));
  assert.doesNotMatch(r.email.html,/<script>|<img|<b>Osteria/);
  assert.match(r.email.html,/&lt;b&gt;Osteria/);
  assert.doesNotMatch(r.demoHtml,/<b>Osteria/);
});

test('un tipo di locale per modello e ognuno produce una demo valida; senza sito si offre la pagina',async()=>{
  const {preparaRisposta}=await mod();
  const {TIPI_LOCALE}=await import('../strumenti/sito/sito.mjs');
  for(const tipo of TIPI_LOCALE){
    const r=preparaRisposta({...richiesta(),tipo,sito:''},{base:BASE});
    assert.equal(r.ok,true,tipo+': '+JSON.stringify(r.errori));
    assert.match(r.email.testo,/una pagina semplice per il vostro locale/);
  }
});

test('per_locale vale solo con fittizio true',async()=>{
  const {controllaDati}=await import('../strumenti/demo/genera.mjs');
  const {preparaRisposta}=await mod();
  const d=preparaRisposta(richiesta(),{base:BASE}).dati;
  assert.match(controllaDati({...d,fittizio:false}).join(),/per_locale/);
  assert.match(controllaDati({...d,per_locale:'si'}).join(),/per_locale/);
});

test('dati sbagliati: errori leggibili e nessuna bozza',async()=>{
  const {preparaRisposta}=await mod();
  const r=preparaRisposta({...richiesta(),email:'non-una-email',tipo:'Discoteca'},{base:'http://insicuro.example',localeProva:'x',listino:{attivazione:-1,canoni:[],iva:'boh'}});
  assert.equal(r.ok,false);
  const t=r.errori.join('\n');
  for(const atteso of [/email/,/tipo/,/base/,/locale-prova/,/listino: attivazione/,/listino: canoni/,/listino: iva/])assert.match(t,atteso);
  assert.equal(preparaRisposta(null,{base:BASE}).ok,false);
});

test('riga di comando: scrive la bozza fuori dal repository e non pubblica senza --pubblica',()=>{
  const dir=mkdtempSync(join(tmpdir(),'vendita-'));
  try{
    const out=execFileSync(process.execPath,['strumenti/vendita/risposta.mjs','strumenti/vendita/esempi/richiesta-esempio.json','--base',BASE,'--uscita',dir],{encoding:'utf8'});
    assert.match(out,/NON pronta da inviare/);
    const [slug]=readdirSync(dir);
    assert.deepEqual(readdirSync(join(dir,slug)).sort(),['PROMEMORIA.md','dati-demo.json','demo.html','email.html','email.txt']);
    assert.match(readFileSync(join(dir,slug,'email.txt'),'utf8'),/^A: mario\.rossi@example\.com\nOggetto: /);
    assert.ok(!existsSync(join('public/p',slug)),'senza --pubblica la demo non va in public/');
    const errato=spawnSync(process.execPath,['strumenti/vendita/risposta.mjs','strumenti/vendita/esempi/richiesta-esempio.json'],{encoding:'utf8'});
    assert.equal(errato.status,1);
    assert.match(errato.stderr,/base/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('le bozze e le demo dei locali sono escluse da git',()=>{
  const gi=readFileSync('.gitignore','utf8');
  assert.match(gi,/^\/outputs\/$/m);
  assert.match(gi,/^\/public\/p\/$/m);
});

test('il codice del flusso non invia nulla: nessuna chiamata di rete né fornitore email',()=>{
  const src=readFileSync('strumenti/vendita/risposta.mjs','utf8');
  assert.doesNotMatch(src,/\bfetch\(|node:https?|node:net|inviaEmail|lib\/email/);
});
