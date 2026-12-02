const venue = 'f05cb05b-c769-4cea-8383-622233886212';
const url = new URL(window.location.href);
url.searchParams.set('ospite_prova', venue);
history.replaceState(null, '', url);
const widget = document.createElement('script');
widget.src = 'https://ospite-ingresso.q7z529rxy8.chatgpt.site/ospite.js';
widget.dataset.locale = venue;
const errorBox = document.getElementById('errore');
widget.onerror = () => { errorBox.textContent = 'Impossibile caricare Ospite. Ricarica la pagina per riprovare.'; };
document.head.appendChild(widget);
document.getElementById('apri').addEventListener('click', () => {
  const toggle = document.querySelector('[data-ospite-mounted="'+venue+'"]')?.shadowRoot?.getElementById('toggle');
  if (!toggle) { errorBox.textContent = 'Ospite si sta caricando. Riprova tra un momento.'; return; }
  errorBox.textContent = '';
  if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
  else toggle.focus();
});
