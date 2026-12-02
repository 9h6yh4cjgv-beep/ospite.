declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    OSPITE_EXCHANGE_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
