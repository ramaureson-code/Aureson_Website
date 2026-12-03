import type { Handler, HandlerEvent, HandlerResponse } from '@netlify/functions';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import crypto from 'node:crypto';

// ---------------------------------------------------------------------------------------------------------------------
// HTTP plumbing
// ---------------------------------------------------------------------------------------------------------------------
export const json = (statusCode: number, body: unknown, headers: Record<string, string> = {}): HandlerResponse => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  body: JSON.stringify(body),
});

/** Throw from a handler to answer with this status and message. Anything else becomes a logged 500. */
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

interface EndpointOptions {
  name: string;
  methods: string[];
  /** Message for unexpected failures. The real error goes to the function log, never to the browser. */
  failMessage: string;
  /** Extra fields merged into every error body (validate-coupon answers `{ valid: false, error }`). */
  errorExtra?: Record<string, unknown>;
}

/** Wraps a handler: method check, `HttpError` -> its status, anything else -> one log line and a generic 500. */
export function endpoint(opts: EndpointOptions, fn: (event: HandlerEvent) => Promise<HandlerResponse>): Handler {
  return async (event) => {
    if (!opts.methods.includes(event.httpMethod)) return json(405, { error: 'Method not allowed' }, { Allow: opts.methods.join(', ') });
    try {
      return await fn(event);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { ...opts.errorExtra, error: e.message });
      console.error(`${opts.name} failed`, e);
      return json(500, { ...opts.errorExtra, error: opts.failMessage });
    }
  };
}

export function rawBody(event: HandlerEvent): string {
  return event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
}

/** Parses a JSON object body. Bad JSON is the caller's mistake (400), not a server error. */
export function readJson(event: HandlerEvent): Record<string, any> {
  const raw = rawBody(event);
  if (raw.length > 100_000) throw new HttpError(413, 'Request too large.');
  try {
    const v = raw ? JSON.parse(raw) : {};
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* fall through */ }
  throw new HttpError(400, 'Invalid request.');
}

// ---------------------------------------------------------------------------------------------------------------------
// Input helpers
// ---------------------------------------------------------------------------------------------------------------------
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const isUuid = (s: unknown): s is string =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export const isEmail = (s: string) => s.length <= 160 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
/** Digits only, with a leading + kept: "98765 43210" and "9876543210" are the same number (rate limits depend on it). */
export const normalizePhone = (v: unknown) => {
  const s = str(v, 30);
  return ((s.startsWith('+') ? '+' : '') + s.replace(/\D/g, '')).slice(0, 20);
};
/** 10 to 13 digits, optionally starting with +. */
export const isPhone = (p: string) => /^\+?\d{10,13}$/.test(p);

// ---------------------------------------------------------------------------------------------------------------------
// Environment and Supabase
// ---------------------------------------------------------------------------------------------------------------------
export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable: ${name}`);
  return v;
}

/** Service-role client. Server-side ONLY: it bypasses row-level security. */
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** The calling user from `Authorization: Bearer <access_token>`, or null. */
export async function requireUser(db: SupabaseClient, headers: Record<string, string | undefined>): Promise<User | null> {
  const h = headers['authorization'] || headers['Authorization'] || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function mustBeUser(db: SupabaseClient, headers: Record<string, string | undefined>, message = 'Please sign in.'): Promise<User> {
  const user = await requireUser(db, headers);
  if (!user) throw new HttpError(401, message);
  return user;
}

/** 401 when not signed in, 403 when signed in without the admin role. The role is read from profiles, never from the token. */
export async function mustBeAdmin(db: SupabaseClient, headers: Record<string, string | undefined>): Promise<User> {
  const user = await mustBeUser(db, headers);
  const { data: me, error } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (me?.role !== 'admin') throw new HttpError(403, 'Admins only.');
  return user;
}

// ---------------------------------------------------------------------------------------------------------------------
// Crypto, client IP, rate limits
// ---------------------------------------------------------------------------------------------------------------------
export function hmacHex(secret: string, payload: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const A = Buffer.from(a, 'utf8'); const B = Buffer.from(b, 'utf8');
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

/** Signs newsletter confirm / unsubscribe links. NEWSLETTER_SECRET is required: a key is never reused for two jobs. */
export function mailToken(action: string, email: string): string {
  return hmacHex(env('NEWSLETTER_SECRET'), `${action}:${email.toLowerCase()}`);
}

/** Netlify puts the visitor's address in x-nf-client-connection-ip. */
export function clientIp(event: HandlerEvent): string {
  const h = event.headers;
  return (h['x-nf-client-connection-ip'] || (h['x-forwarded-for'] || '').split(',')[0] || '').trim() || 'unknown';
}

/** Stored instead of raw IPs and phone numbers in rate-limit keys. */
export const hashKey = (s: string) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 32);

/**
 * Counts one hit against `key` and says whether it is still within `max` per `windowSeconds`.
 * Fails open (allows) if the database check itself fails, so a broken limiter never blocks real customers.
 */
export async function rateLimit(db: SupabaseClient, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await db.rpc('hit_rate_limit', { p_key: key, p_max: max, p_window_seconds: windowSeconds });
  if (error) { console.warn('rate limit check skipped:', error.message); return true; }
  return data === true;
}
