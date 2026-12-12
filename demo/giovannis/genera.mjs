#!/usr/bin/env node
// Demo commerciale per Giovanni's Caffè and Pizzeria (Cambridge). NON pubblicare senza il permesso del locale.
// Contenuti: dal sito ufficiale e dal menù PDF (letti il 6 dicembre 2026). Dove il PDF non era leggibile
// non si inventa: si rimanda al PDF. Voci da confermare in demo/giovannis/README.md.
// Uso: node demo/giovannis/genera.mjs  → scrive demo/giovannis/index.html
import {writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";

const D = {
  nome: "Giovanni’s Caffè and Pizzeria",
  indirizzo: "44–45 Burleigh Street, Cambridge CB1 1DJ",
  telefono: "01223 478545", tel: "+441223478545",
  mappa: "https://maps.app.goo.gl/eijhrSQu5NztAiyD6",
  pdf: "https://www.giovanniscaffeandpizzeria.com/images/Menu.pdf",
  modulo: "https://www.giovanniscaffeandpizzeria.com/#contact",
  instagram: "https://www.instagram.com/giovanniscaffeandpizzeria/",
  orari: [
    {giorni: "Monday – Thursday", apre: "8:00am", ultimo: "9:00pm"},
    {giorni: "Friday – Sunday", apre: "8:00am", ultimo: "10:00pm"},
  ],
  // Pizze: nome, vegetariana, ingredienti (solo se verificati), prezzi Mini/Regular (£).
  pizze: [
    ["Marinara", true, "", 6.5, 11], ["Margherita", true, "", 7, 12], ["Pepperoni", false, "", 7.5, 13],
    ["Dr Johnny", false, "Tomato, basil, fior di latte, smoked mozzarella, black olives, ’nduja, pepperoni, rocket, chilli oil", 9, 16],
    ["Salsiccia e Friarielli", false, "Fior di latte, basil, smoked mozzarella, Italian sausage, friarielli, olive oil", 10, 18],
    ["Capricciosa", false, "", 9, 16], ["Espanita", false, "", 9, 16], ["Garden Salad Pizza", false, "", 9, 16],
    ["Ham & Mushroom", false, "", 9, 16], ["Fiori & Fichi", false, "", 10, 18], ["Modena", false, "", 9, 16],
    ["Napolitana", false, "", 9, 16], ["Mortadella Pizza", false, "", 9, 16], ["Parmigiana Pizza", true, "", 9, 16],
    ["Parma", false, "", 9, 16], ["Positano", true, "", 9, 16], ["Regina", true, "", 9, 16],
    ["Smokey Blue", true, "", 9, 16], ["Spring", true, "", 9, 16], ["Tuna and Onions", false, "", 10, 18],
    ["Frutti di Mare", false, "", 10, 18], ["Americana", false, "", 9, 16], ["Frankfurt and Onions", false, "", 9, 16],
    ["Chicken and Peppers", false, "", 10, 18], ["Bresaola Pizza", false, "", 10, 18], ["Bomba", false, "", 10, 18],
    ["Pesto", true, "", 9, 16], ["Vegan Pizza", true, "", 9, 16], ["Primavera", true, "", 9, 16],
    ["Goat Cheese Pizza", false, "", 9, 16], ["Ortolana", true, "", 9, 16],
  ],
  pizzeDolci: [["Nutella Pizza", false, "", 7.5, 13], ["Pistachio Nutella Pizza", false, "", 9, 16], ["Nutella & Marshmallow Pizza", false, "", 9, 16]],
  forno: [["Beef lasagna", 13.95], ["Vegetarian lasagna", 12.25], ["Baked parmigiana", 11.95]],
  altre: [
    {id: "sandwiches", titolo: "Oven-toasted sandwiches"}, {id: "ciabatta", titolo: "Toasted ciabatta"},
    {id: "sides", titolo: "Sides & starters"}, {id: "salads", titolo: "Salads", nota: "Seasoned and served with oven-baked bread."},
  ],
  dolci: ["Lola’s homemade tiramisù", "Cakes by the slice", "Brownies", "Shortbread", "Macarons", "Waffles", "Ice cream, scooped or soft-served", "Affogato", "Milkshakes", "Smoothies"],
  vini: ["Monica di Sardegna · Grotta Rossa, Cantina Santadi", "Terre Brune Superiore · Cantina Santadi", "Cannonau di Sardegna Riserva · Tenuta L’Ariosa", "Carignano · Rocca Rubia, Cantina Santadi", "Vermentino di Sardegna · Cala Silente, Cantina Santadi"],
  birre: ["Ichnusa, filtered (330ml)", "Ichnusa Non Filtrata (330ml)", "Moretti", "Heineken", "Cider"],
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const gbp = n => "£" + (Number.isInteger(n) ? n : n.toFixed(2));
const id = s => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---------- illustrazioni (segnaposto sostituibili con le foto del locale) ----------
function pizzaSvg({titolo, condimento = "classica", classe = ""}) {
  const blob = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  let top = "";
  const mozz = [[150, 120, 22], [222, 150, 20], [178, 205, 24], [110, 190, 18], [240, 225, 17], [140, 255, 20], [205, 270, 19]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r + 4}" ry="${r}" fill="#fbf3e2"/><ellipse cx="${x - 4}" cy="${y - 4}" rx="${r * .5}" ry="${r * .35}" fill="#fffaf0" opacity=".8"/>`).join("");
  const basil = [[190, 150, 20], [125, 230, 28], [235, 195, -30], [170, 250, 60]].map(([x, y, a]) => `<path d="M0 0c10-14 26-14 32 0-6 12-22 14-32 0z" transform="translate(${x} ${y}) rotate(${a})" fill="#2f6b3a"/><path d="M2 0h26" transform="translate(${x} ${y}) rotate(${a})" stroke="#4f8c4f" stroke-width="1.5"/>`).join("");
  if (condimento === "johnny") top = mozz + [[160, 160], [200, 230], [120, 150], [245, 170], [150, 290], [230, 280]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="#a3291c"/><circle cx="${x - 3}" cy="${y - 3}" r="5" fill="#c4462f" opacity=".7"/>`).join("") + [[185, 115], [100, 215], [265, 240], [190, 295]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#1e1b1a"/><circle cx="${x}" cy="${y}" r="2.5" fill="#d6cbb8"/>`).join("") + [[205, 185, 20], [135, 200, -40], [180, 260, 70], [250, 210, 10]].map(([x, y, a]) => `<path d="M0 0c12-6 24-2 34 6-12 4-24 4-34-6z" transform="translate(${x} ${y}) rotate(${a})" fill="#4d7a2a"/>`).join("");
  else if (condimento === "salsiccia") top = mozz + [[150, 150], [215, 175], [130, 240], [200, 250], [250, 220], [175, 115]].map(([x, y]) => `<path d="M0 0c8-8 20-6 24 4 2 10-8 16-18 12-8-2-10-10-6-16z" transform="translate(${x} ${y})" fill="#8a4b2a"/>`).join("") + [[175, 190, 0], [115, 175, 40], [235, 260, -20], [160, 285, 80], [255, 160, 30]].map(([x, y, a]) => `<path d="M0 0c6-12 18-16 30-10-4 10-16 16-30 10zm6 2c8 0 14-3 20-8" transform="translate(${x} ${y}) rotate(${a})" fill="#24502c" stroke="#3a6e3c" stroke-width="1"/>`).join("");
  else top = mozz + basil;
  return `<svg class="ill ${classe}" viewBox="0 0 360 360" role="img" aria-label="${esc(titolo)}" data-sostituire="foto">
<defs><radialGradient id="g-${condimento}" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#d23a24"/><stop offset=".75" stop-color="#b52c1b"/><stop offset="1" stop-color="#8f2216"/></radialGradient>
<radialGradient id="c-${condimento}" cx=".5" cy=".5" r=".5"><stop offset=".82" stop-color="#e7b26b"/><stop offset=".93" stop-color="#d08d45"/><stop offset="1" stop-color="#9c5e27"/></radialGradient></defs>
<circle cx="180" cy="190" r="165" fill="#000" opacity=".12"/>
<circle cx="180" cy="180" r="165" fill="url(#c-${condimento})"/>
${[[60, 120], [290, 110], [300, 250], [80, 270], [180, 32], [190, 330], [40, 190], [320, 180]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="7" fill="#5a3014" opacity=".55"/>`).join("")}
<circle cx="180" cy="180" r="132" fill="url(#g-${condimento})"/>
<g transform="translate(0 -5)">${top}</g></svg>`;
}
const tiramisuSvg = `<svg class="ill" viewBox="0 0 360 360" role="img" aria-label="Tiramisù" data-sostituire="foto">
<ellipse cx="180" cy="300" rx="130" ry="22" fill="#000" opacity=".12"/>
<path d="M70 120h220l-14 170a20 20 0 0 1-20 18H104a20 20 0 0 1-20-18z" fill="#f4ead8" stroke="#d9c8a8" stroke-width="3"/>
<path d="M78 150h204l-3 34H81z" fill="#6b3d22"/><path d="M82 184h196l-3 40H85z" fill="#f8efdc"/>
<path d="M85 224h190l-3 34H88z" fill="#5a321b"/><path d="M88 258h184l-2 26H90z" fill="#f8efdc"/>
<path d="M74 120h212l-4 30H78z" fill="#7a4a2b"/>
${Array.from({length: 40}, (_, i) => `<circle cx="${84 + (i * 37) % 196}" cy="${124 + (i * 13) % 24}" r="${1.5 + (i % 3)}" fill="#3b2213" opacity=".8"/>`).join("")}
</svg>`;
const tazzaSvg = `<svg class="ill" viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="96" rx="44" ry="9" fill="#e9dcc4"/><path d="M28 50h64v18a32 32 0 0 1-64 0z" fill="#fffaf2" stroke="#1c1a17" stroke-width="3"/><path d="M92 56h6a10 10 0 0 1 0 20h-8" fill="none" stroke="#1c1a17" stroke-width="3"/><ellipse cx="60" cy="50" rx="32" ry="6" fill="#5a321b"/><path d="M48 30c-4-6 4-10 0-16M62 30c-4-6 4-10 0-16M76 30c-4-6 4-10 0-16" stroke="#b9ab94" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;

// ---------- pagina ----------
const rigaPizza = ([n, v, ing, mini, reg]) => `<li class="voce pizza" id="p-${id(n)}"><div class="nome"><h4>${esc(n)}${v ? ' <abbr class="v" title="Vegetarian">V</abbr>' : ""}</h4>${ing ? `<p>${esc(ing)}</p>` : ""}</div><span class="prezzo"><span class="sr">Mini </span>${gbp(mini)}</span><span class="prezzo"><span class="sr">Regular </span>${gbp(reg)}</span></li>`;
const intestPizza = `<div class="intest" aria-hidden="true"><span></span><span>Mini</span><span>Regular</span></div>`;
const rimando = n => `<p class="rimando">${n} <a href="${D.pdf}" target="_blank" rel="noopener">See the full menu (PDF)</a>.</p>`;

const categorie = [
  ["pizza", "Pizza"], ["baked", "Baked dishes"], ...D.altre.map(a => [a.id, a.titolo]),
  ["desserts", "Desserts"], ["coffee", "Coffee & hot drinks"], ["wine", "Wines & beers"], ["happy-hour", "Happy hour"], ["soft", "Soft drinks"],
];

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Giovanni’s Caffè and Pizzeria · Neapolitan pizza &amp; illy espresso, Burleigh Street, Cambridge</title>
<meta name="description" content="Handmade Neapolitan pizza, illy espresso and Sardinian wines on Burleigh Street, Cambridge. Open daily from 8am. Pizza classes and private events with Giovanni.">
<meta name="robots" content="noindex, nofollow">
<meta property="og:type" content="restaurant">
<meta property="og:locale" content="en_GB">
<meta property="og:site_name" content="Giovanni’s Caffè and Pizzeria">
<meta property="og:title" content="Giovanni’s · Espresso mornings. Pizza evenings.">
<meta property="og:description" content="Handmade Neapolitan pizza with Sardinian roots, on Burleigh Street, Cambridge. Menu, directions and pizza classes.">
<!-- og:image: va messo l'indirizzo assoluto di una foto autorizzata 1200×630 quando il sito è online (vedi README). -->
<meta name="theme-color" content="#f7f1e6">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--carta:#f7f1e6;--carta2:#efe5d3;--inchiostro:#1c1a17;--grigio:#5b544b;--pomodoro:#b8321f;--pomodoro-scuro:#93261a;--basilico:#2f6b3a;--linea:#d9ccb6;
--titoli:"Fraunces","Iowan Old Style","Palatino Linotype",Georgia,serif;--corpo:"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;scroll-padding-top:72px}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--carta);color:var(--inchiostro);font:17px/1.55 var(--corpo);padding-bottom:84px}
@media (min-width:900px){body{padding-bottom:0}}
a{color:inherit}
:focus-visible{outline:3px solid var(--pomodoro);outline-offset:3px;border-radius:6px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.salta{position:absolute;left:12px;top:-60px;background:var(--inchiostro);color:var(--carta);padding:10px 14px;border-radius:8px;z-index:50}.salta:focus{top:12px}
.wrap{max-width:1160px;margin:0 auto;padding:0 20px}
h1,h2,h3{font-family:var(--titoli);font-weight:800;letter-spacing:-.01em;line-height:1.05;margin:0}
h2{font-size:clamp(34px,6vw,56px)}
.occhiello{font:700 13px/1.2 var(--corpo);letter-spacing:.14em;text-transform:uppercase;color:var(--pomodoro);margin:0 0 12px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:12px 22px;border-radius:999px;font-weight:700;text-decoration:none;border:2px solid var(--inchiostro);background:transparent;color:var(--inchiostro);font-size:16px}
.btn.pieno{background:var(--pomodoro);border-color:var(--pomodoro);color:#fff}
.btn.pieno:hover{background:var(--pomodoro-scuro);border-color:var(--pomodoro-scuro)}
.btn:hover{background:var(--inchiostro);color:var(--carta)}
.btn svg{width:18px;height:18px;flex:none}
/* intestazione */
header.top{position:sticky;top:0;z-index:20;background:rgba(247,241,230,.94);backdrop-filter:blur(8px);border-bottom:1px solid var(--linea)}
header.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px}
.marchio{font-family:var(--titoli);font-weight:800;font-size:22px;text-decoration:none;white-space:nowrap}
.marchio small{display:block;font:600 11px/1 var(--corpo);letter-spacing:.16em;text-transform:uppercase;color:var(--grigio);margin-top:3px}
nav.principale ul{display:flex;gap:4px;list-style:none;margin:0;padding:0}
nav.principale a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border-radius:999px;text-decoration:none;font-weight:600;font-size:15px}
nav.principale a:hover{background:var(--carta2)}
nav.principale .chiama{background:var(--inchiostro);color:var(--carta)}
nav.principale .chiama:hover{background:var(--pomodoro)}
@media (max-width:899px){nav.principale{display:none}}
/* apertura */
.apertura{display:grid;gap:0}
.foto{position:relative;background:linear-gradient(160deg,#2a211b,#120f0d);overflow:hidden}
.foto .ill{display:block;width:118%;max-width:none;margin:-4% -9% -26%;filter:drop-shadow(0 18px 30px rgba(0,0,0,.35))}
.foto .tavolo{position:absolute;inset:auto 0 0 0;height:30%;background:linear-gradient(transparent,rgba(0,0,0,.35))}
.foto .tazza{position:absolute;right:6%;top:7%;width:22%;opacity:.95}
.foto .tazza .ill{width:100%;margin:0;filter:none}
.testo-ap{padding:26px 20px 34px}
.testo-ap h1{font-size:clamp(44px,11vw,92px)}
.testo-ap h1 span{display:block;color:var(--pomodoro)}
.dove{font-weight:600;color:var(--grigio);margin:0 0 14px;font-size:15px}
.nome-locale{font:700 15px/1.3 var(--corpo);letter-spacing:.04em;margin:0 0 6px}
.frase{font-size:19px;max-width:34ch;margin:16px 0 22px}
.azioni{display:flex;flex-wrap:wrap;gap:10px}
.oggi{margin:18px 0 0;font-size:15px;color:var(--grigio)}.oggi a{font-weight:700;color:var(--pomodoro-scuro);display:inline-block;padding:12px 0;margin:-12px 0}
@media (max-width:899px){.foto{height:min(34vh,300px)}.foto .ill{width:100%;margin:-2% 0 0}.testo-ap{padding-top:22px}.testo-ap h1{font-size:clamp(38px,10.5vw,60px)}.frase{font-size:18px;margin:12px 0 18px}.dove{margin-bottom:8px}}
@media (min-width:900px){
 .apertura{grid-template-columns:1.05fr 1fr;min-height:calc(100vh - 61px);max-height:820px}
 .testo-ap{order:-1;align-self:center;padding:48px 56px 48px max(20px,calc((100vw - 1160px)/2 + 20px))}
 .testo-ap h1{font-size:clamp(54px,6vw,80px)}
 .foto{border-radius:0 0 0 40px}.foto .ill{position:absolute;width:115%;left:-4%;top:6%;margin:0}
}
/* tre scelte */
section.blocco{padding:72px 0}
.intro{max-width:60ch;margin:14px 0 34px;color:var(--grigio);font-size:18px}
.scelte{display:grid;gap:18px}
@media (min-width:760px){.scelte{grid-template-columns:repeat(3,1fr)}}
.scelta{background:#fffaf2;border:1px solid var(--linea);border-radius:22px;overflow:hidden;display:flex;flex-direction:column}
.scelta .img{background:var(--carta2);aspect-ratio:4/3;display:grid;place-items:center;padding:14px}
.scelta .img .ill{width:78%;height:auto}
.scelta .corpo{padding:20px 20px 22px;display:flex;flex-direction:column;gap:10px;flex:1}
.scelta h3{font-size:28px}
.scelta .ing{font-size:15px;color:var(--grigio);margin:0}
.scelta .perche{margin:0}
.scelta .piede{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:6px;flex-wrap:wrap}
.scelta .piede a{font-weight:700;color:var(--pomodoro);min-height:44px;display:inline-flex;align-items:center}
.prezzi-mini{font-size:15px;font-weight:600}
/* giornata */
.giornata{background:var(--inchiostro);color:var(--carta)}
.giornata .occhiello{color:#f19a85}
.ore{display:grid;gap:14px;margin-top:30px}
@media (min-width:760px){.ore{grid-template-columns:repeat(3,1fr)}}
.ora{border-top:2px solid #3b352e;padding-top:16px}
.ora b{font-family:var(--titoli);font-size:30px;display:block;color:#fff}
.ora p{margin:6px 0 0;color:#d7cdbd}
/* menu */
.menu-testa{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:16px}
.salti{position:sticky;top:60px;z-index:10;background:var(--carta);border-bottom:1px solid var(--linea);margin:24px -20px 0;padding:10px 20px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:thin}
.salti a{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1.5px solid var(--linea);border-radius:999px;text-decoration:none;font-weight:600;font-size:15px;background:#fffaf2;white-space:nowrap}
.salti a:hover{border-color:var(--inchiostro)}
.cat{padding-top:34px;scroll-margin-top:120px}
.cat h3{font-size:32px;margin-bottom:6px}
.cat .nota{color:var(--grigio);margin:0 0 12px;font-size:15px}
.lista{list-style:none;margin:0;padding:0}
.intest{display:grid;grid-template-columns:1fr 70px 80px;gap:8px;font:700 13px/1 var(--corpo);letter-spacing:.1em;text-transform:uppercase;color:var(--grigio);padding:12px 0 10px;border-bottom:2px solid var(--inchiostro);position:sticky;top:125px;background:var(--carta);z-index:5}
.intest span{text-align:right}
.voce{scroll-margin-top:190px;display:grid;grid-template-columns:1fr 70px 80px;gap:8px;padding:14px 0;border-bottom:1px solid var(--linea);align-items:baseline}
.voce.semplice{grid-template-columns:1fr auto}
.voce h4{margin:0;font-size:18px;font-weight:700}
.voce p{margin:4px 0 0;font-size:15px;color:var(--grigio)}
.prezzo{text-align:right;font-weight:700;font-variant-numeric:tabular-nums;font-size:17px}
.voce .prezzo:last-child{color:var(--pomodoro-scuro)}
.voce.evidenza{background:linear-gradient(90deg,#fbe9df,transparent);margin:0 -10px;padding-left:10px;padding-right:10px;border-radius:8px}
abbr.v{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--basilico);color:#fff;font:700 12px/1 var(--corpo);text-decoration:none;vertical-align:2px;margin-left:4px}
.legenda,.avvisi{font-size:15px;color:var(--grigio)}
.avvisi{background:#fffaf2;border:1px solid var(--linea);border-left:4px solid var(--pomodoro);border-radius:12px;padding:14px 16px;margin:18px 0 0}
.avvisi p{margin:4px 0}
.rimando{background:var(--carta2);border-radius:12px;padding:14px 16px;margin:8px 0 0;font-size:16px}
.rimando a{font-weight:700;color:var(--pomodoro-scuro)}
.nomi{columns:2 220px;column-gap:28px;margin:0;padding:0;list-style:none}
.nomi li{padding:8px 0;border-bottom:1px solid var(--linea);break-inside:avoid}
/* corsi */
.corsi{background:var(--pomodoro);color:#fff}
.corsi .occhiello{color:#ffd9cc}
.corsi-griglia{display:grid;gap:28px;align-items:center}
@media (min-width:860px){.corsi-griglia{grid-template-columns:1.2fr 1fr}}
.corsi p{font-size:19px;max-width:44ch}
.passi{list-style:none;margin:22px 0 26px;padding:0;display:grid;gap:12px;counter-reset:p}
.passi li{display:flex;gap:14px;align-items:baseline;font-size:17px}
.passi li::before{counter-increment:p;content:counter(p);font-family:var(--titoli);font-weight:800;font-size:28px;line-height:1;min-width:24px}
.corsi .btn{border-color:#fff;color:#fff}
.corsi .btn.pieno{background:#fff;color:var(--pomodoro-scuro);border-color:#fff}
.corsi .btn.pieno:hover{background:var(--inchiostro);color:#fff;border-color:var(--inchiostro)}
.corsi .btn:hover{background:#fff;color:var(--pomodoro-scuro)}
.eventi{background:#fff;color:var(--inchiostro);border-radius:24px;padding:26px}
.eventi h3{font-size:30px;margin-bottom:8px}
.eventi p{font-size:17px;color:var(--grigio);margin:0 0 18px}
.eventi .btn{border-color:var(--inchiostro);color:var(--inchiostro)}
.eventi .btn:hover{background:var(--inchiostro);color:#fff}
.piccolo{font-size:15px!important;opacity:.95;margin-top:14px}
/* visita */
.visita-griglia{display:grid;gap:22px;margin-top:28px}
@media (min-width:860px){.visita-griglia{grid-template-columns:1fr 1fr}}
.scheda{background:#fffaf2;border:1px solid var(--linea);border-radius:22px;padding:24px}
.scheda h3{font-size:26px;margin-bottom:12px}
.scheda address{font-style:normal;font-size:19px;margin-bottom:18px}
table.orari{width:100%;border-collapse:collapse;font-size:16px}
table.orari th,table.orari td{text-align:left;padding:10px 0;border-bottom:1px solid var(--linea);vertical-align:top}
table.orari td{text-align:right;font-variant-numeric:tabular-nums}
table.orari thead th{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--grigio)}
table.orari thead th:not(:first-child){text-align:right}
.scheda .azioni{margin-top:18px}
footer{padding:40px 0 30px;border-top:1px solid var(--linea);font-size:15px;color:var(--grigio)}
footer .wrap{display:flex;flex-wrap:wrap;gap:12px 28px;justify-content:space-between}
footer a{font-weight:600;color:var(--inchiostro)}
/* barra in basso sul telefono */
.barra{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--inchiostro);display:grid;grid-template-columns:repeat(3,1fr);padding:8px 8px calc(8px + env(safe-area-inset-bottom));gap:6px}
.barra a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:52px;border-radius:12px;color:var(--carta);text-decoration:none;font-weight:700;font-size:14px}
.barra a.primo{background:var(--pomodoro)}
.barra svg{width:20px;height:20px}
@media (min-width:900px){.barra{display:none}}
</style>
</head>
<body>
<a class="salta" href="#menu">Skip to the menu</a>
<header class="top"><div class="wrap">
  <a class="marchio" href="#home">Giovanni’s<small>Caffè · Pizzeria</small></a>
  <nav class="principale" aria-label="Main"><ul>
    <li><a href="#menu">Menu</a></li><li><a href="#classes">Pizza classes</a></li><li><a href="#visit">Visit</a></li>
    <li><a class="chiama" href="tel:${D.tel}">Call to book</a></li>
  </ul></nav>
</div></header>

<main>
<section class="apertura" id="home" aria-labelledby="t-home">
  <div class="foto">
    ${pizzaSvg({titolo: "A Neapolitan pizza fresh from the oven (illustration, to be replaced with Giovanni’s photo)"})}
    <div class="tazza">${tazzaSvg}</div>
    <div class="tavolo" aria-hidden="true"></div>
  </div>
  <div class="testo-ap">
    <p class="nome-locale">${esc(D.nome)}</p>
    <p class="dove">Burleigh Street, Cambridge</p>
    <h1 id="t-home">Espresso mornings. <span>Pizza evenings.</span></h1>
    <p class="frase">Neapolitan pizza stretched by hand, with Sardinian wine and Ichnusa beer to go with it.</p>
    <div class="azioni">
      <a class="btn pieno" href="#menu">View menu</a>
      <a class="btn" href="tel:${D.tel}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>Call to book</a>
    </div>
    <p class="oggi">Open every day from 8am · last orders 9pm Mon–Thu, 10pm Fri–Sun · <a href="${D.mappa}" target="_blank" rel="noopener">Get directions</a></p>
  </div>
</section>

<section class="blocco" aria-labelledby="t-scelte"><div class="wrap">
  <p class="occhiello">Where to start</p>
  <h2 id="t-scelte">Three reasons to come in</h2>
  <p class="intro">From Giovanni’s oven to your table: two of the pizzas people come back for, and the dessert made in house.</p>
  <div class="scelte">
    <article class="scelta">
      <div class="img">${pizzaSvg({titolo: "Dr Johnny pizza (illustration)", condimento: "johnny"})}</div>
      <div class="corpo">
        <h3>Dr Johnny</h3>
        <p class="ing">Tomato, fior di latte, smoked mozzarella, black olives, ’nduja, pepperoni, rocket, chilli oil.</p>
        <p class="perche">For when you want heat: spicy Calabrian ’nduja and pepperoni, cooled down with smoked mozzarella and fresh rocket.</p>
        <div class="piede"><span class="prezzi-mini">Mini £9 · Regular £16</span><a href="#p-dr-johnny">See it on the menu</a></div>
      </div>
    </article>
    <article class="scelta">
      <div class="img">${pizzaSvg({titolo: "Salsiccia e Friarielli pizza (illustration)", condimento: "salsiccia"})}</div>
      <div class="corpo">
        <h3>Salsiccia e Friarielli</h3>
        <p class="ing">Fior di latte, smoked mozzarella, Italian sausage, friarielli, basil, olive oil.</p>
        <p class="perche">The Naples classic: Italian sausage with friarielli, the slightly bitter broccoli greens Neapolitans love, on a white base.</p>
        <div class="piede"><span class="prezzi-mini">Mini £10 · Regular £18</span><a href="#p-salsiccia-e-friarielli">See it on the menu</a></div>
      </div>
    </article>
    <article class="scelta">
      <div class="img">${tiramisuSvg}</div>
      <div class="corpo">
        <h3>Lola’s tiramisù</h3>
        <p class="ing">Made in house at Giovanni’s.</p>
        <p class="perche">Finish with a homemade tiramisù and an illy espresso, or try an affogato instead.</p>
        <div class="piede"><a href="#desserts">See desserts</a></div>
      </div>
    </article>
  </div>
</div></section>

<section class="blocco giornata" aria-labelledby="t-giornata"><div class="wrap">
  <p class="occhiello">A day on Burleigh Street</p>
  <h2 id="t-giornata">From the first espresso to the last pizza</h2>
  <div class="ore">
    <div class="ora"><b>8am</b><p>illy espresso, cappuccino and something sweet to start the day.</p></div>
    <div class="ora"><b>Lunch</b><p>Pizza, oven-toasted sandwiches, salads and lasagna, all with bread from the oven.</p></div>
    <div class="ora"><b>Evening</b><p>Neapolitan pizza, Cannonau and Vermentino from Sardinia, and happy hour cocktails.</p></div>
  </div>
</div></section>

<section class="blocco" id="menu" aria-labelledby="t-menu"><div class="wrap">
  <div class="menu-testa">
    <div><p class="occhiello">Menu</p><h2 id="t-menu">What’s on the menu</h2></div>
    <a class="btn" href="${D.pdf}" target="_blank" rel="noopener">Download menu (PDF)</a>
  </div>
  <nav class="salti" aria-label="Menu sections">${categorie.map(([i, t]) => `<a href="#${i}">${esc(t)}</a>`).join("")}</nav>

  <section class="cat" id="pizza" aria-labelledby="t-pizza">
    <h3 id="t-pizza">Pizza</h3>
    <p class="nota">Every pizza comes in two sizes. Any pizza can be made as a calzone, vegan, or with a gluten-free base.</p>
    ${intestPizza}
    <ul class="lista">${D.pizze.map(p => rigaPizza(p).replace('class="voce pizza"', ["Dr Johnny", "Salsiccia e Friarielli"].includes(p[0]) ? 'class="voce pizza evidenza"' : 'class="voce pizza"')).join("")}</ul>
    <h3 style="font-size:24px;margin-top:28px">Sweet pizzas</h3>
    ${intestPizza}
    <ul class="lista">${D.pizzeDolci.map(rigaPizza).join("")}</ul>
    <p class="legenda"><abbr class="v" title="Vegetarian">V</abbr> Vegetarian</p>
    ${rimando("Full ingredients for every pizza are on the printed menu.")}
    <div class="avvisi" role="note"><p><strong>Allergies:</strong> please be aware that our pizza can be affected by cross-contamination; ask staff for more information.</p></div>
  </section>

  <section class="cat" id="baked" aria-labelledby="t-baked">
    <h3 id="t-baked">Baked dishes</h3><p class="nota">Served with oven-baked bread.</p>
    <ul class="lista">${D.forno.map(([n, p]) => `<li class="voce semplice"><div class="nome"><h4>${esc(n)}</h4></div><span class="prezzo">${gbp(p)}</span></li>`).join("")}</ul>
  </section>

  ${D.altre.map(a => `<section class="cat" id="${a.id}" aria-labelledby="t-${a.id}"><h3 id="t-${a.id}">${esc(a.titolo)}</h3>${a.nota ? `<p class="nota">${esc(a.nota)}</p>` : ""}${rimando("Items and prices for this section are on the printed menu.")}</section>`).join("\n  ")}

  <section class="cat" id="desserts" aria-labelledby="t-desserts">
    <h3 id="t-desserts">Desserts</h3>
    <ul class="nomi">${D.dolci.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
    ${rimando("Prices and today’s cakes are on the printed menu.")}
  </section>

  <section class="cat" id="coffee" aria-labelledby="t-coffee">
    <h3 id="t-coffee">Coffee &amp; hot drinks</h3><p class="nota">We serve illy coffee. Espresso, iced coffee, hot chocolate, chai and tea, with alternative milks and syrups.</p>
    ${rimando("Sizes and prices are on the printed menu.")}
  </section>

  <section class="cat" id="wine" aria-labelledby="t-wine">
    <h3 id="t-wine">Wines &amp; beers</h3><p class="nota">Wines from Sardinia, by the glass or the bottle.</p>
    <ul class="nomi">${D.vini.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
    <h3 style="font-size:24px;margin-top:24px">Beers &amp; cider</h3>
    <ul class="nomi">${D.birre.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
    ${rimando("Prices are on the printed menu.")}
  </section>

  <section class="cat" id="happy-hour" aria-labelledby="t-hh">
    <h3 id="t-hh">Happy hour</h3><p class="nota">Cocktails and spritzes, served with popcorn and peanuts.</p>
    ${rimando("Drinks, times and prices are on the printed menu.")}
  </section>

  <section class="cat" id="soft" aria-labelledby="t-soft">
    <h3 id="t-soft">Soft drinks</h3><p class="nota">10% discount for students and NHS staff, ask in store.</p>
    ${rimando("The full list is on the printed menu.")}
  </section>
</div></section>

<section class="blocco corsi" id="classes" aria-labelledby="t-classes"><div class="wrap corsi-griglia">
  <div>
    <p class="occhiello">Pizza classes</p>
    <h2 id="t-classes">Make pizza with Giovanni</h2>
    <p>Bring your group, put on an apron and learn to make authentic Neapolitan pizza with Giovanni, our owner and master pizzaiolo. Then sit down and eat what you made, together.</p>
    <ol class="passi"><li>Call us with a date and the size of your group.</li><li>Giovanni shows you the dough, the stretch and the oven.</li><li>You sit down together and eat the pizza you made.</li></ol>
    <div class="azioni"><a class="btn pieno" href="tel:${D.tel}">Call about a pizza class</a></div>
    <p class="piccolo">${esc(D.telefono)} · group classes</p>
  </div>
  <aside class="eventi" aria-labelledby="t-eventi">
    <h3 id="t-eventi">Private events</h3>
    <p>A birthday, a leaving do, a family celebration: we can organise a private event at Giovanni’s and make the day one to remember.</p>
    <div class="azioni"><a class="btn" href="${D.modulo}" target="_blank" rel="noopener">Send an event enquiry</a></div>
  </aside>
</div></section>

<section class="blocco" id="visit" aria-labelledby="t-visit"><div class="wrap">
  <p class="occhiello">Visit</p>
  <h2 id="t-visit">Find us on Burleigh Street</h2>
  <div class="visita-griglia">
    <div class="scheda">
      <h3>Address</h3>
      <address>Giovanni’s Caffè and Pizzeria<br>44–45 Burleigh Street<br>Cambridge CB1 1DJ</address>
      <div class="azioni"><a class="btn pieno" href="${D.mappa}" target="_blank" rel="noopener">Get directions</a><a class="btn" href="tel:${D.tel}">Call to book</a></div>
      <p class="piccolo" style="color:var(--grigio)">Bookings by phone: ${esc(D.telefono)}. Our oven is always on.</p>
    </div>
    <div class="scheda">
      <h3>Opening hours</h3>
      <table class="orari"><thead><tr><th scope="col">Day</th><th scope="col">Opens</th><th scope="col">Last orders</th></tr></thead>
      <tbody>${D.orari.map(o => `<tr><th scope="row">${esc(o.giorni)}</th><td>${o.apre}</td><td>${o.ultimo}</td></tr>`).join("")}</tbody></table>
      <p class="piccolo" style="color:var(--grigio)">Times shown are last orders. Call us to check opening hours on bank holidays.</p>
    </div>
  </div>
</div></section>
</main>

<footer><div class="wrap">
  <p>${esc(D.nome)} · 44–45 Burleigh Street, Cambridge CB1 1DJ · <a href="tel:${D.tel}">${esc(D.telefono)}</a></p>
  <p><a href="${D.instagram}" target="_blank" rel="noopener">Instagram</a> · <a href="${D.pdf}" target="_blank" rel="noopener">Menu (PDF)</a></p>
</div></footer>

<nav class="barra" aria-label="Quick actions">
  <a class="primo" href="#menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 5h16v2H4zm0 6h16v2H4zm0 6h10v2H4z"/></svg>Menu</a>
  <a href="tel:${D.tel}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>Call</a>
  <a href="${D.mappa}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>Directions</a>
</nav>
</body>
</html>
`;

writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "index.html"), html);
console.log("scritto demo/giovannis/index.html");
