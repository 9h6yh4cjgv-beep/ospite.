// Sostituto di "next/navigation": il reindirizzamento diventa un errore che l'entrata mostra.
export class Reindirizzo extends Error{constructor(public path:string){super("redirect "+path);}}
export function redirect(path:string):never{throw new Reindirizzo(path);}
