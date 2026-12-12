const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {DatabaseSync}=require('node:sqlite');
const ts=require('typescript');
function load(file,imports,extra={}){
 const exports={};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{exports,require:n=>imports[n]||require(n),Date,URL,Request,Response,TextDecoder,TextEncoder,Uint8Array,crypto,AbortSignal,...extra});
 return exports;
}
function database(root='.',fileName=':memory:'){
 const sql=new DatabaseSync(fileName);
 const migrations=path.join(root,'drizzle');
 if(!sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='venues'").get()){
  for(const file of fs.readdirSync(migrations).filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync(path.join(migrations,file),'utf8'));
 }
 const prepare=(text,args=[])=>({bind:(...a)=>prepare(text,a),run(){
  const st=sql.prepare(text);
  return st.columns().length?{results:st.all(...args)}:{meta:{changes:Number(st.run(...args).changes)}};
 },first:()=>sql.prepare(text).get(...args)});
 return {sql,binding:{prepare,batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}}};
}
test('a lost acknowledgement retries the same delivery without changing its status or recording it twice',async()=>{
 const {sql,binding}=database();
 try{
  const venue={id:crypto.randomUUID(),name:'Locale A',origin:'https://a.example',info:'',revision:1};
  sql.prepare('INSERT INTO venues(id,owner,name,origin,info) VALUES(?,?,?,?,?)').run(venue.id,'Account A',venue.name,venue.origin,'');
  const row={id:crypto.randomUUID(),origin:venue.origin,channel:'test',submitted:new Date().toISOString(),
   payload:JSON.stringify({eventDate:'2027-01-05',contact:'Demo',email:'demo@example.invalid',guests:25,notes:'25 × €45 = €1.125'})};
  let deliveries=[row],attempts=0;
  const server=load('lib/guest-inbox.ts',{'cloudflare:workers':{env:{DB:binding,OSPITE_EXCHANGE_KEY:'local-test',OSPITE_INGRESS_URL:'https://ingresso.example/'}}},{fetch:async(url,options)=>{
   assert.equal(new URL(url).pathname,'/api/exchange/'+venue.id);
   assert.equal(options.headers.Authorization,'Bearer local-test');
   const body=JSON.parse(options.body);
   if(!body.ids)return Response.json({rows:deliveries});
   assert.deepEqual(body.ids,[row.id]);
   if(++attempts===1)throw Error('Lost acknowledgement');
   deliveries=[];return Response.json({ok:true});
  }});
  assert.equal(await server.syncInbox(venue),'offline');
  sql.prepare("UPDATE inquiries SET status='In lavorazione' WHERE id=?").run(row.id);
  assert.equal(await server.syncInbox(venue),'ready');
  assert.equal(await server.syncInbox(venue),'ready');
  const saved=sql.prepare('SELECT venue_id,channel,status,guests FROM inquiries').all();
  assert.equal(saved.length,1);assert.equal(saved[0].venue_id,venue.id);assert.equal(saved[0].status,'In lavorazione');
  assert.equal(saved[0].guests,25);assert.equal(saved[0].channel,'test');
  assert.equal(sql.prepare('SELECT count(*) AS n FROM activity').get().n,1);
 }finally{sql.close();}
});

// Set OSPITE_INGRESS_CHECKOUT to the public service checkout to run both released routes locally.
const ingressRoot=process.env.OSPITE_INGRESS_CHECKOUT;
test('two venues receive one enquiry each and preserve their references after retry and restart', {skip:!ingressRoot}, async()=>{
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ospite-pilot-'));
 const privateFile=path.join(tmp,'manager.sqlite');
 const ingress=database(ingressRoot),secret='synthetic-exchange-key';
 let manager=database('.',privateFile);
 try{
  const shared=load(path.join(ingressRoot,'lib/restaurant.ts'),{});
  const publicDeps={'cloudflare:workers':{env:{DB:ingress.binding,OSPITE_EXCHANGE_KEY:secret}},'../../../../lib/restaurant':shared};
  const widget=load(path.join(ingressRoot,'app/api/widget/[key]/route.ts'),publicDeps);
  const exchange=load(path.join(ingressRoot,'app/api/exchange/[key]/route.ts'),publicDeps);
  let actor;
  const getManager=()=>{
   const binding={'cloudflare:workers':{env:{DB:manager.binding,OSPITE_EXCHANGE_KEY:secret,OSPITE_INGRESS_URL:'https://ingresso.example'}}};
   const inbox=load('lib/guest-inbox.ts',binding,{fetch:(url,options)=>{
    const key=new URL(url).pathname.split('/').pop();
    return exchange.POST(new Request(url,options),{params:Promise.resolve({key})});
   }});
   return load('app/api/locale/route.ts',{...binding,'../../../lib/ginepro':load('lib/ginepro.ts',binding),'../../../lib/guest-inbox':inbox,
    '../../../lib/restaurant':load('lib/restaurant.ts',{}),'../../../lib/esportazione':load('lib/esportazione.ts',{}),'../../sessione':{getUser:async()=>({userId:actor})}});
  };
  let desk=getManager();
  async function panel(account,query='channel=test',method='GET',body){
   actor=account;
   const req=new Request('https://desk.example/api/locale?'+query,{method,headers:{origin:'https://desk.example','content-type':'application/json','x-ospite-account':actor},body:body&&JSON.stringify(body)});
   const res=await desk[method](req);assert.equal(res.status,200);return res.json();
  }
  const a='Test A',b='Test B',day='2099-12-12';
  async function setup(owner,origin){
   await panel(owner,'','PUT',{name:owner,origin,info:'Synthetic venue'});
   const data=await panel(owner);assert.deepEqual(data.stats,{total:0,open:0,confirmed:0});return data.venue;
  }
  const va=await setup(a,'https://a.example'),vb=await setup(b,'https://b.example');
  const receipt=crypto.randomUUID();
  async function send(venue,guests,status){
   const req=new Request('https://widget.example/api/widget/'+venue.id+'?test=1',{method:'POST',headers:{origin:venue.origin,'content-type':'application/json'},
    body:JSON.stringify({id:receipt,contact:'Gruppo prova',email:'test@example.invalid',eventDate:day,guests,notes:'Test only'})});
   const res=await widget.POST(req,{params:Promise.resolve({key:venue.id})});assert.equal(res.status,status);return (await res.json()).reference;
  }
  const first=await send(va,25,201),second=await send(vb,8,201);
  assert.ok(first&&second);assert.notEqual(first,second);assert.equal(await send(va,25,200),first);
  let report=await panel(a);assert.deepEqual(report.rows.map(x=>x.id),[first]);assert.equal(report.history.length,1);
  assert.deepEqual(report.stats,{total:1,open:1,confirmed:0});
  assert.equal(await send(va,25,200),first); // Previously acknowledged.
  for(const [previous,status] of [['Da valutare','In lavorazione'],['In lavorazione','Confermata']]){
   await panel(a,'','PATCH',{id:first,previous,status});
  }
  manager.sql.close();manager=database('.',privateFile);desk=getManager();
  report=await panel(a);assert.deepEqual(report.stats,{total:1,open:0,confirmed:1});
  assert.deepEqual(report.rows.map(x=>x.id),[first]);assert.deepEqual(report.history.map(x=>x.status),['Confermata','In lavorazione','Da valutare']);
  assert.deepEqual((await panel(a,'channel=test&agenda='+day)).days,[{day,bookings:1,guests:25}]);
  const other=await panel(b);assert.deepEqual(other.rows.map(x=>[x.id,x.guests]),[[second,8]]);assert.equal(other.history.length,1);
  assert.deepEqual(other.stats,{total:1,open:1,confirmed:0});
  assert.deepEqual((await panel(b,'channel=test&agenda='+day)).days,[]);
  for(const who of [a,b])assert.deepEqual((await panel(who,'channel=live')).stats,{total:0,open:0,confirmed:0});
  assert.equal(ingress.sql.prepare('SELECT count(*) AS n FROM inbox WHERE payload IS NOT NULL').get().n,0);
 }finally{manager.sql.close();ingress.sql.close();fs.rmSync(tmp,{recursive:true,force:true});}
});
