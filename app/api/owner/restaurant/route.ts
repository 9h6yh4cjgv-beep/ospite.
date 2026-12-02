import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/owner';
import { supabaseAdmin } from '@/lib/supabase';
import type { Slot, WeekDay } from '@/lib/types';

const DAYS: WeekDay[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const TEXT_FIELDS = ['name', 'description', 'address', 'phone', 'notify_email', 'extra_info', 'assistant_tone', 'tagline', 'about', 'email'] as const;

function cleanMenu(v: unknown) {
  if (!Array.isArray(v)) return null;
  return v.slice(0, 20).map((c) => ({
    category: String(c?.category ?? '').slice(0, 60),
    items: (Array.isArray(c?.items) ? c.items : []).slice(0, 60).map((i: Record<string, unknown>) => ({
      name: String(i?.name ?? '').slice(0, 100),
      description: String(i?.description ?? '').slice(0, 200),
      price: Number(i?.price) || 0,
      vegetarian: Boolean(i?.vegetarian),
    })).filter((i: { name: string }) => i.name),
  })).filter((c) => c.category && c.items.length);
}

function validHours(v: unknown): v is Partial<Record<WeekDay, Slot[]>> {
  if (!v || typeof v !== 'object') return false;
  return Object.entries(v as Record<string, unknown>).every(([day, slots]) =>
    DAYS.includes(day as WeekDay) && Array.isArray(slots) && slots.every((s) =>
      s && /^[0-2]\d:[0-5]\d$/.test((s as Slot).open) && /^[0-2]\d:[0-5]\d$/.test((s as Slot).close) && (s as Slot).open < (s as Slot).close));
}

export async function PATCH(req: Request) {
  const ctx = await requireOwner(req);
  if ('error' in ctx) return ctx.error;
  const b = await req.json().catch(() => ({}));

  const patch: Record<string, unknown> = {};
  for (const f of TEXT_FIELDS) if (typeof b[f] === 'string') patch[f] = b[f].slice(0, 2000);
  if (Number(b.seats_per_slot) > 0) patch.seats_per_slot = Math.round(Number(b.seats_per_slot));
  if (Number(b.max_party_size) > 0) patch.max_party_size = Math.round(Number(b.max_party_size));
  if (b.locale === 'it' || b.locale === 'en') patch.locale = b.locale;
  if (typeof b.currency === 'string' && /^[A-Z]{3}$/.test(b.currency)) patch.currency = b.currency;
  if (typeof b.timezone === 'string') {
    try { new Intl.DateTimeFormat('en', { timeZone: b.timezone }); patch.timezone = b.timezone; } catch { /* fuso non valido */ }
  }
  if (typeof b.brand_color === 'string' && /^#[0-9a-fA-F]{6}$/.test(b.brand_color)) patch.brand_color = b.brand_color;
  if (typeof b.hero_image === 'string') {
    const u = b.hero_image.trim();
    if (u === '') patch.hero_image = null;
    else if (/^https:\/\/\S+$/.test(u)) patch.hero_image = u.slice(0, 500);
  }
  if (b.menu !== undefined) {
    const menu = cleanMenu(b.menu);
    if (!menu) return NextResponse.json({ error: 'bad_menu' }, { status: 400 });
    patch.menu = menu;
  }
  if (b.opening_hours !== undefined) {
    if (!validHours(b.opening_hours)) return NextResponse.json({ error: 'bad_hours' }, { status: 400 });
    patch.opening_hours = b.opening_hours;
  }

  const { data, error } = await supabaseAdmin().from('restaurants').update(patch).eq('id', ctx.restaurant.id).select().single();
  if (error) return NextResponse.json({ error: 'save_failed' }, { status: 500 });
  return NextResponse.json({ restaurant: data });
}
