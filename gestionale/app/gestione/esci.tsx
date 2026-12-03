// Pulsante "Esci": un modulo POST, così un link esterno non può chiudere la sessione di nascosto.
export default function Esci(){
  return <form method="post" action="/api/accesso/esci"><button type="submit">Esci</button></form>;
}
