import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/owner';
import { supabaseAdmin } from '@/lib/supabase';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOwner(req);
  if ('error' in ctx) return ctx.error;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));

  const patch: Record<string, unknown> = {};
  if (typeof b.active === 'boolean') patch.active = b.active;
  if (typeof b.name === 'string' && b.name.trim()) patch.name = b.name.trim().slice(0, 80);
  if (typeof b.description === 'string') patch.description = b.description.slice(0, 400);
  if (Number(b.price_per_person) > 0) patch.price_per_person = Number(b.price_per_person);
  if (Number(b.min_guests) > 0) patch.min_guests = Number(b.min_guests);
  if (!Object.keys(patch).length) return NextResponse.json({ error: 'nothing_to_update' }, { status: 400 });

  const { data, error } = await supabaseAdmin().from('packages').update(patch)
    .eq('id', id).eq('restaurant_id', ctx.restaurant.id).select().single();
  if (error || !data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ package: data });
}
