// Richiesta del servizio in due passaggi (public/richiedi.html, scritta da strumenti/sito/sito.mjs).
// Senza questo script il modulo mostra entrambe le parti e si invia lo stesso a /api/servizio.
// Con lo script: passo 1 (il locale) → Avanti → passo 2 (il contatto) → invio in JSON e pagina di conferma.
(function () {
  "use strict";
  var modulo = document.getElementById("richiesta");
  if (!modulo || !window.fetch || !window.FormData) return;
  var passi = [document.getElementById("passo-1"), document.getElementById("passo-2")];
  var avanti = document.getElementById("avanti");
  var indietro = document.getElementById("indietro");
  var invia = document.getElementById("invia");
  var segno = document.getElementById("segno-passo");
  var stato = document.getElementById("stato-invio");
  var CAMPI_PASSO_1 = ["locale", "citta", "tipo", "sito"];
  var MESSAGGI = {
    locale: "Scrivi il nome del locale.",
    citta: "Scrivi la città.",
    tipo: "Scegli il tipo di locale.",
    sito: "Il sito non sembra un indirizzo valido: per esempio trattoria-esempio.it.",
    nome: "Scrivi il tuo nome.",
    email: "Scrivi un'email valida, per esempio nome@esempio.it.",
    telefono: "Il telefono può avere solo cifre, spazi e il segno +.",
    messaggio: "Il messaggio è troppo lungo.",
    informativa: "Per inviare, spunta la casella dell'informativa."
  };

  function mostraErrore(testo) {
    stato.textContent = testo;
    stato.classList.add("visibile");
    stato.focus();
  }
  function nascondiErrore() {
    stato.textContent = "";
    stato.classList.remove("visibile");
  }
  function segna(campi) {
    var tutti = modulo.querySelectorAll("input, select, textarea");
    for (var i = 0; i < tutti.length; i++) tutti[i].removeAttribute("aria-invalid");
    for (var j = 0; j < campi.length; j++) {
      var c = modulo.elements[campi[j]];
      if (c) c.setAttribute("aria-invalid", "true");
    }
  }
  function mostraPasso(n, sposta) {
    passi[0].hidden = n !== 1;
    passi[1].hidden = n !== 2;
    segno.textContent = "Passo " + n + " di 2";
    if (sposta) passi[n - 1].querySelector("h2").focus();
  }
  // Controlla i campi indicati con le regole dell'HTML; segna quelli sbagliati e dice cosa correggere.
  function controlla(nomi) {
    var sbagliati = [];
    for (var i = 0; i < nomi.length; i++) {
      var c = modulo.elements[nomi[i]];
      if (!c) continue;
      if (nomi[i] === "sito" && c.value.trim() && !/^(https?:\/\/)?[^\s\/.]+\.[^\s]+$/i.test(c.value.trim())) sbagliati.push("sito");
      else if (!c.checkValidity()) sbagliati.push(nomi[i]);
    }
    segna(sbagliati);
    if (sbagliati.length) {
      mostraErrore(sbagliati.map(function (n) { return MESSAGGI[n]; }).join(" "));
      return false;
    }
    nascondiErrore();
    return true;
  }

  // Campagna da cui arriva la persona: utm_campaign di questa pagina, oppure della pagina del nostro sito
  // da cui è arrivata (es. servizio.html?utm_campaign=a-it → link «Richiedi»). Il server la ricontrolla.
  function campagna() {
    var trovata = new URLSearchParams(window.location.search).get("utm_campaign");
    if (!trovata && document.referrer) {
      try {
        var r = new URL(document.referrer);
        if (r.origin === window.location.origin) trovata = r.searchParams.get("utm_campaign");
      } catch (e) { trovata = null; }
    }
    return trovata ? trovata.trim().toLowerCase().slice(0, 60) : "";
  }
  if (modulo.elements.origine && window.URLSearchParams) modulo.elements.origine.value = campagna();

  modulo.classList.add("a-passi");
  segno.hidden = false;
  avanti.hidden = false;
  indietro.hidden = false;
  mostraPasso(1, false);

  avanti.addEventListener("click", function () {
    if (controlla(CAMPI_PASSO_1)) mostraPasso(2, true);
  });
  indietro.addEventListener("click", function () {
    nascondiErrore();
    mostraPasso(1, true);
  });

  modulo.addEventListener("submit", function (evento) {
    evento.preventDefault();
    if (!controlla(CAMPI_PASSO_1)) { mostraPasso(1, false); return; }
    if (!controlla(["nome", "email", "telefono", "messaggio", "informativa"])) return;
    var dati = {};
    new FormData(modulo).forEach(function (valore, nome) { dati[nome] = valore; });
    invia.disabled = true;
    invia.textContent = "Invio…";
    fetch(modulo.action, {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify(dati)})
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (corpo) { return {ok: r.ok, corpo: corpo}; });
      })
      .then(function (esito) {
        if (esito.ok) { window.location.href = "/grazie.html"; return; }
        var campi = esito.corpo.campi || [];
        segna(campi);
        var primo = campi.filter(function (n) { return CAMPI_PASSO_1.indexOf(n) >= 0; }).length ? 1 : 2;
        mostraPasso(primo, false);
        mostraErrore(campi.length ? campi.map(function (n) { return MESSAGGI[n] || ""; }).join(" ") : (esito.corpo.error || "Invio non riuscito. Riprova più tardi."));
      })
      .catch(function () {
        mostraErrore("Invio non riuscito: controlla la connessione e riprova.");
      })
      .then(function () {
        invia.disabled = false;
        invia.textContent = "Invia la richiesta";
      });
  });
})();
