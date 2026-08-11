/**
 * POST /work/api/enquiry — the contact form's back end.
 *
 * A Cloudflare Pages Function, so it deploys with the rest of the site and the
 * form posts same-origin. That matters: the parent site's CSP is
 * `form-action 'self'; connect-src 'self'`, and this satisfies both without any
 * change to the apex headers.
 *
 * DELIBERATELY NOT sending from @mywafito.com. Doing that would require DKIM
 * and SPF records on the domain, and no DNS change of any kind is permitted
 * here — contact@mywafito.com is live mail. So the notification is sent from
 * the provider's own verified domain and carries Reply-To: <the enquirer>, so
 * hitting reply in the inbox still writes to the right person.
 *
 * Environment (set in the Cloudflare Pages dashboard, never in the repo):
 *   RESEND_API_KEY   required — the secret
 *   ENQUIRY_TO       optional — defaults to contact@mywafito.com
 *   ENQUIRY_FROM     optional — defaults to the provider's shared sender
 *   ENQUIRY_RATE     optional — a KV namespace binding; enables rate limiting
 */

/* Minimal local typings: Cloudflare builds this with its own toolchain, and
   pulling in the full workers-types just to describe three shapes is not worth
   the dependency. */
interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  RESEND_API_KEY?: string;
  ENQUIRY_TO?: string;
  ENQUIRY_FROM?: string;
  ENQUIRY_RATE?: KVNamespace;
}

interface EventContext {
  request: Request;
  env: Env;
}

const TO_DEFAULT = 'contact@mywafito.com';
const FROM_DEFAULT = 'WafiTo enquiries <onboarding@resend.dev>';
const PAGE = '/work';

/** Field length caps — generous for humans, closed for anyone pasting a payload. */
const MAX = { name: 120, email: 200, organisation: 160, message: 6000 } as const;

/** Rate limit: submissions allowed per IP per window. */
const WINDOW_SECONDS = 600;
const MAX_PER_WINDOW = 3;

type Payload = {
  name: string;
  email: string;
  organisation: string;
  message: string;
  /** Honeypot. Real people never fill this in; it is hidden from them. */
  website: string;
};

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Deliberately loose: the only real test of an address is sending to it. */
const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

function validate(p: Payload): string | null {
  if (p.website) return 'rejected'; // honeypot tripped
  if (!p.name) return 'name';
  if (!p.email || !looksLikeEmail(p.email)) return 'email';
  if (!p.message) return 'message';
  if (
    p.name.length > MAX.name ||
    p.email.length > MAX.email ||
    p.organisation.length > MAX.organisation ||
    p.message.length > MAX.message
  ) {
    return 'length';
  }
  return null;
}

/**
 * Best-effort per-IP rate limiting.
 *
 * Pages Functions are stateless, so this needs the KV binding to mean anything.
 * Without it the honeypot and the field caps still stand — the form is not left
 * unprotected, just not counted.
 */
async function rateLimited(env: Env, ip: string): Promise<boolean> {
  if (!env.ENQUIRY_RATE || !ip) return false;
  const key = `enquiry:${ip}`;
  try {
    const seen = Number((await env.ENQUIRY_RATE.get(key)) ?? 0);
    if (seen >= MAX_PER_WINDOW) return true;
    await env.ENQUIRY_RATE.put(key, String(seen + 1), { expirationTtl: WINDOW_SECONDS });
    return false;
  } catch {
    // A KV failure must never be the reason a real enquiry is lost.
    return false;
  }
}

async function readPayload(request: Request): Promise<{ data: Payload; wantsJson: boolean }> {
  const type = request.headers.get('content-type') ?? '';
  const wantsJson =
    type.includes('application/json') || (request.headers.get('accept') ?? '').includes('application/json');

  let raw: Record<string, unknown> = {};
  if (type.includes('application/json')) {
    raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  } else {
    const form = await request.formData().catch(() => null);
    if (form) for (const [k, v] of form.entries()) raw[k] = v;
  }

  return {
    wantsJson,
    data: {
      name: str(raw.name),
      email: str(raw.email),
      organisation: str(raw.organisation),
      message: str(raw.message),
      website: str(raw.website),
    },
  };
}

function reply(ok: boolean, error: string | null, wantsJson: boolean, status: number): Response {
  if (wantsJson) {
    return new Response(JSON.stringify(ok ? { ok: true } : { ok: false, error }), {
      status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }
  // No-JS path: send the visitor back to the form with a state to render.
  return new Response(null, {
    status: 303,
    headers: {
      location: `${PAGE}?enquiry=${ok ? 'sent' : 'error'}#contact`,
      'cache-control': 'no-store',
    },
  });
}

/**
 * One handler for every method, rather than an onRequest + onRequestPost pair:
 * exporting both leaves it ambiguous which one Pages routes a POST to, and the
 * failure mode is the form silently 405ing in production.
 */
export const onRequest = async ({ request, env }: EventContext): Promise<Response> => {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { allow: 'POST', 'cache-control': 'no-store' },
    });
  }

  const { data, wantsJson } = await readPayload(request);

  const problem = validate(data);
  if (problem) {
    // A tripped honeypot gets the same shape of answer as a success: there is
    // nothing to learn from the response, so there is nothing to tune against.
    if (problem === 'rejected') return reply(true, null, wantsJson, 200);
    return reply(false, problem, wantsJson, 400);
  }

  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (await rateLimited(env, ip)) return reply(false, 'rate', wantsJson, 429);

  if (!env.RESEND_API_KEY) {
    // Misconfiguration, not the visitor's fault — say so honestly rather than
    // reporting a success that never happened.
    return reply(false, 'unconfigured', wantsJson, 500);
  }

  const to = env.ENQUIRY_TO ?? TO_DEFAULT;
  const from = env.ENQUIRY_FROM ?? FROM_DEFAULT;

  const lines = [
    `Name:     ${data.name}`,
    `Email:    ${data.email}`,
    `Business: ${data.organisation || '—'}`,
    '',
    data.message,
    '',
    '---',
    `Sent from the enquiry form at https://mywafito.com${PAGE}`,
  ];

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        // So replying in the inbox goes to the enquirer, not to the provider.
        reply_to: data.email,
        subject: `Enquiry from ${data.name}`,
        text: lines.join('\n'),
      }),
    });

    if (!res.ok) return reply(false, 'provider', wantsJson, 502);
    return reply(true, null, wantsJson, 200);
  } catch {
    return reply(false, 'network', wantsJson, 502);
  }
};
