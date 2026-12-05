// Test simulati per riferimento e reinvii. Eseguire con: npm test  (node --test tests/*.test.mjs)
// (Node ≥ 22.18 importa i file .ts togliendo i tipi, senza installare nulla.)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACTIVE_STATUSES, REFERENCE_PATTERN, dedupeKey, makeReference, normalizeReference,
} from '../lib/requestRef.ts';

const base = {
  restaurant_id: '11111111-1111-1111-1111-111111111111',
  customer_email: 'cliente.prova@example.com',
  date: '2026-12-12',
  time: '20:00',
  party_size: 25,
};

test('il riferimento ha il formato OSP- seguito da 6 caratteri leggibili', () => {
  for (let i = 0; i < 2000; i++) {
    const ref = makeReference();
    assert.match(ref, REFERENCE_PATTERN);
    assert.doesNotMatch(ref.slice(4), /[01OIL]/);
  }
});

// Prima: 20.000 riferimenti senza nessuna collisione. Con 31^6 combinazioni la probabilità di
// almeno una collisione è circa il 20% (paradosso del compleanno), quindi il test falliva a caso.
// Ora: su 2.000 riferimenti al massimo una collisione (probabilità di fallimento sotto 1 su 100.000).
// I doppioni veri li ferma comunque il database (indice unico).
test('riferimenti casuali quasi sempre diversi (al massimo 1 collisione su 2.000)', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(makeReference());
  assert.ok(seen.size >= 1999, `collisioni: ${2000 - seen.size}`);
});

test('il generatore casuale è sostituibile (deterministico nei test)', () => {
  assert.equal(makeReference(() => 0), 'OSP-222222');
});

test('normalizeReference accetta minuscole, spazi e prefisso mancante', () => {
  assert.equal(normalizeReference('osp-7k3q9m'), 'OSP-7K3Q9M');
  assert.equal(normalizeReference(' OSP 7K3 Q9M '), 'OSP-7K3Q9M');
  assert.equal(normalizeReference('7k3q9m'), 'OSP-7K3Q9M');
  assert.equal(normalizeReference('OSP-7K3Q9'), null);
  assert.equal(normalizeReference('OSP-0OIL11'), null);
});

test('reinvio identico → stessa chiave', () => {
  assert.equal(dedupeKey(base), dedupeKey({ ...base }));
});

test('email con maiuscole o spazi e ora senza zero iniziale → stessa chiave', () => {
  const k = dedupeKey({ ...base, time: '9:30' });
  assert.equal(k, dedupeKey({ ...base, time: '09:30' }));
  assert.equal(dedupeKey(base), dedupeKey({ ...base, customer_email: '  Cliente.Prova@Example.COM ' }));
});

test('cambia data, ora, persone, email o locale → chiave diversa', () => {
  const k = dedupeKey(base);
  assert.notEqual(k, dedupeKey({ ...base, date: '2026-12-13' }));
  assert.notEqual(k, dedupeKey({ ...base, time: '20:30' }));
  assert.notEqual(k, dedupeKey({ ...base, party_size: 24 }));
  assert.notEqual(k, dedupeKey({ ...base, customer_email: 'altro@example.com' }));
  // Due locali: la stessa richiesta dello stesso cliente resta separata.
  assert.notEqual(k, dedupeKey({ ...base, restaurant_id: '22222222-2222-2222-2222-222222222222' }));
});

test('la chiave non contiene dati personali in chiaro', () => {
  const k = dedupeKey(base);
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.ok(!k.includes('example'));
});

test('solo in attesa e confermate bloccano un nuovo invio', () => {
  assert.deepEqual([...ACTIVE_STATUSES], ['pending', 'confirmed']);
});
