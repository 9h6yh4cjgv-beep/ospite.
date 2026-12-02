import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/owner';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const ctx = await requireOwner(req);
  if ('error' in ctx) return ctx.error;
  const r = ctx.restaurant;
  const db = supabaseAdmin();

  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const month = new Date().toISOString().slice(0, 7);
  const [packages, requests, usage] = await Promise.all([
    db.from('packages').select('*').eq('restaurant_id', r.id).order('sort_order'),
    db.from('requests').select('*').eq('restaurant_id', r.id).gte('date', since)
      .order('date', { ascending: true }).order('time', { ascending: true }).limit(500),
    db.from('usage_monthly').select('messages').eq('restaurant_id', r.id).eq('month', month).maybeSingle(),
  ]);

  return NextResponse.json({
    restaurant: r,
    packages: packages.data ?? [],
    requests: requests.data ?? [],
    usage: { month, messages: usage.data?.messages ?? 0, limit: r.monthly_message_limit },
  });
}
