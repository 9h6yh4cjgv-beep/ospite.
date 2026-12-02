import type { Metadata, Viewport } from 'next';
import './globals.css';

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://getospite.com';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: 'Ospite — Meno messaggi. Più ospiti.',
  description: 'Un assistente sul sito del tuo ristorante che risponde, prenota tavoli e organizza eventi, anche di notte.',
  openGraph: {
    title: 'Ospite — Meno messaggi. Più tempo per i tuoi ospiti.',
    description: 'Assistente digitale, eventi e prenotazioni per il tuo ristorante.',
    images: ['/ospite-social.png'],
    siteName: 'Ospite',
  },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#213c32' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
