import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

/** Richieste di demo dalla home: finiscono nella tabella leads e ti arriva un'email. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ ok: true }); // bot: ignora in silenzio

  const name = String(b.restaurant_name ?? '').trim().slice(0, 120);
  const city = String(b.city ?? '').trim().slice(0, 80);
  const email = String(b.email ?? '').trim().slice(0, 200);
  if (!name || !city || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'bad_input' }, { status: 400 });
  }

  const { error } = await supabaseAdmin().from('leads').insert({ restaurant_name: name, city, email, source: 'home' });
  if (error) {
    console.error('[leads]', error);
    return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  }

  const to = process.env.LEADS_NOTIFY_EMAIL;
  if (to && process.env.RESEND_API_KEY) {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Ospite <onboarding@resend.dev>',
        to: [to],
        reply_to: email,
        subject: `Nuova richiesta demo: ${name} (${city})`,
        text: `Locale: ${name}\nCittà: ${city}\nEmail: ${email}`,
      }),
    }).catch((e) => console.error('[leads email]', e));
  }
  return NextResponse.json({ ok: true });
}
