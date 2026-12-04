declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    OSPITE_INGRESS_URL?: string;
    OSPITE_DEMO_SITE_URL?: string;
    OSPITE_DEMO_OWNER_EMAIL?: string;
    OSPITE_DEMO_RUN?: string;
    OSPITE_EXCHANGE_KEY?: string;
    OSPITE_ACCESSO_LINK_IN_CONSOLE?: string;
    OSPITE_EMAIL_FORNITORE?: string;
    OSPITE_EMAIL_MITTENTE?: string;
    OSPITE_EMAIL_CHIAVE?: string;
  }
}
