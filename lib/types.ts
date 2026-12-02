export type Slot = { open: string; close: string };
export type WeekDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type Restaurant = {
  id: string;
  owner_id: string | null;
  slug: string;
  name: string;
  description: string;
  address: string;
  phone: string;
  notify_email: string;
  locale: string;
  currency: string;
  timezone: string;
  opening_hours: Partial<Record<WeekDay, Slot[]>>;
  seats_per_slot: number;
  slot_minutes: number;
  max_party_size: number;
  extra_info: string;
  assistant_tone: string;
  monthly_message_limit: number;
  active: boolean;
  tagline: string;
  about: string;
  brand_color: string;
  hero_image: string | null;
  email: string;
  menu: MenuCategory[];
};

export type MenuItem = { name: string; description?: string; price: number; vegetarian?: boolean };
export type MenuCategory = { category: string; items: MenuItem[] };

export type Package = {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  price_per_person: number;
  min_guests: number;
  max_guests: number | null;
  active: boolean;
  sort_order: number;
};

export type RequestStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export type BookingRequest = {
  id: string;
  restaurant_id: string;
  kind: 'table' | 'event';
  status: RequestStatus;
  date: string;
  time: string;
  party_size: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  package_id: string | null;
  estimated_total: number | null;
  notes: string;
  owner_message: string;
  language: string;
  /** Riferimento visibile al cliente, es. OSP-7K3Q9M. Null solo per righe antecedenti alla migrazione. */
  reference: string | null;
  /** Impronta di locale+email+data+ora+persone: riconosce i reinvii. */
  dedupe_key: string | null;
  created_at: string;
};
