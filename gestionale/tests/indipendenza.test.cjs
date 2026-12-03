// Controlli aggiunti nella copia `gestionale/`: niente più parti di ChatGPT Sites
// (hosting, plugin di build, connettori, indirizzi *.chatgpt.site) e indirizzi da configurazione.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ts=require('typescript');
function load(file,imports,extra={}){
 const exports={};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(code,{exports,require:n=>imports[n]||require(n),Date,URL,Request,Response,TextDecoder,TextEncoder,Uint8Array,crypto,AbortSignal,...extra});
 return exports;
}
function files(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  if(['node_modules','dist','.wrangler','.vinext','.next'].includes(e.name))return [];
  const p=path.join(dir,e.name);return e.isDirectory()?files(p):[p];
 });
}
test('nessun riferimento a hosting, plugin, connettori o indirizzi di ChatGPT Sites',()=>{
 assert.ok(!fs.existsSync('.openai'),'la cartella .openai non deve esserci');
 assert.ok(!fs.existsSync('scripts'),'gli script di build di Sites non devono esserci');
 const vietati=[/chatgpt\.site/,/\.openai\/hosting/,/connector-(context|contract|preview)/,/sites-vite-plugin/,/execution-profile/];
 const testo=/\.(ts|tsx|mts|js|mjs|cjs|json|jsonc|html|css)$/;
 for(const f of files('.').filter(f=>testo.test(f)&&!f.endsWith('package-lock.json')&&!f.startsWith('tests')))
  for(const re of vietati)assert.ok(!re.test(fs.readFileSync(f,'utf8')),f+' contiene '+re);
});
test('l\'ingresso separato si configura da variabile; senza variabile il sito è unico e lo scambio resta spento',async()=>{
 let chiamate=0;
 const venue={id:crypto.randomUUID(),name:'A',origin:'https://a.example',info:'',revision:1};
 const spento=load('lib/guest-inbox.ts',{'cloudflare:workers':{env:{DB:{},OSPITE_EXCHANGE_KEY:'k'}}},{fetch:async()=>{chiamate++;throw Error('non deve chiamare');}});
 assert.equal(spento.guestOrigin,'');
 assert.equal(await spento.syncInbox(venue),'direct');
 assert.equal(chiamate,0);
 const acceso=load('lib/guest-inbox.ts',{'cloudflare:workers':{env:{DB:{},OSPITE_EXCHANGE_KEY:'k',OSPITE_INGRESS_URL:' https://ingresso.example// '}}},{fetch:async(url)=>{chiamate++;assert.equal(url,'https://ingresso.example/api/exchange/'+venue.id);return Response.json({rows:[]});}});
 assert.equal(acceso.guestOrigin,'https://ingresso.example');
 assert.equal(await acceso.syncInbox(venue),'ready');
 assert.equal(chiamate,1);
});
test('il sito di Ginepro viene dalla configurazione, con un dominio che non risponde come ripiego',()=>{
 const senza=load('lib/ginepro.ts',{'cloudflare:workers':{env:{}}});
 assert.equal(senza.ginepro.origin,'https://ginepro.example.invalid');
 const con=load('lib/ginepro.ts',{'cloudflare:workers':{env:{OSPITE_DEMO_SITE_URL:'https://ginepro.example/'}}});
 assert.equal(con.ginepro.origin,'https://ginepro.example');
});
test('wrangler.jsonc dichiara il database DB con le migrazioni e nessun segreto',()=>{
 const raw=fs.readFileSync('wrangler.jsonc','utf8');
 const conf=JSON.parse(raw.replace(/^\s*\/\/.*$/gm,'').replace(/\s\/\/[^"\n]*$/gm,''));
 assert.equal(conf.main,'./worker/index.ts');
 assert.deepEqual(conf.d1_databases.map(d=>[d.binding,d.migrations_dir]),[['DB','drizzle']]);
 for(const nome of ['OSPITE_EXCHANGE_KEY','OSPITE_DEMO_OWNER_EMAIL','OSPITE_DEMO_RUN'])assert.ok(!(nome in (conf.vars||{})),nome+' è un segreto');
 const esempio=fs.readFileSync('.env.example','utf8');
 for(const riga of esempio.split('\n').filter(r=>r&&!r.startsWith('#')))assert.match(riga,/^[A-Z_]+=$/);
});
