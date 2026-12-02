import { NextResponse } from 'next/server';
import { runAgent, type ChatMessage } from '@/lib/agent';
import { t } from '@/lib/i18n';
import { getRestaurantBySlug } from '@/lib/restaurants';
import { supabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';
export const maxDuration = 30;

// Freno semplice contro abusi: massimo 20 messaggi al minuto per indirizzo (per istanza del server).
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((x) => now - x < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}

export async function POST(req: Request) {
  let body: { slug?: string; messages?: ChatMessage[]; lang?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  const restaurant = await getRestaurantBySlug(String(body.slug ?? ''));
  if (!restaurant) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const strings = t(body.lang || restaurant.locale);

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return NextResponse.json({ reply: strings.limit }, { status: 429 });

  const history = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  // L'API vuole che la conversazione inizi con il cliente.
  while (history.length && history[0].role !== 'user') history.shift();
  if (!history.length || history[history.length - 1].role !== 'user') {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }

  // Tetto mensile di messaggi per locale (controllo dei costi AI).
  const month = new Date().toISOString().slice(0, 7);
  const { data: count } = await supabaseAdmin().rpc('increment_usage', { p_restaurant: restaurant.id, p_month: month });
  if (typeof count === 'number' && count > restaurant.monthly_message_limit) {
    return NextResponse.json({ reply: strings.limit });
  }

  try {
    const { reply, request } = await runAgent(restaurant, history, body.lang || restaurant.locale);
    return NextResponse.json({
      reply: reply || strings.error,
      request_id: request?.id ?? null,
      reference: request?.reference ?? null,
    });
  } catch (e) {
    console.error('[chat]', e);
    return NextResponse.json({ reply: strings.error }, { status: 500 });
  }
}
