'use client';

import { useState } from 'react';

export default function DemoForm() {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState('sending');
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurant_name: f.get('restaurant_name'),
          city: f.get('city'),
          email: f.get('email'),
          website: f.get('website'), // campo trappola per i bot, deve restare vuoto
        }),
      });
      setState(res.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  }

  if (state === 'done') {
    return <p className="ok-msg">Ricevuto. Ti scriviamo entro 48 ore con la demo del tuo locale.</p>;
  }

  return (
    <>
      <form className="demo" onSubmit={submit}>
        <label htmlFor="f-name">Nome del locale<input id="f-name" name="restaurant_name" required placeholder="Trattoria da Rosa" /></label>
        <label htmlFor="f-city">Città<input id="f-city" name="city" required placeholder="Londra" /></label>
        <label htmlFor="f-mail">Email<input id="f-mail" name="email" type="email" required placeholder="rosa@email.com" /></label>
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
        <button className="btn solid" type="submit" disabled={state === 'sending'}>
          {state === 'sending' ? 'Invio…' : 'Richiedi la demo'}
        </button>
      </form>
      {state === 'error' && <p style={{ color: 'var(--red)', marginTop: 12 }}>Invio non riuscito. Riprova o scrivici a ciao@getospite.com.</p>}
    </>
  );
}
