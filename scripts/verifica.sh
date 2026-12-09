#!/usr/bin/env bash
# Banco di prova unico di Ospite.
# Uso: scripts/verifica.sh            (dalla radice del repository o da qualsiasi cartella)
# Esce con 0 se tutto passa, 1 se almeno un controllo fallisce.
# Stampa in fondo una riga "RIEPILOGO:" da copiare in docs/STATO.md.
set -u

RADICE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RADICE"

# Pacchetti già presenti nell'ambiente cloud, usati quando npm install non funziona.
PACCHETTI_AMBIENTE="/home/claude/.npm-global/lib/node_modules:/opt/npm-tools/node_modules"
export NODE_PATH="${NODE_PATH:+$NODE_PATH:}$PACCHETTI_AMBIENTE"

passati=0
falliti=0
saltati=0
esiti=()

passo() { # nome, comando...
  local nome="$1"; shift
  local log
  log="$(mktemp)"
  if "$@" >"$log" 2>&1; then
    passati=$((passati + 1)); esiti+=("OK      $nome")
  else
    falliti=$((falliti + 1)); esiti+=("FALLITO $nome")
    echo "---- $nome: output ----"
    tail -n 40 "$log"
    echo "-----------------------"
  fi
  rm -f "$log"
}

salta() { # nome, motivo
  saltati=$((saltati + 1)); esiti+=("SALTATO $1 ($2)")
}

# 1. Test del ramo Claude
passo "test ramo Claude (npm test)" node --test tests/*.test.mjs

# 2. Test del gestionale v11 (ha bisogno di typescript e zod: dall'ambiente se manca node_modules)
test_v11() (
  cd "$RADICE/sorgenti-v11/gestionale" &&
    OSPITE_INGRESS_CHECKOUT=../ingresso node --test tests/*.test.cjs
)
passo "test gestionale v11" test_v11

# 2b. Test della copia di lavoro gestionale/ (v11 senza le parti di ChatGPT Sites).
#     Lo scambio con l'ingresso si prova contro sorgenti-v11/ingresso finché non è unito.
test_gestionale() (
  cd "$RADICE/gestionale" &&
    OSPITE_INGRESS_CHECKOUT=../sorgenti-v11/ingresso node --test tests/*.test.cjs
)
if [ -d "$RADICE/gestionale" ]; then
  passo "test gestionale/ (copia di lavoro)" test_gestionale
else
  salta "test gestionale/" "cartella assente"
fi

# 2c. Schermate del gestionale a 390 px in Chromium (test simulato: sessione e API finte).
#     Serve Playwright con il suo Chromium e esbuild; altrimenti il controllo viene saltato.
schermate_telefono() (
  cd "$RADICE/gestionale" && node strumenti/telefono/schermate.mjs
)
if [ -f "$RADICE/gestionale/strumenti/telefono/schermate.mjs" ] &&
   node -e 'const p=(process.env.NODE_PATH||"").split(":");for(const m of ["playwright","esbuild","react-dom"])require.resolve(m,{paths:["gestionale/node_modules",...p]})' 2>/dev/null; then
  passo "schermate e accessibilità a 390 px" schermate_telefono
else
  salta "schermate e accessibilità a 390 px" "playwright o esbuild assenti"
fi

# 3. Controllo dei tipi del ramo Claude
TSC=""
if [ -x "$RADICE/node_modules/.bin/tsc" ]; then TSC="$RADICE/node_modules/.bin/tsc"
elif command -v tsc >/dev/null 2>&1; then TSC="$(command -v tsc)"; fi

if [ -z "$TSC" ]; then
  salta "tipi ramo Claude" "tsc non trovato"
elif [ -d "$RADICE/node_modules/next" ]; then
  passo "tipi ramo Claude (pacchetti veri)" "$TSC" --noEmit -p tsconfig.json
else
  passo "tipi ramo Claude (definizioni minime)" "$TSC" -p scripts/tipi-minimi/tsconfig.json
fi

# 3b. Controllo dei tipi di gestionale/ (lib, rotte API, sessione, Worker) in modalità strict.
#     Con i pacchetti veri usa il tsconfig del gestionale; senza, definizioni minime di
#     Cloudflare e Next in scripts/tipi-gestionale e zod dall'ambiente. Le pagine .tsx restano fuori
#     (servono React e Next veri).
if [ -z "$TSC" ]; then
  salta "tipi gestionale/" "tsc non trovato"
elif [ -d "$RADICE/gestionale/node_modules/@cloudflare/workers-types" ]; then
  passo "tipi gestionale/ (pacchetti veri)" "$TSC" --noEmit -p gestionale/tsconfig.json
else
  passo "tipi gestionale/ (definizioni minime)" "$TSC" -p scripts/tipi-gestionale/tsconfig.json
fi

# 4. node --check su tutti i file JavaScript (esclusi node_modules e build)
controlla_js() {
  local errori=0 n=0 f
  while IFS= read -r -d '' f; do
    n=$((n + 1))
    node --check "$f" 2>&1 || { echo "errore di sintassi: $f"; errori=$((errori + 1)); }
  done < <(find . \( -name node_modules -o -name .next -o -name .git \) -prune -o \
              -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.cjs' \) -print0)
  echo "file controllati: $n, con errori: $errori"
  [ "$n" -gt 0 ] && [ "$errori" -eq 0 ]
}
passo "node --check sui file JS" controlla_js

# 5. Impronte di sorgenti-v11: ogni file elencato corrisponde e non ci sono file in più
impronte_v11() (
  cd "$RADICE/sorgenti-v11" || return 1
  grep -E '^[0-9a-f]{64}  ' VERSIONI-SHA256.txt | sha256sum -c --quiet || return 1
  local attesi presenti
  attesi="$(grep -E '^[0-9a-f]{64}  ' VERSIONI-SHA256.txt | cut -c67- | sort)"
  presenti="$(find . \( -name node_modules -o -name .next -o -name .wrangler \) -prune -o -type f ! -name VERSIONI-SHA256.txt -print | sed 's|^\./||' | sort)"
  if [ "$attesi" != "$presenti" ]; then
    echo "file in più o mancanti rispetto a VERSIONI-SHA256.txt:"
    diff <(echo "$attesi") <(echo "$presenti")
    return 1
  fi
  echo "$(echo "$attesi" | wc -l) file, impronte corrispondenti"
)
passo "impronte sorgenti-v11" impronte_v11

# 6. Nessun segreto evidente nei file versionati
segreti() {
  local trovati
  trovati="$(git ls-files -z | xargs -0 grep -nIE \
    '(sk-[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[bp]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})' \
    -- 2>/dev/null | grep -v '^scripts/verifica.sh:')"
  if [ -n "$trovati" ]; then echo "$trovati"; return 1; fi
  echo "nessuna chiave riconosciuta"
}
passo "nessun segreto nei file versionati" segreti

echo
echo "== Esiti =="
printf '%s\n' "${esiti[@]}"
echo
echo "RIEPILOGO: $passati passati, $falliti falliti, $saltati saltati (node $(node -v))"
[ "$falliti" -eq 0 ]
