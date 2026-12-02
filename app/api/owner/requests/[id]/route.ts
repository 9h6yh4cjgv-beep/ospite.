import { NextResponse } from 'next/server';
import { emailDecision } from '@/lib/email';
import { requireOwner } from '@/lib/owner';
import { supabaseAdmin } from '@/lib/supabase';
import type { BookingRequest, Package } from '@/lib/types';

const ALLOWED = ['confirmed', 'rejected', 'cancelled'] as const;

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireOwner(req);
  if ('error' in ctx) return ctx.error;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const status = body.status as (typeof ALLOWED)[number];
  if (!ALLOWED.includes(status)) return NextResponse.json({ error: 'bad_status' }, { status: 400 });

  const db = supabaseAdmin();
  const { data, error } = await db
    .from('requests')
    .update({ status, owner_message: String(body.owner_message ?? '').slice(0, 1000), updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('restaurant_id', ctx.restaurant.id) // un ristoratore tocca solo le proprie richieste
    .select()
    .single();
  // Riconfermare una richiesta chiusa mentre ne esiste già una attiva identica violerebbe l'indice dei reinvii.
  if (error?.code === '23505') return NextResponse.json({ error: 'duplicate_active' }, { status: 409 });
  if (error || !data) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const q = data as BookingRequest;
  let pkg: Package | null = null;
  if (q.package_id) {
    const { data: p } = await db.from('packages').select('*').eq('id', q.package_id).maybeSingle();
    pkg = (p as Package) ?? null;
  }
  if (body.notify !== false) await emailDecision(ctx.restaurant, q, pkg).catch((e) => console.error('[email]', e));

  return NextResponse.json({ request: q });
}
