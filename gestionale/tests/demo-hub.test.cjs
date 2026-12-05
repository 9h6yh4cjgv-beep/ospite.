// Hub delle demo (strumenti/demo/hub.mjs → public/demo.html) e demo pubblicate in public/demo/<slug>/.
// Nessuna rete.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync,mkdtempSync,rmSync,readdirSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');

const hub=()=>import('../strumenti/demo/hub.mjs');
const gen=()=>import('../strumenti/demo/genera.mjs');

test('public/demo.html e le demo in public/demo/ sono aggiornate rispetto ai generatori',async()=>{
  const {leggiEsempi,generaHub}=await hub();const {generaDemo}=await gen();
  const esempi=await leggiEsempi();
  assert.equal(readFileSync('public/demo.html','utf8'),generaHub(esempi),'rigenera con: node strumenti/demo/hub.mjs');
  for(const d of esempi)assert.equal(readFileSync(join('public/demo',d.slug,'index.html'),'utf8'),generaDemo(d),d.slug+': rigenera con node strumenti/demo/hub.mjs');
  // Nessuna demo pubblicata senza il suo file d'esempio.
  assert.deepEqual(readdirSync('public/demo').sort(),esempi.map(d=>d.slug).sort());
});

test('una vetrina per ogni esempio, ogni link porta a una demo che esiste, prima lo stile mercato',async()=>{
  const {leggiEsempi,generaHub}=await hub();
  const esempi=await leggiEsempi(),html=generaHub(esempi);
  const link=[...html.matchAll(/href="(\/demo\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(link.length,esempi.length);
  for(const l of link)assert.ok(existsSync(join('public',l,'index.html')),l);
  assert.equal(esempi[0].stile,'mercato');
  assert.equal((html.match(/<li class="vetrina">/g)||[]).length,esempi.length);
});

test('la hub non carica nulla da altri siti e non ha script',async()=>{
  const {leggiEsempi,generaHub}=await hub();
  const html=generaHub(await leggiEsempi());
  assert.doesNotMatch(html,/https?:\/\//);
  assert.doesNotMatch(html,/@import|<script|<link rel="stylesheet"/);
  assert.match(html,/<html lang="it">/);
  assert.match(html,/inventati/);
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
});

test('i testi degli esempi non diventano HTML nella hub e le anteprime sono nascoste ai lettori di schermo',async()=>{
  const {generaHub}=await hub();
  const d=JSON.parse(readFileSync('strumenti/demo/esempi/pizzeria-forno-matto.json','utf8'));
  d.nome='<img src=x onerror=alert(1)>';d.motto='"><script>x()</script>';
  const html=generaHub([d]);
  assert.doesNotMatch(html,/<img|<script/);
  assert.match(html,/&lt;img src=x/);
  for(const m of html.matchAll(/<div class="anteprima[^>]*>/g))assert.match(m[0],/aria-hidden="true"/);
});

test('scriviTutto scrive hub e demo in una cartella a scelta',async()=>{
  const {scriviTutto,leggiEsempi}=await hub();
  const dir=mkdtempSync(join(tmpdir(),'hub-'));
  try{
    const scritti=await scriviTutto(dir);
    assert.equal(scritti.length,(await leggiEsempi()).length+1);
    assert.ok(existsSync(join(dir,'demo.html')));
    assert.ok(existsSync(join(dir,'demo','pizzeria-forno-matto','index.html')));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('un esempio non valido ferma la hub con un errore leggibile',async()=>{
  const {leggiEsempi}=await hub();
  const dir=mkdtempSync(join(tmpdir(),'esempi-'));
  try{
    require('node:fs').writeFileSync(join(dir,'rotto.json'),JSON.stringify({slug:'Rotto'}));
    await assert.rejects(leggiEsempi(dir),/rotto\.json: dati non validi/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
