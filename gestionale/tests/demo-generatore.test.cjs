// Generatore di demo (strumenti/demo/genera.mjs, docs/demo.md): controllo dei dati, testi protetti,
// contrasto dei colori, pulsante di Ospite dentro, nessuna risorsa esterna. Nessuna rete.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,mkdtempSync,rmSync,existsSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');

const esempio=()=>JSON.parse(readFileSync('strumenti/demo/esempi/trattoria-del-borgo.json','utf8'));
const gen=()=>import('../strumenti/demo/genera.mjs');

test('i dati di esempio sono validi e generano una pagina completa',async()=>{
  const {controllaDati,generaDemo}=await gen();
  assert.deepEqual(controllaDati(esempio()),[]);
  const html=generaDemo(esempio());
  assert.match(html,/^<!doctype html>\n<html lang="it">/);
  assert.match(html,/<meta name="robots" content="noindex, nofollow">/);
  assert.match(html,/<title>Trattoria del Borgo · Trattoria a Borgo Esempio<\/title>/);
  assert.match(html,/dati di esempio/);
  assert.match(html,/14,00\s€/);
  for(const s of esempio().menu)for(const p of s.piatti)assert.ok(html.includes(p.nome.replace(/'/g,'&#39;')),p.nome);
  assert.equal(generaDemo(esempio()),html,'stessi dati, stessa pagina');
});

test('il pulsante di Ospite è incluso con il locale di prova',async()=>{
  const {generaDemo}=await gen();
  const html=generaDemo(esempio());
  assert.match(html,/<script src="\/ospite\.js" data-locale="0d3f5a7e-2b1c-4e8a-9f6d-5c4b3a291807" defer><\/script>/);
  assert.match(html,/data-apri-ospite/);
});

test('nessuna risorsa esterna: niente font, immagini o script da altri siti',async()=>{
  const {generaDemo}=await gen();
  const html=generaDemo(esempio());
  assert.doesNotMatch(html,/https?:\/\//);
  assert.doesNotMatch(html,/@import|<link /);
});

test('i testi dei dati non diventano HTML',async()=>{
  const {generaDemo}=await gen();
  const d=esempio();
  d.nome='<img src=x onerror=alert(1)>';d.motto='"><script>alert(2)</script>';
  d.menu[0].piatti[0].descrizione='</p><iframe src="//x">';
  const html=generaDemo(d);
  assert.doesNotMatch(html,/<img src=x|<script>alert|<iframe/);
  assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('dati sbagliati: errori leggibili, nessuna pagina',async()=>{
  const {controllaDati,generaDemo}=await gen();
  const d=esempio();
  d.slug='Trattoria Borgo!';delete d.citta;d.menu[1].piatti[0].prezzo='13';d.ospite.locale='abc';d.stile='futurista';
  d.ospite.script='https://altro.example/brutto.js';delete d.fittizio;
  const e=controllaDati(d).join('\n');
  for(const k of ['slug','citta','prezzo','ospite.locale','stile','ospite.script','fittizio'])assert.match(e,new RegExp(k.replace('.','\\.')),k);
  assert.throws(()=>generaDemo(d),/non validi/);
  assert.deepEqual(controllaDati(null),['i dati devono essere un oggetto JSON']);
});

test('colori con contrasto basso rifiutati',async()=>{
  const {controllaDati}=await gen();
  const d=esempio();
  d.colori={sfondo:'#ffffff',testo:'#888888',accento:'#ffcc00'};
  const e=controllaDati(d).join('\n');
  assert.match(e,/testo su sfondo/);
  assert.match(e,/testo bianco sull'accento/);
  assert.match(e,/accento sullo sfondo/);
});

test('riga di comando: scrive <cartella>/<slug>/index.html, esce con 1 su dati sbagliati',()=>{
  const temp=mkdtempSync(join(tmpdir(),'ospite-demo-'));
  try{
    const out=execFileSync(process.execPath,['strumenti/demo/genera.mjs','strumenti/demo/esempi/trattoria-del-borgo.json',temp],{encoding:'utf8'});
    assert.match(out,/demo scritta/);
    assert.ok(existsSync(join(temp,'trattoria-del-borgo','index.html')));
    const brutto=join(temp,'brutto.json');
    require('node:fs').writeFileSync(brutto,JSON.stringify({...esempio(),slug:'../fuori'}));
    assert.throws(()=>execFileSync(process.execPath,['strumenti/demo/genera.mjs',brutto,temp],{stdio:'pipe'}),e=>e.status===1&&/slug/.test(String(e.stderr)));
    assert.ok(!existsSync(join(temp,'..','fuori')));
  }finally{rmSync(temp,{recursive:true,force:true});}
});

// Stili della hub delle demo (docs/bozze/hub-demo/): un esempio per stile, palette sempre leggibile.
test('ogni stile genera una pagina valida dal suo esempio, con la stessa struttura',async()=>{
  const {STILI,controllaDati,generaDemo}=await gen();
  assert.deepEqual(STILI,['classico','osteria','notte','mercato']);
  const esempi={classico:'trattoria-del-borgo',osteria:'osteria-la-pergola',notte:'ristorante-ardesia',mercato:'pizzeria-forno-matto'};
  for(const stile of STILI){
    const d=JSON.parse(readFileSync('strumenti/demo/esempi/'+esempi[stile]+'.json','utf8'));
    assert.equal(d.stile,stile);assert.equal(d.fittizio,true);
    assert.deepEqual(controllaDati(d),[],stile);
    const html=generaDemo(d);
    assert.match(html,new RegExp('stile '+stile+'\\)'));
    assert.match(html,new RegExp('<body class="stile-'+stile+'">'));
    for(const id of ['titolo','t-storia','t-menu','t-contatti'])assert.equal(html.split('id="'+id+'"').length,2,stile+' '+id);
    assert.match(html,/data-apri-ospite/);
    assert.doesNotMatch(html,/https?:\/\/|@import|<link |<img /,stile);
    // Le decorazioni non si leggono ad alta voce.
    for(const m of html.matchAll(/class="(timbro|fregio|alone|filetto|bollino|tovaglia)"([^>]*)>/g))assert.match(m[2],/aria-hidden="true"/,stile+' '+m[1]);
  }
});

test('stile «notte»: fondo scuro e accento schiarito restano leggibili',async()=>{
  const {generaDemo,contrasto}=await gen();
  const d=esempio();d.stile='notte';
  for(const accento of ['#8a3b20','#1f4e8a','#5a1f6e','#0d5c3a']){
    d.colori.accento=accento;
    const html=generaDemo(d);
    const v=k=>new RegExp('--'+k+':(#[0-9a-f]{6})').exec(html)[1];
    assert.equal(v('sfondo'),d.colori.testo,'fondo scuro');
    assert.ok(contrasto(v('testo'),v('sfondo'))>=7);
    assert.ok(contrasto(v('accento'),v('sfondo'))>=6,accento+' accento sul fondo');
    assert.ok(contrasto(v('su-accento'),v('accento'))>=6,accento+' testo dei pulsanti');
    assert.ok(contrasto(v('secondario'),v('sfondo'))>=4.5);
  }
});
