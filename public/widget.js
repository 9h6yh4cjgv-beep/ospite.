/*!
 * Ospite · chat per il sito del ristorante
 * Installazione: incolla prima di </body>
 *   <script src="https://getospite.com/widget.js" data-restaurant="la-corte" data-color="#213c32" defer></script>
 * Facoltativi: data-lang="it|en", data-label="Prenota"
 */
(function () {
  var script = document.currentScript || document.querySelector('script[data-restaurant][src*="widget.js"]');
  if (!script || window.__ospiteLoaded) return;
  window.__ospiteLoaded = true;

  var slug = script.getAttribute('data-restaurant');
  if (!slug) { console.warn('[Ospite] manca data-restaurant'); return; }
  var origin = new URL(script.src).origin;
  var color = script.getAttribute('data-color') || '#213c32';
  var lang = script.getAttribute('data-lang') || (navigator.language || 'it').slice(0, 2);
  var label = script.getAttribute('data-label') || (lang === 'en' ? 'Book / Ask' : 'Prenota / Chiedi');

  var css = '' +
    '.ospite-btn{position:fixed;right:20px;bottom:20px;z-index:2147483000;border:0;border-radius:999px;padding:14px 20px;' +
    'font:600 15px/1 system-ui,sans-serif;color:#fff;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.2)}' +
    '.ospite-frame{position:fixed;right:20px;bottom:84px;z-index:2147483000;width:380px;height:580px;max-height:calc(100vh - 110px);' +
    'border:0;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.25);background:#fff;display:none}' +
    '.ospite-open .ospite-frame{display:block}' +
    '@media (max-width:480px){.ospite-frame{right:0;bottom:0;width:100%;height:100%;max-height:100%;border-radius:0}' +
    '.ospite-open .ospite-btn{display:none}}';
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var wrap = document.createElement('div');
  var btn = document.createElement('button');
  btn.className = 'ospite-btn';
  btn.style.background = color;
  btn.type = 'button';
  btn.textContent = label;
  btn.setAttribute('aria-expanded', 'false');

  var frame = document.createElement('iframe');
  frame.className = 'ospite-frame';
  frame.title = label;
  frame.loading = 'lazy';
  frame.src = origin + '/widget/' + encodeURIComponent(slug) +
    '?lang=' + encodeURIComponent(lang) + '&color=' + encodeURIComponent(color);

  function toggle(open) {
    var isOpen = typeof open === 'boolean' ? open : !wrap.classList.contains('ospite-open');
    wrap.classList.toggle('ospite-open', isOpen);
    btn.setAttribute('aria-expanded', String(isOpen));
    btn.textContent = isOpen ? '×' : label;
  }
  btn.addEventListener('click', function () { toggle(); });
  window.addEventListener('message', function (e) {
    if (e.origin === origin && e.data === 'ospite:close') toggle(false);
  });

  // Testo da precompilare nella chat (es. "Vorrei info sul pacchetto Pizza party").
  var loaded = false, pending = '';
  function prefill(text) {
    if (!text) return;
    if (loaded) frame.contentWindow.postMessage({ type: 'ospite:prefill', text: text }, origin);
    else pending = text;
  }
  frame.addEventListener('load', function () { loaded = true; if (pending) { prefill(pending); pending = ''; } });

  // API per il sito: window.Ospite.open() oppure qualsiasi elemento con data-ospite-open="testo facoltativo".
  window.Ospite = { open: function (text) { toggle(true); prefill(text); }, close: function () { toggle(false); } };
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-ospite-open]') : null;
    if (!el) return;
    e.preventDefault();
    window.Ospite.open(el.getAttribute('data-ospite-open'));
  });

  wrap.appendChild(frame);
  wrap.appendChild(btn);
  document.body.appendChild(wrap);
})();
