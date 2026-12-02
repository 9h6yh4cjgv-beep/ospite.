import type { Metadata } from 'next';
import Script from 'next/script';
import { notFound } from 'next/navigation';
import { nowInTz, weekdayOf } from '@/lib/availability';
import { money } from '@/lib/i18n';
import { getRestaurantBySlug } from '@/lib/restaurants';
import { supabaseAdmin } from '@/lib/supabase';
import { inkFor, tableSceneSvg } from '@/lib/tableScene';
import type { Package, WeekDay } from '@/lib/types';
import '../../styles/site.css';

export const dynamic = 'force-dynamic';

const DAYS: { key: WeekDay; it: string; en: string }[] = [
  { key: 'mon', it: 'Lunedì', en: 'Monday' }, { key: 'tue', it: 'Martedì', en: 'Tuesday' },
  { key: 'wed', it: 'Mercoledì', en: 'Wednesday' }, { key: 'thu', it: 'Giovedì', en: 'Thursday' },
  { key: 'fri', it: 'Venerdì', en: 'Friday' }, { key: 'sat', it: 'Sabato', en: 'Saturday' },
  { key: 'sun', it: 'Domenica', en: 'Sunday' },
];

const copy = {
  it: {
    menu: 'Menu', events: 'Gruppi ed eventi', hours: 'Orari e indirizzo', book: 'Prenota', bookTable: 'Prenota un tavolo',
    seeMenu: 'Guarda il menu', menuIntro: 'Cambia con le stagioni. Chiedi al personale per allergie e intolleranze.',
    eventsTitle: 'Compleanni, cene di lavoro, tavolate', eventsIntro: (max: number) => `Fino a ${max} persone. Scegli un pacchetto e chiedi all'assistente: controlla subito se c'è posto.`,
    perPerson: 'a persona', min: (n: number) => `Minimo ${n} persone.`, ask: 'Chiedi per questa data',
    askMsg: (p: string) => `Vorrei informazioni sul pacchetto ${p}`, hoursTitle: 'Orari', where: 'Dove siamo',
    closed: 'Chiuso', today: 'oggi', openToday: 'Aperto oggi', closedToday: 'Oggi chiuso, prenota per i prossimi giorni',
    veg: 'Vegetariano', by: 'Sito e prenotazioni con Ospite',
  },
  en: {
    menu: 'Menu', events: 'Groups & events', hours: 'Hours & address', book: 'Book', bookTable: 'Book a table',
    seeMenu: 'See the menu', menuIntro: 'It changes with the seasons. Ask our staff about allergies.',
    eventsTitle: 'Birthdays, work dinners, big tables', eventsIntro: (max: number) => `Up to ${max} guests. Pick a package and ask our assistant: it checks availability straight away.`,
    perPerson: 'per person', min: (n: number) => `Minimum ${n} guests.`, ask: 'Ask about a date',
    askMsg: (p: string) => `I'd like information about the ${p} package`, hoursTitle: 'Opening hours', where: 'Find us',
    closed: 'Closed', today: 'today', openToday: 'Open today', closedToday: 'Closed today, book for the next few days',
    veg: 'Vegetarian', by: 'Website and bookings by Ospite',
  },
};

async function load(slug: string) {
  const r = await getRestaurantBySlug(slug);
  if (!r) return null;
  const { data } = await supabaseAdmin().from('packages').select('*')
    .eq('restaurant_id', r.id).eq('active', true).order('sort_order');
  return { r, packages: (data ?? []) as Package[] };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) return { title: 'Ospite' };
  return {
    title: d.r.name,
    description: d.r.tagline || d.r.description,
    openGraph: { title: d.r.name, description: d.r.tagline || d.r.description, images: d.r.hero_image ? [d.r.hero_image] : undefined },
  };
}

export default async function RestaurantSite({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  const { r, packages } = d;
  const lang = r.locale?.startsWith('en') ? 'en' : 'it';
  const t = copy[lang];
  const brand = /^#[0-9a-f]{6}$/i.test(r.brand_color || '') ? r.brand_color : '#e7a51d';
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || '';

  const todayKey = weekdayOf(nowInTz(r.timezone).date);
  const fmtSlots = (k: WeekDay) => (r.opening_hours[k] ?? []).map((s) => `${s.open}–${s.close}`).join(', ');
  const todaySlots = fmtSlots(todayKey);
  const mapsUrl = r.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name} ${r.address}`)}` : '';

  return (
    <div className="tt" style={{ ['--brand' as string]: brand, ['--brandink' as string]: inkFor(brand) }}>
      <header className="top"><div className="wrap">
        <a className="brand" href="#">{r.name}</a>
        <nav>
          {r.menu?.length > 0 && <a href="#menu">{t.menu}</a>}
          {packages.length > 0 && <a href="#eventi">{t.events}</a>}
          <a href="#orari">{t.hours}</a>
        </nav>
        <button className="btn solid" data-ospite-open="">{t.book}</button>
      </div></header>

      <section className="hero"><div className="wrap">
        <div>
          <span className="open">
            {todaySlots
              ? <><i />{t.openToday} {todaySlots}</>
              : <><i style={{ background: '#b33' }} />{t.closedToday}</>}
          </span>
          <h1>{r.name}</h1>
          {(r.tagline || r.description) && <p>{r.tagline || r.description}</p>}
          <div className="ctas">
            <button className="btn solid" data-ospite-open="">{t.bookTable}</button>
            {r.menu?.length > 0 && <a className="btn" href="#menu">{t.seeMenu}</a>}
          </div>
        </div>
        <div className="scene">
          {r.hero_image
            ? <img src={r.hero_image} alt={r.name} />
            : <div style={{ position: 'absolute', inset: 0 }} dangerouslySetInnerHTML={{ __html: tableSceneSvg() }} />}
        </div>
      </div></section>

      {r.menu?.length > 0 && (
        <section className="sec" id="menu"><div className="wrap">
          <h2>{t.menu}</h2>
          <p className="intro">{t.menuIntro}</p>
          {r.about && <p className="about">{r.about}</p>}
          <div className="menu">
            {r.menu.map((c) => (
              <div className="cat" key={c.category}>
                <h3>{c.category}</h3>
                {c.items.map((i) => (
                  <div className="dish" key={i.name}>
                    <b>{i.name}{i.vegetarian && <span className="v" title={t.veg}>V</span>}</b>
                    <span className="dots" />
                    <span className="p">{money(Number(i.price), r.currency, r.locale)}</span>
                    {i.description && <small>{i.description}</small>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div></section>
      )}

      {packages.length > 0 && (
        <section className="sec events" id="eventi"><div className="wrap">
          <h2>{t.eventsTitle}</h2>
          <p className="intro">{t.eventsIntro(r.max_party_size)}</p>
          <div className="pk">
            {packages.map((p) => (
              <div className="pkg" key={p.id}>
                <h3>{p.name}</h3>
                <div className="n">{money(Number(p.price_per_person), r.currency, r.locale)} <small>{t.perPerson}</small></div>
                <p>{p.description} {t.min(p.min_guests)}</p>
                <button className="btn" data-ospite-open={t.askMsg(p.name)}>{t.ask}</button>
              </div>
            ))}
          </div>
        </div></section>
      )}

      <section className="sec" id="orari"><div className="wrap info">
        <div>
          <h2>{t.hoursTitle}</h2>
          <table aria-label={t.hoursTitle}><tbody>
            {DAYS.map((day) => {
              const slots = fmtSlots(day.key);
              const isToday = day.key === todayKey;
              return (
                <tr key={day.key} className={isToday ? 'today' : ''}>
                  <td>{day[lang]}{isToday ? ` (${t.today})` : ''}</td>
                  <td className={slots ? '' : 'closed'}>{slots || t.closed}</td>
                </tr>
              );
            })}
          </tbody></table>
        </div>
        <div className="where">
          <h2>{t.where}</h2>
          <svg viewBox="0 0 400 170" aria-hidden="true"><rect width="400" height="170" rx="14" fill="rgba(255,255,255,.45)" /><path d="M0 120 C120 100 240 140 400 96" stroke="#fff" strokeWidth="16" fill="none" /><path d="M150 0 L190 170" stroke="#fff" strokeWidth="12" /><path d="M300 0 L280 170" stroke="#fff" strokeWidth="8" /><g transform="translate(184 92)"><path d="M0 0c-14-18-20-26-20-36a20 20 0 0 1 40 0c0 10-6 18-20 36z" fill="#c8321e" /><circle cy="-36" r="7" fill="#fff" /></g></svg>
          {r.address && (mapsUrl ? <a href={mapsUrl} target="_blank" rel="noreferrer"><b>{r.address}</b></a> : <b>{r.address}</b>)}
          {r.phone && <a href={`tel:${r.phone.replace(/\s/g, '')}`}>{r.phone}</a>}
          {r.email && <a href={`mailto:${r.email}`}>{r.email}</a>}
        </div>
      </div></section>

      <footer><div className="wrap">
        <span>© {new Date().getFullYear()} {r.name}</span>
        <a href={appUrl || '/'} style={{ textDecoration: 'none' }}>{t.by}</a>
      </div></footer>

      <Script src="/widget.js" data-restaurant={r.slug} data-color="#c8321e" data-lang={lang} strategy="afterInteractive" />
    </div>
  );
}
