// Definizione minima: il client è lasciato largo (any) apposta; si controllano i tipi nostri.
export interface User { id: string; email?: string; [key: string]: unknown }
export interface Session { access_token: string; refresh_token?: string; user: User }
export interface SupabaseClient {
  from(table: string): any;
  rpc(fn: string, args?: Record<string, unknown>): any;
  auth: {
    getSession(): Promise<{ data: { session: Session | null }; error: unknown }>;
    getUser(token?: string): Promise<{ data: { user: User | null }; error: unknown }>;
    onAuthStateChange(cb: (event: string, session: Session | null) => void): { data: { subscription: { unsubscribe(): void } } };
    signInWithOtp(args: { email: string; options?: Record<string, unknown> }): Promise<{ data: unknown; error: { message: string } | null }>;
    signOut(): Promise<{ error: unknown }>;
  };
  [key: string]: any;
}
export declare function createClient(url: string, key: string, options?: Record<string, unknown>): SupabaseClient;
