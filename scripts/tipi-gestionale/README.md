# Tipi di gestionale/ senza pacchetti

L'ambiente cloud non installa pacchetti, quindi `@cloudflare/workers-types` e Next non ci sono.
Questa cartella permette comunque a `tsc` (strict) di controllare il codice del prodotto:

- `cloudflare.d.ts`: le sole parti di Cloudflare Workers (D1, `cloudflare:workers`, contesto del Worker),
  di vinext e di Next (`cookies`, `redirect`) usate dal codice, con le firme dei pacchetti ufficiali.
- `tsconfig.json`: include `gestionale/lib`, `gestionale/app/api`, `gestionale/app/sessione.ts`,
  `gestionale/worker` e `cloudflare-env.d.ts`; prende zod, clsx e tailwind-merge dall'ambiente.

Fuori dal controllo: le pagine `.tsx` (servono React e Next veri) e `gestionale/db` (drizzle).
Con `npm ci` riuscito, `scripts/verifica.sh` usa il `tsconfig.json` del gestionale con i pacchetti veri.

Uso: `tsc -p scripts/tipi-gestionale/tsconfig.json` dalla radice del repository.
