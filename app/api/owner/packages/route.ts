import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/owner';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(req: Request) {
  const ctx = await requireOwner(req);
  if ('error' in ctx) return ctx.error;
  const b = await req.json().catch(() => ({}));
  const price = Number(b.price_per_person);
  const name = String(b.name ?? '').trim();
  if (!name || !(price > 0)) return NextResponse.json({ error: 'bad_input' }, { status: 400 });

  const { data, error } = await supabaseAdmin().from('packages').insert({
    restaurant_id: ctx.restaurant.id,
    name: name.slice(0, 80),
    description: String(b.description ?? '').slice(0, 400),
    price_per_person: price,
    min_guests: Math.max(1, Number(b.min_guests) || 1),
    max_guests: Number(b.max_guests) > 0 ? Number(b.max_guests) : null,
    sort_order: Number(b.sort_order) || 99,
  }).select().single();
  if (error) return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  return NextResponse.json({ package: data });
}
