const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,readdirSync,mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
const vm=require('node:vm');
const temp=mkdtempSync(join(tmpdir(),'ospite-inquiries-'));
const archive=join(temp,'requests.sqlite');
let sqlite=new DatabaseSync(archive);
after(()=>{sqlite.close();rmSync(temp,{recursive:true,force:true});});
for (const file of readdirSync('drizzle').filter(x => x.endsWith('.sql')).sort()) {
  sqlite.exec(readFileSync('drizzle/'+file,'utf8'));
}
function prepare(sql,args=[]){
  return {bind:(...values)=>prepare(sql,values),first:()=>sqlite.prepare(sql).get(...args),run:()=>{
    const stmt=sqlite.prepare(sql);
    if(stmt.columns().length) return {results:stmt.all(...args)};
    const result=stmt.run(...args);return {meta:{changes:Number(result.changes)}};
  }};
}
const db={prepare,batch:statements=>{
  sqlite.exec('BEGIN');
  try{const rows=statements.map(s=>s.run());sqlite.exec('COMMIT');return rows;}
  catch(error){sqlite.exec('ROLLBACK');throw error;}
}};
let actor;
function importTS(file,resolve){
  const exports={};
  const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:resolve,Response,Request,crypto,URL,TextDecoder,TextEncoder,Date,Uint8Array});
  return exports;
}
const model=importTS('lib/restaurant.ts',require);
const demoEnv={DB:db,OSPITE_DEMO_OWNER_EMAIL:"owner@example.invalid"};
const fixture=importTS("lib/ginepro.ts",name=>name==="cloudflare:workers"?{env:demoEnv}:require(name));
// Invio email non configurato in questi test: l'avviso al gestore non parte (vedi tests/email.test.cjs).
const email=importTS('lib/email.ts',require);
const notifiche=importTS('lib/notifiche.ts',n=>n==='./email'?email:require(n));
// Salvataggio comune a modulo e chat (lib/richieste.ts) e chat AI (lib/chat.ts, spenta senza chiave).
const richieste=importTS('lib/richieste.ts',require);
const chat=importTS('lib/chat.ts',x=>x==='./richieste'?richieste:x==='./restaurant'?model:require(x));
const esportazione=importTS('lib/esportazione.ts',require);
const deps=name=>name.endsWith('lib/esportazione')?esportazione:name.endsWith('lib/richieste')?richieste:name.endsWith('lib/chat')?chat:name.endsWith('lib/notifiche')?notifiche:name.endsWith("lib/ginepro")?fixture:name.endsWith("guest-inbox")?{guestOrigin:"https://widget.example",widgetOrigin:()=>"https://widget.example",syncInbox:async()=>"offline"}:name==='cloudflare:workers'?{env:{DB:db}}:name.endsWith('/sessione')?{getUser:async()=>actor}:model;
const manager=importTS('app/api/locale/route.ts',deps);
const widget=importTS('app/api/widget/[key]/route.ts',deps);
const base='https://ospite.example';
function req(route,method='GET',data,origin=base){
  return new Request(base+route,{method,headers:{origin,'content-type':'application/json','x-ospite-account':actor?.userId??''},body:data?JSON.stringify(data):undefined});
}
async function setup(owner,origin) {
  actor={userId:owner};
  const res=await manager.PUT(req('/api/locale','PUT',{name:owner,origin,info:'Orari 18–22'}));
  assert.equal(res.status,200);
  return (await (await manager.GET(req('/api/locale'))).json()).venue;
}
test('two owners, anonymous venue widget, repeat delivery, metrics and activity',async()=>{
  actor=null;assert.equal((await manager.GET(req('/api/locale'))).status,401);
  const a=await setup('A','https://a.example');
  const b=await setup('B','https://b.example');
  assert.notEqual(a.id,b.id);
  const path='/api/widget/'+a.id,ctx={params:Promise.resolve({key:a.id})};
  actor=null;
  const cfg=await widget.GET(req(path,'GET',null,a.origin),ctx);
  assert.deepEqual(await cfg.json(),{name:'A',info:'Orari 18–22',chat:false,lingua:'it',privacy:''});
  assert.equal(cfg.headers.get('access-control-allow-origin'),a.origin);
  assert.equal((await widget.OPTIONS(req(path,'OPTIONS',null,a.origin),ctx)).status,204);
  assert.equal((await widget.GET(req(path,'GET',null,b.origin),ctx)).status,403);
  const lead={id:crypto.randomUUID(),contact:'Prova',email:'tester@example.invalid',eventDate:'2099-12-20',guests:25,notes:'Cena di gruppo'};
  for(const status of [201,200])assert.equal((await widget.POST(req(path,'POST',lead,a.origin),ctx)).status,status);
  actor={userId:'B'};
  const stale=req('/api/locale');stale.headers.set('x-ospite-account','A');
  assert.equal((await manager.GET(stale)).status,403);
  const second=await (await manager.GET(req('/api/locale'))).json();
  assert.equal(second.rows.length,0);assert.equal(second.stats.total,0);
  const move={id:lead.id,previous:'Da valutare',status:'Confermata'};
  assert.equal((await manager.PATCH(req('/api/locale','PATCH',move))).status,409);
  actor={userId:'A'};
  const first=await (await manager.GET(req('/api/locale?days=7'))).json();
  assert.deepEqual(first.stats,{total:1,open:1,confirmed:0});assert.equal(first.rows[0].guests,25);
  assert.equal(first.history.length,1);
  assert.equal((await manager.PATCH(req('/api/locale','PATCH',move))).status,200);
  assert.equal((await manager.PATCH(req('/api/locale','PATCH',move))).status,409);
  const updated=await (await manager.GET(req('/api/locale?days=all'))).json();
  assert.deepEqual(updated.stats,{total:1,open:0,confirmed:1});
  assert.deepEqual(updated.history.map(r=>r.status),['Confermata','Da valutare']);
  assert.equal((await manager.PUT(req('/api/locale','PUT',{name:'A',origin:'bad',info:''}))).status,400);
});

test('venues reopen their own requests, with test and legacy figures separate from live figures', async () => {
  const a = await setup('Ristorante Uno','https://uno.example');
  const b = await setup('Ristorante Due','https://due.example');
  const sample = {contact:'Gruppo di prova',email:'example@example.invalid',eventDate:'2099-12-20',guests:25,notes:'Cena catering'};
  async function submit(venue, origin, mode='') {
    actor=null;
    const lead={...sample,id:crypto.randomUUID()};
    const path='/api/widget/'+venue.id+mode;
    const ctx={params:Promise.resolve({key:venue.id})};
    for(const status of [201,200]){
      const response=await widget.POST(req(path,'POST',lead,origin),ctx);
      assert.equal(response.status,status);
    }
    return lead.id;
  }
  async function report(owner,channel){
    actor={userId:owner};
    return (await manager.GET(req('/api/locale?days=all&channel='+channel))).json();
  }
  const externalLive=await submit(a,a.origin);
  const preview=await submit(a,base);
  const externalTest=await submit(a,a.origin,'?test=1');
  const secondLive=await submit(b,b.origin);
  // Version 4 records have neither an attributed origin nor a known channel.
  const legacy=crypto.randomUUID();
  sqlite.prepare("INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status) VALUES(?,?,?,?,?,?,?,?,?)")
    .run(legacy,a.id,new Date().toISOString(),sample.eventDate,25,sample.contact,sample.email,'','Da valutare');
  sqlite.close();
  sqlite=new DatabaseSync(archive);
  let live=await report('Ristorante Uno','live');
  assert.deepEqual(live.rows.map(r=>r.id),[externalLive]);
  assert.deepEqual(live.stats,{total:1,open:1,confirmed:0});
  const testReport=await report('Ristorante Uno','test');
  assert.deepEqual(new Set(testReport.rows.map(r=>r.id)),new Set([preview,externalTest]));
  assert.equal(testReport.rows.find(r=>r.id===externalTest).submitted_origin,a.origin);
  assert.equal(testReport.rows.find(r=>r.id===preview).submitted_origin,base);
  assert.equal(testReport.history.length,2);
  const patched=await manager.PATCH(req('/api/locale','PATCH',{id:externalTest,status:'Confermata',previous:'Da valutare'}));
  assert.equal(patched.status,200);
  assert.equal((await report('Ristorante Due','test')).stats.total,0);
  assert.deepEqual((await report('Ristorante Due','live')).rows.map(r=>r.id),[secondLive]);
  live=await report('Ristorante Uno','live');
  assert.deepEqual(live.stats,{total:1,open:1,confirmed:0});
  assert.equal(live.history.length,1);
  const reopened=await report('Ristorante Uno','test');
  assert.deepEqual(reopened.stats,{total:2,open:1,confirmed:1});
  assert.equal(reopened.history.length,3);
  assert.deepEqual((await report('Ristorante Uno','legacy')).rows.map(r=>r.id),[legacy]);
});

test('confirmed bookings follow their event date, venue and channel independently of the intake list',async()=>{
  const a=await setup('Agenda A','https://agenda-a.example');
  const b=await setup('Agenda B','https://agenda-b.example');
  const display='2027-01-10';
  function sample(venue,channel,status,guests,day=display){
    const id=crypto.randomUUID();
    sqlite.prepare("INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status,channel) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(id,venue.id,'2025-01-01T00:00:00Z',day,guests,'Gruppo di prova','example@example.invalid','nota riservata',status,channel);
    return id;
  }
  for(let i=0;i<30;i++)sample(a,'live','Confermata',2);
  const last=sample(a,'live','Confermata',5);
  sample(a,'test','Confermata',10);
  sample(a,'live','Da valutare',15);
  sample(a,'live','Archiviata',18);
  sample(a,'live','Confermata',7,'2027-02-01');
  sample(b,'live','Confermata',8);
  const agenda=(channel,offset=0)=>manager.GET(req('/api/locale?agenda='+display+'&channel='+channel+'&offset='+offset)).then(r=>r.json());
  actor=null;assert.equal((await manager.GET(req('/api/locale?agenda='+display))).status,401);
  actor={userId:'Agenda A'};
  const stale=req('/api/locale?agenda='+display);stale.headers.set('x-ospite-account','Agenda B');
  assert.equal((await manager.GET(stale)).status,403);
  assert.equal((await manager.GET(req('/api/locale?agenda=2027-02-30'))).status,400);
  const data=await agenda('live');
  assert.deepEqual(data.days,[{day:display,bookings:31,guests:65}]);
  assert.equal(data.bookings.length,30);
  const pageTwo=await agenda('live',30);
  assert.equal(pageTwo.bookings.length,1);
  assert.equal(new Set([...data.bookings,...pageTwo.bookings].map(x=>x.id)).size,31);
  assert.deepEqual((await agenda('test')).days,[{day:display,bookings:1,guests:10}]);
  await manager.PATCH(req('/api/locale','PATCH',{id:last,previous:'Confermata',status:'Archiviata'}));
  assert.deepEqual((await agenda('live')).days,[{day:display,bookings:30,guests:60}]);
  assert.equal(a.calendar_export,0);
  const toggle=enabled=>manager.PATCH(req('/api/locale','PATCH',{service:'calendar-export',enabled}));
  assert.equal((await toggle(true)).status,200);
  sqlite.close();sqlite=new DatabaseSync(archive);
  let panel=await (await manager.GET(req('/api/locale'))).json();
  assert.equal(panel.venue.calendar_export,1);
  actor={userId:'Agenda B'};
  panel=await (await manager.GET(req('/api/locale'))).json();
  assert.equal(panel.venue.calendar_export,0);
  assert.deepEqual((await agenda('live')).days,[{day:display,bookings:1,guests:8}]);
  actor={userId:'Agenda A'};assert.equal((await toggle(false)).status,200);
  assert.equal((await (await manager.GET(req('/api/locale'))).json()).venue.calendar_export,0);
});
test('ICS uses a stable ID, local calendar date and minimal content even across year-end',()=>{
  const {calendarFile}=importTS('lib/booking-calendar.ts',require);
  const booking={id:'9fab178e-5b33-4b3e-9143-af9b0242e2d5',event_date:'2026-12-31',contact:'Nome di prova',guests:25,email:'not-for-export@example.invalid'};
  const file=calendarFile(booking,'test',new Date('2026-11-28T09:00:00Z'));
  const fields=file.split('\r\n');
  assert.ok(fields.includes('DTSTART;VALUE=DATE:20261231'));
  assert.ok(fields.includes('DTEND;VALUE=DATE:20270101'));
  assert.ok(fields.includes('DTSTAMP:20261128T090000Z'));
  assert.ok(fields.includes('UID:'+booking.id+'@ospite'));
  assert.ok(fields.includes('SUMMARY:PROVA - Ospite - 25 ospiti'));
  assert.ok(fields.includes('END:VCALENDAR'));
  assert.ok(!file.includes(booking.contact)&&!file.includes(booking.email));
  assert.ok(calendarFile(booking,'live').includes('SUMMARY:Ospite - 25 ospiti'));
});

test('the direct widget scopes each receipt to its venue and recognises pre-migration records',async()=>{
 const first=await setup('Direct A','https://direct-a.example'),second=await setup('Direct B','https://direct-b.example');
 const id=crypto.randomUUID(),lead={id,eventDate:'2099-12-21',contact:'Demo',email:'example@example.invalid',guests:25,notes:''};
 async function send(v,data,status){
  const path='/api/widget/'+v.id+'?test=1';
  const response=await widget.POST(req(path,'POST',data,v.origin),{params:Promise.resolve({key:v.id})});
  assert.equal(response.status,status);return (await response.json()).reference;
 }
 const a=await send(first,lead,201);
 sqlite.prepare('UPDATE inquiries SET direct_receipt=NULL WHERE id=?').run(a);
 const b=await send(second,lead,201);
 assert.notEqual(a,b);assert.equal(a,id);
 assert.equal(await send(first,lead,200),a);assert.equal(await send(second,lead,200),b);
 await send(second,{...lead,guests:12},429);
 for(const ref of [a,b])assert.equal(sqlite.prepare('SELECT count(*) AS n FROM activity WHERE inquiry=?').get(ref).n,1);
});

test('exact receipt retrieval crosses list pages and dates but respects the selected venue and channel',async()=>{
  const a=await setup('Lookup A','https://lookup-a.example');
  const b=await setup('Lookup B','https://lookup-b.example');
  const target=crypto.randomUUID(),old='2025-01-03T08:30:00Z',now=new Date().toISOString();
  function add(id,venue,submitted,channel,name){
    sqlite.prepare("INSERT INTO inquiries(id,venue_id,submitted,event_date,guests,contact,email,notes,status,channel) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(id,venue.id,submitted,'2099-12-12',25,name,'demo@example.invalid','25 × €45','Da valutare',channel);
    sqlite.prepare("INSERT INTO activity(inquiry,changed,status) VALUES(?,?,'Da valutare')").run(id,submitted);
  }
  add(target,a,old,'test','Gruppo Alfa');
  for(let n=0;n<35;n++)add(crypto.randomUUID(),a,now,'test','Altro gruppo');
  add(crypto.randomUUID(),b,now,'test','Gruppo Beta');
  actor={userId:'Lookup A'};
  async function get(query){
    const res=await manager.GET(req('/api/locale?'+query));assert.equal(res.status,200);return res.json();
  }
  const ordinary=await get('days=all&channel=test');
  assert.equal(ordinary.rows.length,30);assert.ok(!ordinary.rows.some(x=>x.id===target));
  const query='channel=test&days=7&offset=30&reference='+target.toUpperCase();
  const found=await get(query);
  assert.deepEqual(found.stats,{total:35,open:35,confirmed:0});
  assert.equal(found.reference,target);assert.equal(found.period,'7');
  assert.deepEqual(found.rows.map(x=>[x.id,x.guests]),[[target,25]]);
  assert.deepEqual(found.history.map(x=>x.contact),['Gruppo Alfa']);
  const patch=await manager.PATCH(req('/api/locale','PATCH',{id:target,previous:'Da valutare',status:'Confermata'}));
  assert.equal(patch.status,200);
  sqlite.close();sqlite=new DatabaseSync(archive);
  const reopened=await get(query);
  assert.deepEqual(reopened.history.map(x=>x.status),['Confermata','Da valutare']);
  assert.equal(reopened.rows[0].status,'Confermata');
  assert.deepEqual(reopened.stats,found.stats);
  const live=await get('channel=live&reference='+target);
  assert.deepEqual([live.rows,live.history],[[],[]]);
  actor={userId:'Lookup B'};
  const other=await get(query);assert.deepEqual([other.rows,other.history],[[],[]]);
  assert.deepEqual(other.stats,{total:1,open:1,confirmed:0});
  const bad=await manager.GET(req('/api/locale?reference=invalid'));assert.equal(bad.status,400);
  actor=null;assert.equal((await manager.GET(req('/api/locale?'+query))).status,401);
});

test('Ginepro is a fixed test workspace with separate human and expiring service access',async()=>{
  const path='/api/locale?prova=ginepro&channel=test';
  actor=null;
  assert.equal((await manager.GET(req(path))).status,401);
  actor={userId:'Other person',email:'other@example.invalid'};
  assert.equal((await manager.GET(req(path))).status,403);
  actor={userId:'Pilot owner',email:'OWNER@example.invalid'};
  const demo=await (await manager.GET(req(path))).json();
  assert.equal(demo.venue.id,fixture.ginepro.id);
  assert.equal((await (await manager.GET(req('/api/locale'))).json()).venue,null);
  assert.equal((await manager.PUT(req(path,'PUT',{name:'Edited'}))).status,405);
  const liveVenue=await setup('Real workspace','https://other.example');
  actor=null;
  const token=require('node:crypto').randomBytes(32).toString('hex');
  const hash=require('node:crypto').createHash('sha256').update(token).digest('hex');
  const probe=p=>new Request(base+p,{headers:{'X-Ospite-Demo-Run':token}});
  demoEnv.OSPITE_DEMO_RUN=(Date.now()+60000)+'.'+hash;
  assert.equal((await (await manager.GET(probe(path))).json()).venue.id,demo.venue.id);
  assert.notEqual(demo.venue.id,liveVenue.id);
  assert.equal((await manager.GET(probe('/api/locale'))).status,401);
  demoEnv.OSPITE_DEMO_RUN=(Date.now()-1000)+'.'+hash;
  assert.equal((await manager.GET(probe(path))).status,401);
});

// Informativa privacy del locale (migrazione 0011): il gestore indica la pagina, il pulsante la mostra ai clienti (art. 13 GDPR).
test('privacy notice link: HTTPS only, cleared when empty, shown only by its own venue widget',async()=>{
  const a=await setup('Privacy A','https://privacy-a.example');
  const b=await setup('Privacy B','https://privacy-b.example');
  assert.equal(a.privacy,'');
  const salva=async(owner,origin,privacy)=>{actor={userId:owner};return manager.PUT(req('/api/locale','PUT',{name:owner,origin,info:'',privacy}));};
  const pulsante=async(v,origin)=>{actor=null;return (await widget.GET(req('/api/widget/'+v.id,'GET',null,origin),{params:Promise.resolve({key:v.id})})).json();};
  assert.equal((await salva('Privacy A','https://privacy-a.example','  https://privacy-a.example/privacy?lang=it  ')).status,200);
  actor={userId:'Privacy A'};
  assert.equal((await (await manager.GET(req('/api/locale'))).json()).venue.privacy,'https://privacy-a.example/privacy?lang=it');
  assert.equal((await pulsante(a,'https://privacy-a.example')).privacy,'https://privacy-a.example/privacy?lang=it');
  // Un altro locale non vede l'indirizzo di A e il suo pulsante resta senza link.
  assert.equal((await pulsante(b,'https://privacy-b.example')).privacy,'');
  // Indirizzi rifiutati: niente javascript:, data:, http:, credenziali, testo libero o indirizzi troppo lunghi. Il valore salvato resta.
  for(const cattivo of ['javascript:alert(1)','data:text/html,ciao','http://privacy-a.example/privacy','https://utente:pw@privacy-a.example/privacy','privacy-a.example/privacy','https://localhost/privacy','https://privacy-a.example/'+'x'.repeat(500),42]){
    const res=await salva('Privacy A','https://privacy-a.example',cattivo);
    assert.equal(res.status,400,String(cattivo));
  }
  assert.equal((await pulsante(a,'https://privacy-a.example')).privacy,'https://privacy-a.example/privacy?lang=it');
  // Campo assente (vecchio pannello) o vuoto: nessun link.
  actor={userId:'Privacy A'};
  assert.equal((await manager.PUT(req('/api/locale','PUT',{name:'Privacy A',origin:'https://privacy-a.example',info:''}))).status,200);
  assert.equal((await pulsante(a,'https://privacy-a.example')).privacy,'');
  assert.equal((await salva('Privacy A','https://privacy-a.example','https://privacy-a.example/p')).status,200);
  assert.equal((await salva('Privacy A','https://privacy-a.example','   ')).status,200);
  assert.equal((await pulsante(a,'https://privacy-a.example')).privacy,'');
  // Un valore non valido finito nel database per altre vie (es. a mano) non arriva al pulsante.
  sqlite.prepare('UPDATE venues SET privacy=? WHERE id=?').run('javascript:alert(1)',a.id);
  assert.equal((await pulsante(a,'https://privacy-a.example')).privacy,'');
  actor=null;
});
