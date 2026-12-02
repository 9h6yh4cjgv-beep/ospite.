import { lang, longDate, money } from './i18n';
import type { BookingRequest, Package, Restaurant } from './types';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function send(to: string, subject: string, html: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn('[email] RESEND_API_KEY mancante: email non inviata a', to);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || 'Ospite <onboarding@resend.dev>',
      to: [to], subject, html, reply_to: replyTo,
    }),
  });
  if (!res.ok) console.error('[email] invio fallito', res.status, await res.text());
}

/** " · OSP-7K3Q9M" per gli oggetti delle email, vuoto se manca. */
const refTag = (q: BookingRequest) => (q.reference ? ` · ${q.reference}` : '');

const wrap = (body: string) =>
  `<div style="font-family:Georgia,serif;max-width:520px;margin:auto;color:#213c32;line-height:1.5">${body}
   <p style="font-size:12px;color:#888;margin-top:32px">Ospite · automazioni per l'ospitalità</p></div>`;

function summary(r: Restaurant, q: BookingRequest, pkg?: Package | null) {
  const en = lang(q.language) === 'en';
  const rows: [string, string][] = [];
  if (q.reference) rows.push([en ? 'Reference' : 'Riferimento', q.reference]);
  rows.push(
    [en ? 'Date' : 'Data', longDate(q.date, q.language)],
    [en ? 'Time' : 'Ora', q.time],
    [en ? 'Guests' : 'Ospiti', String(q.party_size)],
  );
  if (pkg) rows.push([en ? 'Package' : 'Pacchetto', `${pkg.name} · ${money(pkg.price_per_person, r.currency, q.language)}/${en ? 'person' : 'persona'}`]);
  if (q.estimated_total) rows.push([en ? 'Estimated total' : 'Totale indicativo', money(q.estimated_total, r.currency, q.language)]);
  if (q.notes) rows.push([en ? 'Notes' : 'Note', q.notes]);
  return `<table style="border-collapse:collapse">${rows
    .map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#666">${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join('')}</table>`;
}

/** Al cliente: richiesta ricevuta (non ancora confermata). */
export async function emailRequestReceived(r: Restaurant, q: BookingRequest, pkg?: Package | null) {
  const en = lang(q.language) === 'en';
  await send(
    q.customer_email,
    (en ? `${r.name}: request received` : `${r.name}: richiesta ricevuta`) + refTag(q),
    wrap(`<h2>${esc(r.name)}</h2>
      <p>${en ? `Hi ${esc(q.customer_name)}, thank you! We've received your request. The restaurant will confirm it shortly.` : `Ciao ${esc(q.customer_name)}, grazie! Abbiamo ricevuto la tua richiesta. Il locale te la confermerà a breve.`}</p>
      ${summary(r, q, pkg)}`),
    r.notify_email,
  );
}

/** Al ristoratore: nuova richiesta da gestire. */
export async function emailOwnerNewRequest(r: Restaurant, q: BookingRequest, pkg?: Package | null) {
  const app = process.env.NEXT_PUBLIC_APP_URL || '';
  await send(
    r.notify_email,
    `Nuova richiesta: ${q.kind === 'event' ? 'evento' : 'tavolo'} per ${q.party_size}, ${q.date} ${q.time}${refTag(q)}`,
    wrap(`<h2>Nuova richiesta da ${esc(q.customer_name)}</h2>
      ${summary(r, { ...q, language: 'it' }, pkg)}
      <p>Email: ${esc(q.customer_email)}${q.customer_phone ? ` · Tel: ${esc(q.customer_phone)}` : ''}</p>
      <p><a href="${app}/dashboard" style="background:#213c32;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Apri la dashboard</a></p>`),
    q.customer_email,
  );
}

/** Al cliente: esito deciso dal ristoratore. */
export async function emailDecision(r: Restaurant, q: BookingRequest, pkg?: Package | null) {
  const en = lang(q.language) === 'en';
  const ok = q.status === 'confirmed';
  const title = ok ? (en ? 'Booking confirmed' : 'Prenotazione confermata') : (en ? 'Booking not available' : 'Prenotazione non disponibile');
  const text = ok
    ? (en ? `Great news, ${esc(q.customer_name)}: your booking is confirmed. See you soon!` : `Ottime notizie, ${esc(q.customer_name)}: la tua prenotazione è confermata. Ti aspettiamo!`)
    : (en ? `Sorry ${esc(q.customer_name)}, we can't accept this request.` : `Ci dispiace ${esc(q.customer_name)}, non possiamo accettare questa richiesta.`);
  await send(
    q.customer_email,
    `${r.name}: ${title.toLowerCase()}${refTag(q)}`,
    wrap(`<h2>${esc(title)}</h2><p>${text}</p>
      ${q.owner_message ? `<p style="border-left:3px solid #213c32;padding-left:12px">${esc(q.owner_message)}</p>` : ''}
      ${summary(r, q, pkg)}
      ${r.address ? `<p>${esc(r.address)}${r.phone ? ` · ${esc(r.phone)}` : ''}</p>` : ''}`),
    r.notify_email,
  );
}
