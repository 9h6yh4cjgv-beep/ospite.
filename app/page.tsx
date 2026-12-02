import type { Metadata } from 'next';
import DemoForm from './DemoForm';
import './styles/home.css';

export const metadata: Metadata = {
  title: 'Ospite — La tua trattoria prenota anche a mezzanotte',
  description:
    'Ti facciamo il sito e ci mettiamo dentro un assistente che risponde ai clienti, controlla i posti e prepara tavoli ed eventi.',
};

const d = (s: number) => ({ animationDelay: `${s}s` });

export default function Home() {
  return (
    <div className="oh">
      <header className="hero">
        <div className="wrap">
          <nav>
            <a className="logo" href="/">ospite<i>.</i></a>
            <ul>
              <li><a href="#notte">Come funziona</a></li>
              <li><a href="#ricevi">Cosa ricevi</a></li>
              <li><a href="#prezzi">Prezzi</a></li>
              <li><a href="/r/la-corte">Esempio di sito</a></li>
            </ul>
            <a className="btn" href="/dashboard">Area ristoratore</a>
          </nav>
          <div className="hero-grid">
            <div>
              <h1>La tua trattoria prenota anche a mezzanotte.</h1>
              <p className="lead">
                Ti facciamo il sito e ci mettiamo dentro un assistente che risponde ai clienti, controlla i posti e
                prepara tavoli ed eventi. Tu confermi con un tocco dal telefono.
              </p>
              <div className="ctas">
                <a className="btn solid" href="#demo">Voglio la demo del mio locale</a>
                <a className="btn" href="#notte">Guarda come funziona</a>
              </div>
            </div>
            <div className="stage anim" aria-label="Esempio: un cliente prenota per 10 persone a mezzanotte">
              <div className="phone"><div className="screen">
                <div className="bar"><span>23:48</span><span>●●● 5G</span></div>
                <div className="chathead">
                  <div className="av">R</div>
                  <div><b>Trattoria da Rosa</b><span>Assistente, risponde subito</span></div>
                </div>
                <div className="msgs">
                  <div className="m u" style={d(0.3)}>Ciao, sono Francesco. Tavolo per 10 il 15 dicembre alle 20? Budget 25-30 sterline a testa<small>23:48</small></div>
                  <div className="m" style={d(1.2)}>Ciao Francesco! Martedì 15 alle 20:00 c&apos;è posto per 10. Per il vostro budget vi consiglio:</div>
                  <div className="offer" style={d(1.9)}>
                    <b>Pizza party</b>
                    <div><span>Pizza, bibita e dolce</span><span>£28 a testa</span></div>
                    <div><span>10 ospiti</span><span>£280 in tutto</span></div>
                  </div>
                  <div className="m u" style={d(2.6)}>Perfetto, prenotiamo!<small>23:49</small></div>
                  <div className="m" style={d(3.1)}>Fatto. Ti arriva un&apos;email ora e la conferma del locale domattina.</div>
                </div>
              </div></div>
              <div className="ticket" role="img" aria-label="Comanda della nuova richiesta">
                <h3>Nuova richiesta</h3>
                <dl>
                  <dt>Cliente</dt><dd>Francesco</dd>
                  <dt>Quando</dt><dd>Mar 15 dic, 20:00</dd>
                  <dt>Ospiti</dt><dd>10</dd>
                  <dt>Pacchetto</dt><dd>Pizza party</dd>
                  <dt>Totale</dt><dd>£280</dd>
                </dl>
                <div className="st">In attesa della tua conferma</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="night" id="notte">
        <div className="wrap">
          <h2>Mentre dormi, il tavolo è già preparato.</h2>
          <p className="sub">
            La voglia di uscire a cena arriva quando il locale è chiuso. L&apos;assistente la prende al volo, e la
            mattina trovi tutto pronto da confermare.
          </p>
          <div className="clock">
            <div className="stop"><time>23:48</time><h3>Il cliente scrive</h3><p>Dal sito del tuo locale, in italiano o in inglese, senza scaricare app.</p></div>
            <div className="stop"><time>23:49</time><h3>L&apos;assistente organizza</h3><p>Controlla orari e coperti, propone il pacchetto giusto per il budget, raccoglie nome ed email.</p></div>
            <div className="stop morning"><time>07:30</time><h3>Tu confermi</h3><p>La richiesta ti aspetta in dashboard e via email. Un tocco per confermare o rifiutare.</p></div>
            <div className="stop morning"><time>07:31</time><h3>Il cliente è avvisato</h3><p>Riceve l&apos;email di conferma con data, ora, ospiti e indirizzo.</p></div>
          </div>
        </div>
      </section>

      <section className="sec" id="ricevi">
        <div className="wrap two">
          <div>
            <h2>Tutto quello che serve, pronto in pochi giorni.</h2>
            <ul className="list">
              <li>
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="var(--red)" strokeWidth="2" /><path d="M3 9h18" stroke="var(--red)" strokeWidth="2" /></svg>
                <div><b>Il sito del tuo locale</b><span>Foto, menu, orari e indirizzo, bello su telefono. Se ce l&apos;hai già, aggiungiamo solo la chat.</span></div>
              </li>
              <li>
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="var(--red)" strokeWidth="2" strokeLinejoin="round" /></svg>
                <div><b>L&apos;assistente per le prenotazioni</b><span>Conosce i tuoi orari, i coperti e i pacchetti per gruppi. Non conferma mai al posto tuo.</span></div>
              </li>
              <li>
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V9m7 10V5m7 14v-7" stroke="var(--red)" strokeWidth="2.4" strokeLinecap="round" /></svg>
                <div><b>La tua dashboard</b><span>Richieste, conferme, pacchetti e orari in un posto solo, dal telefono o dal computer.</span></div>
              </li>
            </ul>
          </div>
          <div className="dash" aria-label="Esempio di dashboard">
            <header><b>Richieste</b><span>Trattoria da Rosa</span></header>
            <div className="req"><div className="day">15<small>dic</small></div><div><b>Francesco · 10 ospiti</b><span>20:00, Pizza party, £280</span></div><span className="tag w">Da confermare</span></div>
            <div className="req"><div className="day">18<small>dic</small></div><div><b>Giulia · 24 ospiti</b><span>19:30, Cena aziendale, £960</span></div><span className="tag w">Da confermare</span></div>
            <div className="req"><div className="day">12<small>dic</small></div><div><b>Marco · 4 ospiti</b><span>20:30, tavolo</span></div><span className="tag ok">Confermata</span></div>
            <div className="req"><div className="day">13<small>dic</small></div><div><b>Sara · 2 ospiti</b><span>13:00, tavolo, una celiaca</span></div><span className="tag ok">Confermata</span></div>
          </div>
        </div>
      </section>

      <section className="sec price" id="prezzi">
        <div className="wrap">
          <h2>Un prezzo da trattoria, non da catena.</h2>
          <div className="plans">
            <div className="plan">
              <h3>Sito e installazione</h3>
              <div className="n">£249 <small>una volta</small></div>
              <ul><li>Sito su misura con menu e foto</li><li>Assistente configurato sui tuoi orari e pacchetti</li><li>Online in 5 giorni</li></ul>
            </div>
            <div className="plan">
              <h3>Assistente e dashboard</h3>
              <div className="n">£39 <small>al mese</small></div>
              <ul><li>Prenotazioni e richieste illimitate</li><li>Email automatiche ai clienti</li><li>Disdici quando vuoi</li></ul>
            </div>
          </div>
          <div className="vs">
            <div><b>Nessuna commissione a coperto</b>Le prenotazioni sono tue, non di un portale.</div>
            <div><b>Il cliente resta sul tuo sito</b>Nessuna app da scaricare, nessun concorrente accanto.</div>
            <div><b>Gruppi ed eventi</b>Compleanni, cene aziendali, pacchetti su misura.</div>
          </div>
          <p className="fine">Prezzi indicativi di lancio, da confermare.</p>
        </div>
      </section>

      <section className="sec" id="demo">
        <div className="wrap">
          <h2>Guarda il tuo locale con Ospite.</h2>
          <p style={{ color: 'var(--soft)', maxWidth: '36em', marginTop: 14 }}>
            Lasciaci il nome del locale: entro 48 ore ti mandiamo una demo gratuita del sito con l&apos;assistente già dentro.
          </p>
          <DemoForm />
        </div>
      </section>

      <footer><div className="wrap"><span>ospite. Automazioni per l&apos;ospitalità</span><span>ciao@getospite.com</span></div></footer>
    </div>
  );
}
