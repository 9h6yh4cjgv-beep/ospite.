# Tipi di gestionale/ senza pacchetti

L'ambiente cloud non installa pacchetti, quindi `@cloudflare/workers-types` e Next non ci sono.
Questa cartella permette comunque a `tsc` (strict) di controllare il codice del prodotto:

- `cloudflare.d.ts`: le sole parti di Cloudflare Workers (D1, `cloudflare:workers`, contesto del Worker),
  di vinext e di Next (`cookies`, `redirect`) usate dal codice, con le firme dei pacchetti ufficiali.
- `react.d.ts`: gli hook di React usati (`useState`, `useEffect`, `useCallback`, `useRef`), gli eventi e
  gli elementi JSX delle pagine, con gli attributi elencati uno per uno (un nome sbagliato come
  `maxlength` o `onsubmit` è un errore; `aria-*` e `data-*` passano come in React).
- `tsconfig.json`: include `gestionale/lib`, `gestionale/app/api`, `gestionale/app/sessione.ts`,
  `gestionale/worker`, le pagine `gestionale/app/**/*.tsx` e `cloudflare-env.d.ts`; prende zod, clsx e
  tailwind-merge dall'ambiente.

Fuori dal controllo: `gestionale/db` (drizzle; oggi nessun file del gestionale lo importa: le query
passano da D1 direttamente in `lib/`). Le definizioni di React sono più permissive di quelle vere
(es. niente controllo dei figli ammessi da ogni elemento): il controllo completo resta quello con i pacchetti.
Con `npm ci` riuscito, `scripts/verifica.sh` usa il `tsconfig.json` del gestionale con i pacchetti veri.

Uso: `tsc -p scripts/tipi-gestionale/tsconfig.json` dalla radice del repository.
