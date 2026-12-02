import { notFound } from 'next/navigation';
import { getRestaurantBySlug } from '@/lib/restaurants';
import ChatWidget from './ChatWidget';

export const dynamic = 'force-dynamic';

export default async function WidgetPage({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string; color?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const r = await getRestaurantBySlug(slug);
  if (!r) notFound();
  const color = /^#[0-9a-fA-F]{6}$/.test(sp.color ?? '') ? sp.color! : '#213c32';
  return <ChatWidget slug={r.slug} name={r.name} lang={sp.lang || r.locale} color={color} />;
}
