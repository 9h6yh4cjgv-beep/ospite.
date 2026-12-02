export type Lang = 'it' | 'en';

export function lang(code: string | undefined | null): Lang {
  return code?.toLowerCase().startsWith('en') ? 'en' : 'it';
}

export function money(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(lang(locale) === 'en' ? 'en-GB' : 'it-IT', {
    style: 'currency',
    currency,
  }).format(amount);
}

export function longDate(isoDate: string, locale: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(lang(locale) === 'en' ? 'en-GB' : 'it-IT', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

const strings = {
  it: {
    widgetTitle: 'Assistente',
    placeholder: 'Scrivi un messaggio…',
    send: 'Invia',
    greeting: (name: string) =>
      `Ciao! Sono l'assistente di ${name}. Posso aiutarti a prenotare un tavolo, organizzare un evento o rispondere a domande su orari e menu.`,
    error: 'Qualcosa è andato storto. Riprova tra poco o contatta direttamente il locale.',
    limit: 'L\'assistente non è disponibile in questo momento. Contatta direttamente il locale.',
    poweredBy: 'con Ospite',
    reference: 'Riferimento della richiesta',
    referenceHint: 'Conservalo: il locale lo usa per ritrovare la tua richiesta. Non è ancora una conferma.',
  },
  en: {
    widgetTitle: 'Assistant',
    placeholder: 'Type a message…',
    send: 'Send',
    greeting: (name: string) =>
      `Hi! I'm the assistant for ${name}. I can help you book a table, plan an event or answer questions about opening hours and the menu.`,
    error: 'Something went wrong. Please try again shortly or contact the restaurant directly.',
    limit: 'The assistant is unavailable right now. Please contact the restaurant directly.',
    poweredBy: 'by Ospite',
    reference: 'Request reference',
    referenceHint: 'Keep it: the restaurant uses it to find your request. This is not a confirmation yet.',
  },
};

export function t(locale: string) {
  return strings[lang(locale)];
}
