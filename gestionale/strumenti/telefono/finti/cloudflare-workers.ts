// Sostituto di "cloudflare:workers" per la prova delle schermate nel browser: legge lo scenario.
const s=(globalThis as {__scenario?:{demoOwner?:string}}).__scenario??{};
export const env:Record<string,string|undefined>={OSPITE_DEMO_OWNER_EMAIL:s.demoOwner,OSPITE_DEMO_SITE_URL:"https://ginepro.example.invalid"};
