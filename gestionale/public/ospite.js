// Embed the public guest assistant on the restaurant's configured domain.
(() => {
  const script = document.currentScript;
  if (!script || !/^[0-9a-f-]{36}$/i.test(script.dataset.locale || "")) return;
  const key = script.dataset.locale;
  const endpoint = new URL("/api/widget/" + key, script.src);
  const testLink = new URL(window.location.href).searchParams.get("ospite_prova") === key;
  // Chat con l'assistente AI: il pulsante la mostra solo se il servizio la offre (venue.chat).
  const chatEndpoint = new URL("/api/chat/" + key, script.src);
  if (testLink) { endpoint.searchParams.set("test","1"); chatEndpoint.searchParams.set("test","1"); }
  // Lingua dei testi fissi del pulsante: italiano, oppure inglese con data-lingua="en" (il codice del gestionale
  // lo aggiunge quando il locale ha scelto l'inglese). I messaggi del server arrivano nella lingua del locale.
  const en = script.dataset.lingua === "en";
  const T = en ? {
    lang:"en", panel:"Restaurant assistant", title:"Ospite assistant", testNote:"Button test · use made-up details.",
    info:"Information", event:"Groups and events", chat:"Message the assistant",
    name:"Name", email:"Email address for the reply", date:"Event date", guests:"Number of guests", notes:"Special requests (optional)",
    send:"Send to the restaurant", log:"Conversation with the assistant", yourMessage:"Your message", sendShort:"Send",
    open:"Ask the restaurant", close:"Close", loading:"Loading…", help:"How can we help?",
    unavailable:"The assistant is not available on this site. You can contact the restaurant directly.",
    noInfo:"For any questions, leave a request and the restaurant will get back to you.",
    eventTest:"Use made-up details. You will find the request in the “Tests” view of the dashboard.",
    eventIntro:"Leave the details of your request. The restaurant will get back to you about availability.",
    sending:"Sending your request…", reference:" Reference: ",
    receivedTest:"Test request received.", receivedTestEnd:" You can find it in the “Tests” view of the dashboard.",
    received:"Request received.", receivedEnd:" The restaurant will reply by email to confirm the details.",
    notVerified:"Sending could not be confirmed. Try again with the same details.",
    serverError:"The request could not be sent. Check the details and try again in a few minutes.",
    chatTest:"Chat test · use made-up details. Requests go to the “Tests” view of the dashboard.",
    chatIntro:"Replies come from an automated assistant. The restaurant confirms every request by email.",
    typing:"Typing…", noReply:"The assistant is not replying. You can use “Groups and events”.", notSent:"Message not sent. Try again.",
    privacy:"How the restaurant uses your details: privacy notice", newTab:" (opens in a new tab)"
  } : {
    lang:"it", panel:"Assistente del locale", title:"Assistente Ospite", testNote:"Prova del pulsante · usa dati inventati.",
    info:"Informazioni", event:"Gruppi ed eventi", chat:"Scrivi all’assistente",
    name:"Nome", email:"Email per la risposta", date:"Data dell’evento", guests:"Numero di ospiti", notes:"Richieste particolari (facoltativo)",
    send:"Invia al locale", log:"Conversazione con l’assistente", yourMessage:"Il tuo messaggio", sendShort:"Invia",
    open:"Chiedi al locale", close:"Chiudi", loading:"Caricamento…", help:"Come possiamo aiutarti?",
    unavailable:"L’assistente non è disponibile su questo sito. Puoi contattare il locale direttamente.",
    noInfo:"Per informazioni puoi lasciare una richiesta al locale.",
    eventTest:"Usa dati inventati. Ritroverai la richiesta nella vista «Prove» del pannello.",
    eventIntro:"Lascia i dettagli della tua richiesta. Il locale ti contatterà per la disponibilità.",
    sending:"Invio della richiesta…", reference:" Riferimento: ",
    receivedTest:"Richiesta di prova ricevuta.", receivedTestEnd:" Puoi cercarla nella vista «Prove» del pannello.",
    received:"Richiesta ricevuta.", receivedEnd:" Il locale ti risponderà via email per confermare i dettagli.",
    notVerified:"Invio non verificato. Riprova con gli stessi dati.",
    serverError:"Servizio temporaneamente non disponibile.",
    chatTest:"Prova della chat · usa dati inventati. Le richieste finiscono nella vista «Prove» del pannello.",
    chatIntro:"Le risposte arrivano da un assistente automatico. Il locale conferma ogni richiesta via email.",
    typing:"Sto scrivendo…", noReply:"L’assistente non risponde. Puoi usare «Gruppi ed eventi».", notSent:"Messaggio non inviato. Riprova.",
    privacy:"Come il locale tratta i tuoi dati: informativa privacy", newTab:" (si apre in una nuova scheda)"
  };
  function mount() {
    if (document.querySelector('[data-ospite-mounted="' + key + '"]')) return;
    const host = document.createElement("div");
    host.dataset.ospiteMounted = key;
    const ui = host.attachShadow({mode:"open"});
    ui.innerHTML = `<style>:host{all:initial;position:fixed;bottom:16px;right:16px;z-index:2147483000;font:16px/1.45 system-ui,sans-serif;color:#20392f}*{box-sizing:border-box}button,input,textarea{font:inherit;color:inherit}button{min-height:44px;cursor:pointer;border:1px solid #b6c5bb;border-radius:9px;padding:9px 13px;background:white}button:disabled{opacity:.65}button:focus-visible,a:focus-visible,input:focus-within,textarea:focus-visible{outline:3px solid #ad633a;outline-offset:2px}#toggle,.send{background:#20392f;color:white;border-color:#20392f}#toggle{float:right;border-radius:24px}section{width:min(340px,calc(100vw - 32px));padding:18px;border:1px solid #c9d4c9;border-radius:16px;background:#fff;box-shadow:0 9px 33px #20392f33;max-height:calc(92dvh - 62px);overflow:auto;margin:0 0 8px}h2{font:500 23px/1.25 Georgia,serif;margin:0 0 12px}p{margin:10px 0;white-space:pre-line}input,textarea{width:100%;background:white;border:1px solid #6f8073;border-radius:5px;padding:7px;margin-top:3px;min-height:44px}label{display:block;font-size:14px;margin-top:8px}.actions{display:flex;gap:6px;flex-wrap:wrap}form button{margin-top:12px}[hidden]{display:none!important}#log{max-height:min(320px,45dvh);overflow:auto;margin:8px 0}.m{padding:7px 10px;border-radius:10px;margin:6px 0;max-width:88%;white-space:pre-line;overflow-wrap:anywhere}.cliente{background:#20392f;color:#fff;margin-left:auto}.assistente{background:#eef2ee}.nota{font-size:14px;color:#4a5d52}#chatform{display:flex;gap:6px;align-items:flex-end}#chatform textarea{flex:1;resize:vertical}.privacy a{color:#20392f;display:inline-block;padding:4px 0;min-height:24px}.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}</style>
      <section id="panel" lang="${T.lang}" aria-label="${T.panel}" hidden>
        <h2 id="title" tabindex="-1">${T.title}</h2>
        <p id="test-note" hidden>${T.testNote}</p><p id="message" role="status"></p>
        <div class="actions" id="choices" hidden><button id="info" type="button">${T.info}</button><button id="event" type="button">${T.event}</button><button id="chat" type="button" hidden>${T.chat}</button></div>
        <form hidden><label>${T.name}<input name="contact" autocomplete="name" maxlength="120" required></label>
          <label>${T.email}<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
          <label>${T.date}<input type="date" name="eventDate" required></label>
          <label>${T.guests}<input type="number" name="guests" min="1" max="10000" required></label>
          <label>${T.notes}<textarea name="notes" maxlength="1200" rows="2"></textarea></label>
          <button class="send" type="submit">${T.send}</button><p class="nota privacy" hidden></p></form>
        <div id="chatbox" hidden><div id="log" role="log" aria-label="${T.log}"></div>
          <form id="chatform"><label class="vh" for="chatinput">${T.yourMessage}</label><textarea id="chatinput" rows="2" maxlength="1000" required></textarea><button class="send" type="submit">${T.sendShort}</button></form><p class="nota privacy" hidden></p></div>
      </section><button id="toggle" lang="${T.lang}" type="button" aria-controls="panel" aria-expanded="false">${T.open}</button>`;
    document.body.append(host);
    const byId=id=>ui.getElementById(id);
    const panel=byId("panel"), toggle=byId("toggle"), msg=byId("message"), form=ui.querySelector("form");
    const chatbox=byId("chatbox"), log=byId("log"), chatform=byId("chatform"), chatinput=byId("chatinput");
    const conversazione=crypto.randomUUID(), cronologia=[];
    byId("test-note").hidden = !testLink;
    const receive=async options=>{
      const res=await fetch(endpoint,{...options,credentials:"omit",cache:"no-store"});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||T.serverError);
      return data;
    };
    let venue, loading=false, pending=null;
    function hide(){panel.hidden=true;toggle.setAttribute("aria-expanded","false");toggle.textContent=T.open;toggle.focus();}
    toggle.onclick=async()=>{
      if(!panel.hidden){hide();return;}
      panel.hidden=false;toggle.setAttribute("aria-expanded","true");toggle.textContent=T.close;byId("title").focus();
      if(venue||loading)return;
      loading=true;msg.textContent=T.loading;
      try{venue=await receive({method:"GET"});byId("title").textContent=venue.name;msg.textContent=T.help;byId("choices").hidden=false;byId("chat").hidden = !venue.chat;informativa(venue.privacy);}
      catch{msg.textContent=T.unavailable;}
      finally{loading=false;}
    };
    // Informativa privacy del locale (impostazioni del gestore): link sotto il modulo e sotto la chat, dove il cliente
    // scrive i suoi dati (art. 13 GDPR). Solo indirizzi https://, creati come elementi DOM e mai come HTML.
    function informativa(indirizzo){
      let url;try{url=new URL(indirizzo);}catch{return;}
      if(url.protocol!=="https:")return;
      for(const p of ui.querySelectorAll(".privacy")){
        const a=document.createElement("a");a.href=url.href;a.target="_blank";a.rel="noopener noreferrer";
        a.textContent=T.privacy;const nuova=document.createElement("span");nuova.className="vh";nuova.textContent=T.newTab;a.append(nuova);
        p.replaceChildren(a);p.hidden=false;
      }
    }
    panel.addEventListener("keydown",e=>{if(e.key==="Escape")hide();});
    byId("info").onclick=()=>{form.hidden=true;chatbox.hidden=true;msg.textContent=venue.info||T.noInfo;};
    byId("event").onclick=()=>{
      msg.textContent=testLink ? T.eventTest : T.eventIntro;
      form.hidden=false;chatbox.hidden=true;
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
      button.disabled=true;msg.textContent=T.sending;
      try {
        const receipt=await receive({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...details,id:pending.id})});
        form.reset();form.hidden=true;pending=null;
        const reference=receipt.reference?T.reference+receipt.reference+".":"";
        msg.textContent=testLink ? T.receivedTest+reference+T.receivedTestEnd : T.received+reference+T.receivedEnd;
        byId("event").focus();
      } catch(error){msg.textContent=error.message==="Failed to fetch"?T.notVerified:error.message;}
      finally{button.disabled=false;}
    };
    // Chat: la cronologia resta solo in questa pagina e viaggia con ogni messaggio (il server non la salva).
    function scrivi(ruolo,testo){const p=document.createElement("p");p.className="m "+ruolo;p.textContent=testo;log.append(p);log.scrollTop=log.scrollHeight;return p;}
    byId("chat").onclick=()=>{
      form.hidden=true;chatbox.hidden=false;
      msg.textContent=testLink ? T.chatTest : T.chatIntro;
      chatinput.focus();
    };
    chatinput.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();chatform.requestSubmit();}});
    chatform.onsubmit=async event=>{
      event.preventDefault();
      const button=chatform.querySelector("button");const testo=chatinput.value.trim();
      if(button.disabled||!testo)return;
      cronologia.push({ruolo:"cliente",testo});scrivi("cliente",testo);chatinput.value="";
      button.disabled=true;const attesa=scrivi("assistente nota",T.typing);
      try{
        const res=await fetch(chatEndpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",cache:"no-store",body:JSON.stringify({conversazione,messaggi:cronologia.slice(-20)})});
        const data=await res.json().catch(()=>({}));
        attesa.remove();
        if(!res.ok||!data.risposta)throw new Error(data.risposta||data.error||T.noReply);
        cronologia.push({ruolo:"assistente",testo:data.risposta});scrivi("assistente",data.risposta);
      }catch(error){
        attesa.remove();
        // Il messaggio non risposto torna nel campo, così il cliente può riprovare senza riscriverlo.
        cronologia.pop();log.lastElementChild?.remove();chatinput.value=testo;
        scrivi("assistente nota",error.message==="Failed to fetch"?T.notSent:error.message);
      }finally{button.disabled=false;chatinput.focus();}
    };
  }
  if(document.body)mount();else document.addEventListener("DOMContentLoaded", mount, {once:true});
})();
