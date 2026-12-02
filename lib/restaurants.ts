import { supabaseAdmin } from './supabase';
import type { Restaurant } from './types';

export async function getRestaurantBySlug(slug: string): Promise<Restaurant | null> {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  const { data } = await supabaseAdmin().from('restaurants').select('*').eq('slug', slug).eq('active', true).maybeSingle();
  return (data as Restaurant) ?? null;
}

export async function getOwnedRestaurant(userId: string): Promise<Restaurant | null> {
  const { data } = await supabaseAdmin().from('restaurants').select('*').eq('owner_id', userId).limit(1).maybeSingle();
  return (data as Restaurant) ?? null;
}
