#!/usr/bin/env node
// Screenshot dei tre stili della hub delle demo (osteria, notte, mercato) a 1280 px (pagina intera)
// e a 390 px (prima schermata), dagli esempi fittizi. Scrive in docs/bozze/hub-demo/.
// Uso (dalla cartella gestionale/): node strumenti/demo/foto-stili.mjs   (serve playwright, vedi scripts/verifica.sh)
import {createRequire} from "node:module";
import {readFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
const qui=path.dirname(fileURLToPath(import.meta.url));
const cercaIn=[path.resolve(qui,"../../node_modules"),...(process.env.NODE_PATH??"").split(":").filter(Boolean)];
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve("playwright",{paths:cercaIn}));
const {generaDemo}=await import("./genera.mjs");
const uscita=path.resolve(qui,"../../../docs/bozze/hub-demo");
await mkdir(uscita,{recursive:true});
const b=await chromium.launch();
for(const [f,n] of [["osteria-la-pergola","1-osteria"],["ristorante-ardesia","2-notte"],["pizzeria-forno-matto","3-mercato"]]){
  const html=generaDemo(JSON.parse(await readFile(path.join(qui,"esempi",f+".json"),"utf8")));
  for(const [w,h,tipo] of [[1280,800,"computer"],[390,844,"telefono"]]){
    const p=await b.newPage({viewport:{width:w,height:h}});
    await p.setContent(html,{waitUntil:"load"});
    await p.screenshot({path:path.join(uscita,n+"-"+tipo+".jpg"),type:"jpeg",quality:70,fullPage:tipo==="computer"});
    await p.close();
  }
}
await b.close();
console.log("screenshot in "+uscita);
