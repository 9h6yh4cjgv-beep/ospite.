/**
 * Disegna la tavola vista dall'alto (spaghetti al pomodoro, pane, un bicchiere di rosso)
 * per i locali che non hanno ancora una foto. Sempre uguale per lo stesso seme.
 */
export function tableSceneSvg(seedInput = 7): string {
  let seed = seedInput;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  let planks = '';
  for (let i = 0; i < 7; i++) {
    planks += `<rect x="0" y="${i * 80}" width="640" height="80" fill="${i % 2 ? '#b9761b' : '#c4821f'}"/>`
      + `<path d="M0 ${i * 80 + 40} C200 ${i * 80 + 30 + rnd() * 20} 420 ${i * 80 + 50 - rnd() * 20} 640 ${i * 80 + 38}" stroke="#a8691a" stroke-width="2" fill="none" opacity=".6"/>`;
  }
  let pasta = '';
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 95, x = 360 + Math.cos(a) * r, y = 290 + Math.sin(a) * r * 0.92;
    const b = rnd() * Math.PI * 2, l = 40 + rnd() * 60;
    pasta += `<path d="M${(x - (Math.cos(b) * l) / 2).toFixed(1)} ${(y - (Math.sin(b) * l) / 2).toFixed(1)} q ${(rnd() * 60 - 30).toFixed(1)} ${(rnd() * 60 - 30).toFixed(1)} ${(Math.cos(b) * l).toFixed(1)} ${(Math.sin(b) * l).toFixed(1)}" stroke="${i % 3 ? '#f3cf6e' : '#e9bd52'}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  }
  let cheese = '';
  for (let i = 0; i < 40; i++) {
    cheese += `<rect x="${(320 + rnd() * 90).toFixed(1)}" y="${(240 + rnd() * 80).toFixed(1)}" width="4" height="4" fill="#fff6dc" transform="rotate(${(rnd() * 90).toFixed(0)} 360 290)"/>`;
  }
  const cloth = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${i * 80}" y="380" width="40" height="140" fill="#c8321e" opacity=".85"/>`).join('');

  return `<svg viewBox="0 0 640 520" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Un piatto di spaghetti al pomodoro visto dall'alto" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="wine" cx=".4" cy=".4"><stop offset="0" stop-color="#8e1c2c"/><stop offset="1" stop-color="#4d0a17"/></radialGradient></defs>${planks}
<rect x="0" y="380" width="640" height="140" fill="#fff" opacity=".9"/><path d="M0 380 H640" stroke="#c8321e" stroke-width="6"/>${cloth}
<ellipse cx="372" cy="306" rx="190" ry="180" fill="#7a4410" opacity=".35"/>
<circle cx="360" cy="290" r="185" fill="#fffdf8"/><circle cx="360" cy="290" r="150" fill="none" stroke="#efe6d8" stroke-width="3"/><circle cx="360" cy="290" r="176" fill="none" stroke="#2b1b12" stroke-width="2" opacity=".15"/>
<path d="M300 250 C340 205 420 220 440 270 C460 330 390 370 330 350 C280 335 270 285 300 250Z" fill="#c8321e"/>${pasta}
<path d="M318 262 C350 238 400 250 410 285 C418 315 380 335 345 325 C320 318 305 290 318 262Z" fill="#d23a22" opacity=".92"/>${cheese}
<g fill="#2f7a3a"><ellipse cx="372" cy="270" rx="22" ry="11" transform="rotate(-30 372 270)"/><ellipse cx="392" cy="290" rx="18" ry="9" transform="rotate(40 392 290)"/></g><path d="M356 279 L386 262" stroke="#1f5c2a" stroke-width="2"/>
<g transform="rotate(-12 120 230)"><ellipse cx="128" cy="244" rx="70" ry="44" fill="#7a4410" opacity=".3"/><ellipse cx="120" cy="230" rx="70" ry="44" fill="#d89a4b"/><ellipse cx="120" cy="226" rx="56" ry="32" fill="#e8b46a"/><path d="M80 214 q12 -10 24 0 M110 208 q12 -10 24 0 M140 214 q10 -8 20 0" stroke="#b97a33" stroke-width="4" fill="none" stroke-linecap="round"/></g>
<circle cx="575" cy="140" r="58" fill="#7a4410" opacity=".3"/><circle cx="566" cy="130" r="56" fill="#f3eee6" opacity=".9"/><circle cx="566" cy="130" r="44" fill="url(#wine)"/><ellipse cx="552" cy="116" rx="12" ry="7" fill="#fff" opacity=".35"/>
<g transform="rotate(8 600 330)"><rect x="590" y="200" width="14" height="230" rx="7" fill="#d9d4cc"/><rect x="584" y="190" width="26" height="70" rx="6" fill="#e9e5de"/><path d="M588 190 v-40 M597 190 v-44 M606 190 v-40" stroke="#e9e5de" stroke-width="5" stroke-linecap="round"/></g></svg>`;
}

/** Sceglie testo scuro o chiaro in base al colore di sfondo, per restare leggibile. */
export function inkFor(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#2b1b12';
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.35 ? '#2b1b12' : '#ffffff';
}
