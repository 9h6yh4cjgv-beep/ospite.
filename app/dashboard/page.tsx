'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { longDate, money } from '@/lib/i18n';
import { supabaseBrowser } from '@/lib/supabase';
import type { BookingRequest, Package, Restaurant, Slot, WeekDay } from '@/lib/types';

type Data = {
  restaurant: Restaurant;
  packages: Package[];
  requests: BookingRequest[];
  usage: { month: string; messages: number; limit: number };
};

const DAYS: [WeekDay, string][] = [
  ['mon', 'Lunedì'], ['tue', 'Martedì'], ['wed', 'Mercoledì'], ['thu', 'Giovedì'],
  ['fri', 'Venerdì'], ['sat', 'Sabato'], ['sun', 'Domenica'],
];
const STATUS_IT: Record<string, string> = { pending: 'In attesa', confirmed: 'Confermata', rejected: 'Rifiutata', cancelled: 'Annullata' };

export default function Dashboard() {
  const supabase = supabaseBrowser();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  if (!ready) return <main className="login"><p className="muted">Caricamento…</p></main>;
  if (!session) return <Login />;
  return <Panel token={session.access_token} email={session.user.email ?? ''} onLogout={() => supabase.auth.signOut()} />;
}

function Login() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email, options: { emailRedirectTo: `${window.location.origin}/dashboard`, shouldCreateUser: true },
    });
    if (error) setErr('Non è stato possibile inviare il link. Controlla l\'email e riprova.');
    else setSent(true);
  }

  return (
    <main className="login">
      <a href="/" className="logo" style={{ textDecoration: 'none' }}>ospite<span style={{ color: 'var(--accent)' }}>.</span></a>
      <h1>Area ristoratore</h1>
      {sent ? (
        <p className="notice">Ti abbiamo inviato un link di accesso a <b>{email}</b>. Aprilo da questo dispositivo.</p>
      ) : (
        <form onSubmit={submit}>
          <p className="muted">Inserisci la tua email: ti mandiamo un link per entrare, senza password.</p>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@ristorante.com" />
          <button className="btn" type="submit">Inviami il link</button>
          {err && <p style={{ color: 'var(--bad)' }}>{err}</p>}
        </form>
      )}
    </main>
  );
}

function Panel({ token, email, onLogout }: { token: string; email: string; onLogout: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'requests' | 'packages' | 'settings'>('requests');

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const res = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers || {}) },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(json.error || 'error'), { status: res.status });
    return json;
  }, [token]);

  const load = useCallback(async () => {
    try { setData(await api('/api/owner/me')); setError(''); }
    catch (e) { setError((e as Error).message); }
  }, [api]);

  useEffect(() => {
    load();
    const id = setInterval(load, 60_000); // aggiorna ogni minuto
    return () => clearInterval(id);
  }, [load]);

  if (error === 'no_restaurant') {
    return (
      <main className="login">
        <h1>Quasi fatto</h1>
        <p className="notice">Il tuo account ({email}) non è ancora collegato a un locale. Scrivici e lo attiviamo, oppure
          collegalo dal database come indicato nella guida.</p>
        <button className="btn ghost" onClick={onLogout}>Esci</button>
      </main>
    );
  }
  if (!data) return <main className="login"><p className="muted">{error ? 'Errore di caricamento. Riprova.' : 'Caricamento…'}</p></main>;

  const r = data.restaurant;
  return (
    <main className="dash">
      <div className="dash-top">
        <div>
          <span className="kicker">Area ristoratore</span>
          <h1 style={{ margin: 0 }}>{r.name}</h1>
        </div>
        <button className="btn ghost small" onClick={onLogout}>Esci</button>
      </div>

      <Stats data={data} />

      <div className="tabs" role="tablist">
        <button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>Richieste</button>
        <button className={tab === 'packages' ? 'on' : ''} onClick={() => setTab('packages')}>Pacchetti</button>
        <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>Locale e installazione</button>
      </div>

      {tab === 'requests' && <Requests data={data} api={api} reload={load} />}
      {tab === 'packages' && <Packages data={data} api={api} reload={load} />}
      {tab === 'settings' && <Settings data={data} api={api} reload={load} />}
    </main>
  );
}

function Stats({ data }: { data: Data }) {
  const r = data.restaurant;
  const pending = data.requests.filter((q) => q.status === 'pending');
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = data.requests.filter((q) => q.status === 'confirmed' && q.date >= today);
  const openValue = pending.reduce((s, q) => s + Number(q.estimated_total || 0), 0);
  return (
    <div className="stats">
      <div className="stat"><b>{pending.length}</b><span>Da confermare</span></div>
      <div className="stat"><b>{upcoming.length}</b><span>Confermate in arrivo</span></div>
      <div className="stat"><b>{money(openValue, r.currency, r.locale)}</b><span>Valore richieste aperte</span></div>
      <div className="stat"><b>{data.usage.messages}</b><span>Messaggi chat ({data.usage.limit} max/mese)</span></div>
    </div>
  );
}

type Api = (path: string, init?: RequestInit) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function Requests({ data, api, reload }: { data: Data; api: Api; reload: () => void }) {
  const [filter, setFilter] = useState<'pending' | 'upcoming' | 'all'>('pending');
  const today = new Date().toISOString().slice(0, 10);
  const list = useMemo(() => data.requests.filter((q) =>
    filter === 'pending' ? q.status === 'pending'
      : filter === 'upcoming' ? q.status === 'confirmed' && q.date >= today
        : true), [data.requests, filter, today]);

  return (
    <section>
      <div className="tabs">
        <button className={filter === 'pending' ? 'on' : ''} onClick={() => setFilter('pending')}>Da confermare</button>
        <button className={filter === 'upcoming' ? 'on' : ''} onClick={() => setFilter('upcoming')}>Confermate</button>
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Tutte</button>
      </div>
      {list.length === 0 && <p className="muted">Nessuna richiesta qui per ora.</p>}
      {list.map((q) => <RequestCard key={q.id} q={q} data={data} api={api} reload={reload} />)}
    </section>
  );
}

function RequestCard({ q, data, api, reload }: { q: BookingRequest; data: Data; api: Api; reload: () => void }) {
  const r = data.restaurant;
  const pkg = data.packages.find((p) => p.id === q.package_id);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function decide(status: 'confirmed' | 'rejected' | 'cancelled') {
    if (status !== 'confirmed' && !confirm('Confermi? Il cliente riceverà un\'email.')) return;
    setBusy(true);
    try { await api(`/api/owner/requests/${q.id}`, { method: 'PATCH', body: JSON.stringify({ status, owner_message: msg }) }); reload(); }
    catch { alert('Operazione non riuscita, riprova.'); }
    finally { setBusy(false); }
  }

  return (
    <article className="req">
      <div className="req-head">
        <h3>{q.customer_name} · {q.party_size} {q.party_size === 1 ? 'ospite' : 'ospiti'}</h3>
        {q.reference && <code className="req-ref" title="Riferimento comunicato al cliente">{q.reference}</code>}
        <span className={`badge ${q.status}`}>{STATUS_IT[q.status]}</span>
      </div>
      <p className="req-meta">
        {q.kind === 'event' ? 'Evento' : 'Tavolo'} · {longDate(q.date, 'it')} alle {q.time}
        {pkg && <> · {pkg.name}</>}
        {q.estimated_total ? <> · {money(Number(q.estimated_total), r.currency, 'it')}</> : null}
      </p>
      <p className="req-meta">
        <a href={`mailto:${q.customer_email}`}>{q.customer_email}</a>
        {q.customer_phone && <> · <a href={`tel:${q.customer_phone}`}>{q.customer_phone}</a></>}
      </p>
      {q.notes && <p style={{ margin: '6px 0' }}>“{q.notes}”</p>}
      {q.owner_message && <p className="muted" style={{ margin: '6px 0' }}>Tuo messaggio: {q.owner_message}</p>}

      {q.status === 'pending' && (
        <>
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Messaggio per il cliente (facoltativo)" />
          <div className="req-actions">
            <button className="btn ok small" disabled={busy} onClick={() => decide('confirmed')}>Conferma</button>
            <button className="btn bad small" disabled={busy} onClick={() => decide('rejected')}>Rifiuta</button>
          </div>
        </>
      )}
      {q.status === 'confirmed' && (
        <div className="req-actions">
          <button className="btn ghost small" disabled={busy} onClick={() => decide('cancelled')}>Annulla prenotazione</button>
        </div>
      )}
    </article>
  );
}

function Packages({ data, api, reload }: { data: Data; api: Api; reload: () => void }) {
  const r = data.restaurant;
  const [form, setForm] = useState({ name: '', description: '', price_per_person: '', min_guests: '8' });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/api/owner/packages', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', description: '', price_per_person: '', min_guests: '8' });
      reload();
    } catch { alert('Controlla nome e prezzo.'); }
  }
  async function toggle(p: Package) {
    await api(`/api/owner/packages/${p.id}`, { method: 'PATCH', body: JSON.stringify({ active: !p.active }) });
    reload();
  }

  return (
    <section>
      <p className="muted">L&apos;assistente propone solo i pacchetti attivi, scegliendo quello adatto al budget del cliente.</p>
      {data.packages.map((p) => (
        <article className="req" key={p.id} style={{ opacity: p.active ? 1 : 0.55 }}>
          <div className="req-head">
            <h3>{p.name} · {money(Number(p.price_per_person), r.currency, r.locale)} a persona</h3>
            <button className="btn ghost small" onClick={() => toggle(p)}>{p.active ? 'Disattiva' : 'Attiva'}</button>
          </div>
          <p className="req-meta">{p.description} · minimo {p.min_guests} ospiti</p>
        </article>
      ))}
      <form className="card" onSubmit={add} style={{ marginTop: 16 }}>
        <h3>Nuovo pacchetto</h3>
        <div className="form-row">
          <label>Nome<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pizza party" /></label>
          <label>Prezzo a persona ({r.currency})<input required type="number" min="1" step="0.5" value={form.price_per_person} onChange={(e) => setForm({ ...form, price_per_person: e.target.value })} /></label>
          <label>Minimo ospiti<input type="number" min="1" value={form.min_guests} onChange={(e) => setForm({ ...form, min_guests: e.target.value })} /></label>
        </div>
        <div className="form-row">
          <label>Cosa include<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Pizza a scelta, bibita e dolce" /></label>
        </div>
        <button className="btn small" type="submit">Aggiungi</button>
      </form>
    </section>
  );
}

// Menu come testo semplice: una riga "# Categoria", poi "Piatto | descrizione | prezzo | v" (v = vegetariano).
const menuToText = (menu: Restaurant['menu']) => (menu ?? []).map((c) =>
  `# ${c.category}\n${c.items.map((i) => [i.name, i.description ?? '', i.price, i.vegetarian ? 'v' : ''].join(' | ').replace(/( \| )+$/, '')).join('\n')}`).join('\n\n');
const textToMenu = (txt: string) => {
  const out: { category: string; items: { name: string; description: string; price: number; vegetarian: boolean }[] }[] = [];
  for (const raw of txt.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) { out.push({ category: line.replace(/^#+/, '').trim(), items: [] }); continue; }
    if (!out.length) out.push({ category: 'Menu', items: [] });
    const [name, description = '', price = '0', veg = ''] = line.split('|').map((s) => s.trim());
    out[out.length - 1].items.push({ name, description, price: Number(price.replace(',', '.').replace(/[^\d.]/g, '')) || 0, vegetarian: /^v/i.test(veg) });
  }
  return out;
};

const hoursToText = (slots: Slot[] | undefined) => (slots ?? []).map((s) => `${s.open}-${s.close}`).join(', ');
const textToHours = (txt: string): Slot[] | null => {
  if (!txt.trim()) return [];
  const out: Slot[] = [];
  for (const part of txt.split(',')) {
    const m = part.trim().match(/^([0-2]?\d)[:.]([0-5]\d)\s*-\s*([0-2]?\d)[:.]([0-5]\d)$/);
    if (!m) return null;
    out.push({ open: `${m[1].padStart(2, '0')}:${m[2]}`, close: `${m[3].padStart(2, '0')}:${m[4]}` });
  }
  return out;
};

function Settings({ data, api, reload }: { data: Data; api: Api; reload: () => void }) {
  const r = data.restaurant;
  const [f, setF] = useState({
    name: r.name, description: r.description, address: r.address, phone: r.phone, notify_email: r.notify_email,
    extra_info: r.extra_info, seats_per_slot: String(r.seats_per_slot), max_party_size: String(r.max_party_size),
    locale: r.locale, currency: r.currency, timezone: r.timezone,
    tagline: r.tagline ?? '', about: r.about ?? '', email: r.email ?? '',
    brand_color: r.brand_color || '#e7a51d', hero_image: r.hero_image ?? '',
  });
  const [menuText, setMenuText] = useState(menuToText(r.menu));
  const [hours, setHours] = useState<Record<string, string>>(
    Object.fromEntries(DAYS.map(([d]) => [d, hoursToText(r.opening_hours[d])])));
  const [saved, setSaved] = useState('');
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const snippet = `<script src="${appUrl}/widget.js" data-restaurant="${r.slug}" data-color="#213c32" defer></script>`;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const opening_hours: Record<string, Slot[]> = {};
    for (const [d, label] of DAYS) {
      const parsed = textToHours(hours[d]);
      if (!parsed) { alert(`Orario non valido per ${label}. Esempio: 12:00-14:30, 19:00-22:30`); return; }
      opening_hours[d] = parsed;
    }
    try {
      await api('/api/owner/restaurant', { method: 'PATCH', body: JSON.stringify({ ...f, opening_hours, menu: textToMenu(menuText) }) });
      setSaved('Salvato.'); reload(); setTimeout(() => setSaved(''), 2500);
    } catch { alert('Salvataggio non riuscito.'); }
  }

  const field = (key: keyof typeof f, label: string, type = 'text') => (
    <label>{label}<input type={type} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></label>
  );

  return (
    <section>
      <div className="install" style={{ marginTop: 0, marginBottom: 16 }}>
        <strong>Installa la chat sul tuo sito</strong>
        <p style={{ margin: '4px 0 0', opacity: .85 }}>Incolla questa riga prima di &lt;/body&gt; (o in &quot;codice personalizzato&quot; su Wix, WordPress, Squarespace).</p>
        <code>{snippet}</code>
        <button className="btn ghost small" style={{ marginTop: 12, color: '#fff', borderColor: '#fff' }}
          onClick={() => navigator.clipboard.writeText(snippet)}>Copia</button>
      </div>

      <form className="card" onSubmit={save}>
        <h3>Il locale</h3>
        <div className="form-row">{field('name', 'Nome')}{field('phone', 'Telefono')}{field('notify_email', 'Email per gli avvisi', 'email')}</div>
        <div className="form-row">{field('address', 'Indirizzo')}{field('description', 'Descrizione breve')}</div>
        <div className="form-row">
          <label>Informazioni per l&apos;assistente (menu, allergie, parcheggio, animali…)
            <textarea rows={4} value={f.extra_info} onChange={(e) => setF({ ...f, extra_info: e.target.value })} />
          </label>
        </div>

        <h3>Il sito</h3>
        <p className="muted" style={{ fontSize: 13 }}>
          Il tuo sito è su <a href={`/r/${r.slug}`} target="_blank" rel="noreferrer">{appUrl}/r/{r.slug}</a>
        </p>
        <div className="form-row">
          {field('tagline', 'Frase di presentazione')}
          {field('email', 'Email pubblica', 'email')}
          <label>Colore principale<input type="color" value={f.brand_color} onChange={(e) => setF({ ...f, brand_color: e.target.value })} style={{ height: 42, padding: 4 }} /></label>
        </div>
        <div className="form-row">
          {field('hero_image', 'Foto principale (link https, facoltativo)', 'url')}
          {field('about', 'La vostra storia (facoltativo)')}
        </div>
        <div className="form-row">
          <label>Menu: una riga &quot;# Categoria&quot;, poi &quot;Piatto | descrizione | prezzo | v&quot; (v = vegetariano)
            <textarea rows={10} value={menuText} onChange={(e) => setMenuText(e.target.value)}
              placeholder={'# Primi\nSpaghetti al pomodoro | San Marzano e basilico | 13 | v'} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14 }} />
          </label>
        </div>

        <h3>Capienza e orari</h3>
        <div className="form-row">{field('seats_per_slot', 'Coperti per fascia oraria', 'number')}{field('max_party_size', 'Gruppo massimo', 'number')}</div>
        <p className="muted" style={{ fontSize: 13 }}>Scrivi le fasce separate da virgola, es. 12:00-14:30, 19:00-22:30. Lascia vuoto se chiuso.</p>
        <div className="form-row">
          {DAYS.map(([d, label]) => (
            <label key={d}>{label}<input value={hours[d]} onChange={(e) => setHours({ ...hours, [d]: e.target.value })} placeholder="chiuso" /></label>
          ))}
        </div>

        <h3>Paese</h3>
        <div className="form-row">
          <label>Lingua<select value={f.locale} onChange={(e) => setF({ ...f, locale: e.target.value })}>
            <option value="it">Italiano</option><option value="en">English</option></select></label>
          <label>Valuta<select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>
            <option value="GBP">Sterline (GBP)</option><option value="EUR">Euro (EUR)</option><option value="USD">Dollari (USD)</option></select></label>
          {field('timezone', 'Fuso orario (es. Europe/London)')}
        </div>
        <button className="btn" type="submit">Salva</button> <span className="muted">{saved}</span>
      </form>
    </section>
  );
}
