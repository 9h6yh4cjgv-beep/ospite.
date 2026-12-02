import { NextResponse } from 'next/server';
import { getOwnedRestaurant } from './restaurants';
import { userFromRequest } from './supabase';
import type { Restaurant } from './types';

/** Verifica il login e restituisce il locale del ristoratore, oppure una risposta di errore. */
export async function requireOwner(req: Request): Promise<{ restaurant: Restaurant } | { error: NextResponse }> {
  const user = await userFromRequest(req);
  if (!user) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) };
  const restaurant = await getOwnedRestaurant(user.id);
  if (!restaurant) return { error: NextResponse.json({ error: 'no_restaurant', email: user.email }, { status: 404 }) };
  return { restaurant };
}
