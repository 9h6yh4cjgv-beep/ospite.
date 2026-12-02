// Riferimento visibile al cliente e chiave dei reinvii.
// Solo moduli di Node: così il file si prova con `node --test` senza installare nulla.
import { createHash, randomInt } from 'node:crypto';

// Niente 0/O, 1/I/L: il riferimento si legge al telefono senza equivoci.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const REF_LENGTH = 6;
export const REFERENCE_PATTERN = /^OSP-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

/** Statuses per cui un reinvio identico va ricondotto alla stessa richiesta. */
export const ACTIVE_STATUSES = ['pending', 'confirmed'] as const;

/** Riferimento breve tipo `OSP-7K3Q9M` (31^6 ≈ 887 milioni di combinazioni). */
export function makeReference(rand: (max: number) => number = randomInt): string {
  let out = '';
  for (let i = 0; i < REF_LENGTH; i++) out += ALPHABET[rand(ALPHABET.length)];
  return `OSP-${out}`;
}

/** Normalizza ciò che il cliente scrive come riferimento (spazi, minuscole, prefisso mancante). */
export function normalizeReference(input: string): string | null {
  const s = input.toUpperCase().replace(/[\s_]/g, '').replace(/^OSP-?/, '');
  const ref = `OSP-${s}`;
  return REFERENCE_PATTERN.test(ref) ? ref : null;
}

export type DedupeFields = {
  restaurant_id: string;
  customer_email: string;
  date: string;
  time: string;
  party_size: number;
};

/**
 * Stessa richiesta = stesso locale, stessa email, stessa data, stessa ora, stesso numero di persone.
 * Note, nome e telefono non contano: un reinvio può riformularli.
 */
export function dedupeKey(f: DedupeFields): string {
  const time = /^\d:\d\d$/.test(f.time.trim()) ? `0${f.time.trim()}` : f.time.trim();
  const parts = [
    f.restaurant_id.trim().toLowerCase(),
    f.customer_email.trim().toLowerCase(),
    f.date.trim(),
    time,
    String(Math.trunc(Number(f.party_size))),
  ];
  return createHash('sha256').update(parts.join('|')).digest('hex');
}
