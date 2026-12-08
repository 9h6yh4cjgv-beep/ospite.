// Fine del contratto: strumenti/fine-contratto.mjs cancella tutti i dati di un locale e del suo gestore,
// e nient'altro. Database SQLite costruito dalle migrazioni; nessuna chiamata a Cloudflare. Dati fittizi.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');

const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ospite-fine-contratto-test-'));
after(()=>fs.rmSync(temp,{recursive:true,force:true}));
const strumento=path.resolve('strumenti/fine-contratto.mjs');
const carica=()=>import(require('node:url').pathToFileURL(strumento).href);

const A='aaaaaaaa-0000-4000-8000-00000000000a', B='bbbbbbbb-0000-4000-8000-00000000000b';
const VA='aaaaaaaa-1111-4000-8000-00000000000a', VB='bbbbbbbb-1111-4000-8000-00000000000b', VG='99999999-1111-4000-8000-000000000009';
function nuovoDb(){
  const db=new DatabaseSync(':memory:');
  for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'));
  const run=(sql,...v)=>db.prepare(sql).run(...v);
  const ora='2026-12-08T10:00:00.000Z', dopo='2027-01-08T10:00:00.000Z';
  for(const [id,email] of [[A,'a@example.invalid'],[B,'b@example.invalid']]){
    run('INSERT INTO managers(id,email,created) VALUES(?,?,?)',id,email,ora);
    run('INSERT INTO sessions(token_hash,manager_id,created,expires) VALUES(?,?,?,?)','s-'+id,id,ora,dopo);
    run('INSERT INTO login_links(token_hash,email,return_to,requester,created,expires) VALUES(?,?,?,?,?,?)','l-'+id,email,'/gestione','imp',ora,dopo);
  }
  for(const [v,owner] of [[VA,A],[VB,B],[VG,'demo:ginepro']]){
    run('INSERT INTO venues(id,owner,name,origin,info) VALUES(?,?,?,?,?)',v,owner,'Locale '+v.slice(0,4),'https://esempio.invalid','Info');
    for(let i=0;i<3;i++){
      const q=v.slice(0,24)+String(i).padStart(12,'0');
      run(`INSERT INTO inquiries(id,venue_id,submitted,channel,event_date,guests,contact,email,notes,status) VALUES(?,?,?,?,?,?,?,?,?,?)`,
        q,v,ora,'live','2027-01-10',2,'Cliente Finto '+i,'cliente'+i+'@example.invalid','','Da valutare');
      run('INSERT INTO activity(inquiry,changed,status,previous,manager_id) VALUES(?,?,?,?,?)',q,ora,'Da valutare',null,null);
      run('INSERT INTO activity(inquiry,changed,status,previous,manager_id) VALUES(?,?,?,?,?)',q,ora,'In lavorazione','Da valutare',owner.startsWith('demo')?A:owner);
    }
    run('INSERT INTO chat_contatori(chiave,conteggio,scade) VALUES(?,?,?)','locale:'+v+':2026-12',4,dopo);
  }
  run('INSERT INTO chat_contatori(chiave,conteggio,scade) VALUES(?,?,?)','ip:impronta:2026-12-08T10',1,dopo);
  run(`INSERT INTO richieste_servizio(id,creata,locale,citta,tipo,sito,nome,email,telefono,messaggio,informativa,stato) VALUES('r1',?,'X','Y','trattoria','','Nome Finto','r@example.invalid','','','v','nuova')`,ora);
  return db;
}
const conta=(db,sql)=>db.prepare(sql).get();
const tutte=db=>Object.fromEntries(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()
  .map(({name})=>[name,Number(db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get().n)]));

test('cancella tutto il locale A e il suo gestore, e non tocca B, Ginepro, gli altri contatori e le richieste del servizio',async()=>{
  const {sqlConteggio,sqlCancella}=await carica();
  const db=nuovoDb();
  const prima=tutte(db);
  const c=conta(db,sqlConteggio('A@Example.invalid '));
  assert.deepEqual({...c},{activity:6,chat_contatori:1,inquiries:3,venues:1,sessions:1,login_links:1,managers:1});
  db.exec(sqlCancella('a@example.invalid'));
  assert.deepEqual(Object.values({...conta(db,sqlConteggio('a@example.invalid'))}),[0,0,0,0,0,0,0]);
  const dopo=tutte(db);
  assert.deepEqual(dopo,{...prima,activity:prima.activity-6,chat_contatori:prima.chat_contatori-1,inquiries:prima.inquiries-3,venues:prima.venues-1,sessions:prima.sessions-1,login_links:prima.login_links-1,managers:prima.managers-1});
  // Nessun dato del cliente di A resta da qualche parte; B e Ginepro intatti (Ginepro tiene anche la riga col gestore A come autore).
  assert.equal(conta(db,`SELECT COUNT(*) AS n FROM inquiries WHERE venue_id='${VA}'`).n,0);
  assert.deepEqual({...conta(db,sqlConteggio('b@example.invalid'))},{activity:6,chat_contatori:1,inquiries:3,venues:1,sessions:1,login_links:1,managers:1});
  assert.equal(conta(db,`SELECT COUNT(*) AS n FROM inquiries WHERE venue_id='${VG}'`).n,3);
  assert.equal(conta(db,`SELECT COUNT(*) AS n FROM activity WHERE manager_id='${A}'`).n,3);
  assert.equal(conta(db,"SELECT COUNT(*) AS n FROM chat_contatori WHERE chiave LIKE 'ip:%'").n,1);
  // Rilanciare non fa danni e non tocca altro.
  db.exec(sqlCancella('a@example.invalid'));
  assert.deepEqual(tutte(db),dopo);
  // Un gestore che non esiste: zero righe, niente cancellato.
  db.exec(sqlCancella('nessuno@example.invalid'));
  assert.deepEqual(tutte(db),dopo);
  db.close();
});

test('ogni tabella del database è coperta oppure dichiarata non legata a un locale (una tabella nuova fa fallire il test)',async()=>{
  const {TABELLE_COPERTE,TABELLE_NON_LEGATE}=await carica();
  const db=nuovoDb();
  const nomi=Object.keys(tutte(db)).sort();
  db.close();
  assert.deepEqual(nomi,[...TABELLE_COPERTE,...TABELLE_NON_LEGATE].sort());
});

test('email non valide o con caratteri SQL rifiutate',async()=>{
  const {emailGestore,sqlCancella}=await carica();
  for(const cattiva of ["","x","a@b",null,"a'b@example.invalid","a@example.invalid'; DROP TABLE venues;--","a b@example.invalid","a@exa_mple.invalid","%@example.invalid'--"])
    assert.equal(emailGestore(cattiva),null,String(cattiva));
  assert.equal(emailGestore(' Gestore.Uno+prova@Example.Invalid '),'gestore.uno+prova@example.invalid');
  assert.throws(()=>sqlCancella("x' OR 1=1 --@example.invalid"),/non valida/);
});

test('da riga di comando scrive i file fuori dal repository e stampa i comandi wrangler; senza email esce con errore',()=>{
  const out=execFileSync(process.execPath,[strumento,'--email','a@example.invalid'],{encoding:'utf8',env:{...process.env,TMPDIR:temp}});
  const cartella=out.match(/File scritti in (\S+) /)[1];
  assert.ok(cartella.startsWith(temp),cartella);
  assert.ok(!path.resolve(cartella).startsWith(path.resolve('..')+path.sep));
  assert.match(out,/npx wrangler d1 execute ospite-gestionale --remote --file ".*conteggio\.sql"/);
  assert.match(out,/OSPITE_GESTORI_AMMESSI/);
  const db=nuovoDb();
  db.exec(fs.readFileSync(path.join(cartella,'cancella.sql'),'utf8'));
  assert.equal(conta(db,"SELECT COUNT(*) AS n FROM managers WHERE email='a@example.invalid'").n,0);
  db.close();
  let errore;
  try{execFileSync(process.execPath,[strumento],{encoding:'utf8',stdio:'pipe'});}catch(e){errore=e;}
  assert.equal(errore?.status,2);
});
