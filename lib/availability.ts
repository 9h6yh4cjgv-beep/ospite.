import { supabaseAdmin } from './supabase';
import type { Restaurant, WeekDay } from './types';

const DAYS: WeekDay[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SITTING_MINUTES = 90; // quanto resta occupato un tavolo, in media
const LAST_ORDER_BEFORE_CLOSE = 45;

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Data e ora "di adesso" nel fuso orario del locale. */
export function nowInTz(timezone: string): { date: string; time: string; weekday: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'long', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    weekday: get('weekday'),
  };
}

export function weekdayOf(isoDate: string): WeekDay {
  const [y, m, d] = isoDate.split('-').map(Number);
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export type AvailabilityResult = {
  available: boolean;
  reason?: 'invalid' | 'past' | 'closed' | 'outside_hours' | 'too_many_guests' | 'full';
  seats_left?: number;
  opening_hours_that_day?: string;
  alternatives?: string[];
};

export async function checkAvailability(
  r: Restaurant, date: string, time: string, partySize: number,
): Promise<AvailabilityResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-2]\d:[0-5]\d$/.test(time) || partySize < 1) {
    return { available: false, reason: 'invalid' };
  }
  const now = nowInTz(r.timezone);
  if (date < now.date || (date === now.date && time <= now.time)) {
    return { available: false, reason: 'past' };
  }
  if (partySize > r.max_party_size) return { available: false, reason: 'too_many_guests' };

  const slots = r.opening_hours[weekdayOf(date)] ?? [];
  const hoursText = slots.map((s) => `${s.open}-${s.close}`).join(', ');
  if (slots.length === 0) return { available: false, reason: 'closed' };

  const t = toMin(time);
  const inHours = slots.some((s) => t >= toMin(s.open) && t <= toMin(s.close) - LAST_ORDER_BEFORE_CLOSE);
  if (!inHours) return { available: false, reason: 'outside_hours', opening_hours_that_day: hoursText };

  const { data } = await supabaseAdmin()
    .from('requests')
    .select('time, party_size')
    .eq('restaurant_id', r.id)
    .eq('date', date)
    .in('status', ['pending', 'confirmed']);
  const booked = (data ?? []) as { time: string; party_size: number }[];

  const seatsTakenAt = (minute: number) =>
    booked
      .filter((b) => Math.abs(toMin(b.time) - minute) < SITTING_MINUTES)
      .reduce((sum, b) => sum + b.party_size, 0);

  const left = r.seats_per_slot - seatsTakenAt(t);
  if (left >= partySize) return { available: true, seats_left: left, opening_hours_that_day: hoursText };

  // Propone fino a 3 orari alternativi lo stesso giorno.
  const alternatives: string[] = [];
  for (const s of slots) {
    for (let m = toMin(s.open); m <= toMin(s.close) - LAST_ORDER_BEFORE_CLOSE; m += r.slot_minutes) {
      if (alternatives.length >= 3) break;
      if (m === t) continue;
      if (date === now.date && m <= toMin(now.time)) continue;
      if (r.seats_per_slot - seatsTakenAt(m) >= partySize) {
        alternatives.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
      }
    }
  }
  return { available: false, reason: 'full', alternatives, opening_hours_that_day: hoursText };
}
