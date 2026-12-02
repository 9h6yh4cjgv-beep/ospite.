'use client';

import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/i18n';

type Msg = { role: 'user' | 'assistant'; content: string };

export default function ChatWidget({ slug, name, lang, color }: { slug: string; name: string; lang: string; color: string }) {
  const s = t(lang);
  const storageKey = `ospite-chat-${slug}`;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // La conversazione resta finché la scheda è aperta (sessionStorage), così ricaricare la pagina non la perde.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) setMessages(JSON.parse(saved));
    } catch { /* storage non disponibile */ }
  }, [storageKey]);

  // Il sito può precompilare un messaggio (es. dal pulsante di un pacchetto).
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === 'ospite:prefill' && typeof e.data.text === 'string') {
        setInput(e.data.text.slice(0, 500));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(messages)); } catch { /* ignora */ }
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next: Msg[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, lang, messages: next }),
      });
      const data = await res.json();
      setMessages([...next, { role: 'assistant', content: data.reply || s.error }]);
    } catch {
      setMessages([...next, { role: 'assistant', content: s.error }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-root" style={{ ['--brand' as string]: color }}>
      <header className="w-head">
        <div>
          <strong>{name}</strong>
          <span>{s.widgetTitle}</span>
        </div>
        <button aria-label="Chiudi" onClick={() => window.parent.postMessage('ospite:close', '*')}>×</button>
      </header>

      <div className="w-body">
        <div className="w-msg assistant">{s.greeting(name)}</div>
        {messages.map((m, i) => (
          <div key={i} className={`w-msg ${m.role}`}>{m.content}</div>
        ))}
        {busy && <div className="w-msg assistant w-typing"><span /><span /><span /></div>}
        <div ref={endRef} />
      </div>

      <form className="w-form" onSubmit={send}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={s.placeholder}
          maxLength={2000}
          aria-label={s.placeholder}
        />
        <button type="submit" disabled={busy || !input.trim()}>{s.send}</button>
      </form>
      <a className="w-foot" href="https://getospite.com" target="_blank" rel="noreferrer">{s.poweredBy}</a>
    </div>
  );
}
