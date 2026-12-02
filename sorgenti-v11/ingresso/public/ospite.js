// Embed the public guest assistant on the restaurant's configured domain.
(() => {
  const script = document.currentScript;
  if (!script || !/^[0-9a-f-]{36}$/i.test(script.dataset.locale || "")) return;
  const key = script.dataset.locale;
  const endpoint = new URL("/api/widget/" + key, script.src);
  const testLink = new URL(window.location.href).searchParams.get("ospite_prova") === key;
  if (testLink) endpoint.searchParams.set("test","1");
  function mount() {
    if (document.querySelector('[data-ospite-mounted="' + key + '"]')) return;
    const host = document.createElement("div");
    host.dataset.ospiteMounted = key;
    const ui = host.attachShadow({mode:"open"});
    ui.innerHTML = `<style>:host{all:initial;position:fixed;bottom:16px;right:16px;z-index:2147483000;font:16px/1.45 system-ui,sans-serif;color:#20392f}*{box-sizing:border-box}button,input,textarea{font:inherit;color:inherit}button{cursor:pointer;border:1px solid #b6c5bb;border-radius:9px;padding:9px 13px;background:white}button:disabled{opacity:.65}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #ad633a;outline-offset:2px}#toggle,.send{background:#20392f;color:white;border-color:#20392f}#toggle{float:right;border-radius:24px}section{width:min(340px,calc(100vw - 32px));padding:18px;border:1px solid #c9d4c9;border-radius:16px;background:#fff;box-shadow:0 9px 33px #20392f33;max-height:calc(92dvh - 62px);overflow:auto;margin:0 0 8px}h2{font:500 23px/1.25 Georgia,serif;margin:0 0 12px}p{margin:10px 0;white-space:pre-line}input,textarea{width:100%;background:white;border:1px solid #b8c2b9;border-radius:5px;padding:7px;margin-top:3px}label{display:block;font-size:14px;margin-top:8px}.actions{display:flex;gap:6px;flex-wrap:wrap}form button{margin-top:12px}[hidden]{display:none!important}</style>
      <section id="panel" aria-label="Assistente del locale" hidden>
        <h2 id="title" tabindex="-1">Assistente Ospite</h2>
        <p id="test-note" hidden>Prova del widget · usa dati fittizi.</p><p id="message" role="status"></p>
        <div class="actions" id="choices" hidden><button id="info" type="button">Informazioni</button><button id="event" type="button">Gruppi ed eventi</button></div>
        <form hidden><label>Nome<input name="contact" autocomplete="name" maxlength="120" required></label>
          <label>Email per la risposta<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
          <label>Data dell’evento<input type="date" name="eventDate" required></label>
          <label>Numero di ospiti<input type="number" name="guests" min="1" max="10000" required></label>
          <label>Richieste particolari (facoltativo)<textarea name="notes" maxlength="1200" rows="2"></textarea></label>
          <button class="send" type="submit">Invia al locale</button></form>
      </section><button id="toggle" type="button" aria-controls="panel" aria-expanded="false">Chiedi al locale</button>`;
    document.body.append(host);
    const byId=id=>ui.getElementById(id);
    const panel=byId("panel"), toggle=byId("toggle"), msg=byId("message"), form=ui.querySelector("form");
    byId("test-note").hidden = !testLink;
    const receive=async options=>{
      const res=await fetch(endpoint,{...options,credentials:"omit",cache:"no-store"});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||"Servizio temporaneamente non disponibile.");
      return data;
    };
    let venue, loading=false, pending=null;
    function hide(){panel.hidden=true;toggle.setAttribute("aria-expanded","false");toggle.textContent="Chiedi al locale";toggle.focus();}
    toggle.onclick=async()=>{
      if(!panel.hidden){hide();return;}
      panel.hidden=false;toggle.setAttribute("aria-expanded","true");toggle.textContent="Chiudi";byId("title").focus();
      if(venue||loading)return;
      loading=true;msg.textContent="Caricamento…";
      try{venue=await receive({method:"GET"});byId("title").textContent=venue.name;msg.textContent="Come possiamo aiutarti?";byId("choices").hidden=false;}
      catch{msg.textContent="L’assistente non è disponibile su questo sito. Puoi contattare il locale direttamente.";}
      finally{loading=false;}
    };
    panel.addEventListener("keydown",e=>{if(e.key==="Escape")hide();});
    byId("info").onclick=()=>{form.hidden=true;msg.textContent=venue.info||"Per informazioni puoi lasciare una richiesta al locale.";};
    byId("event").onclick=()=>{
      msg.textContent=testLink ? "Usa dati inventati. Ritroverai la richiesta nella vista Prove del gestionale." : "Lascia i dettagli della tua richiesta. Il locale ti contatterà per la disponibilità.";
      form.hidden=false;
      const today=new Date();today.setMinutes(today.getMinutes()-today.getTimezoneOffset());
      form.elements.eventDate.min=today.toISOString().slice(0,10);
      form.elements.contact.focus();
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]');if(button.disabled)return;
      const details=Object.fromEntries(new FormData(form));details.guests=Number(details.guests);
      const signature=JSON.stringify(details);
      if(!pending||signature!==pending.signature)pending={id:crypto.randomUUID(),signature};
      button.disabled=true;msg.textContent="Invio della richiesta…";
      try {
        const receipt=await receive({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...details,id:pending.id})});
        form.reset();form.hidden=true;pending=null;
        const reference=receipt.reference?" Riferimento: "+receipt.reference+".":"";
        msg.textContent=testLink ? "Richiesta di prova ricevuta."+reference+" Puoi cercarla nella vista Prove del gestionale." : "Richiesta ricevuta."+reference+" Il locale ti risponderà via email per confermare i dettagli.";
        byId("event").focus();
      } catch(error){msg.textContent=error.message==="Failed to fetch"?"Invio non verificato. Riprova con gli stessi dati.":error.message;}
      finally{button.disabled=false;}
    };
  }
  if(document.body)mount();else document.addEventListener("DOMContentLoaded", mount, {once:true});
})();
