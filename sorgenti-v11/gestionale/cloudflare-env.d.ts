declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    OSPITE_DEMO_OWNER_EMAIL?: string;
    OSPITE_DEMO_RUN?: string;
    OSPITE_EXCHANGE_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
