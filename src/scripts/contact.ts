/**
 * The contact form.
 *
 * Two submit modes, chosen by config.contactMode and passed through on the
 * form's data-mode attribute:
 *
 *   mailto    build a prefilled message and hand it to the visitor's own mail
 *             client. Nothing server-side, no API key — but the enquiry only
 *             arrives once they press send in their client, so the copy says
 *             "ready to send" rather than "sent". Claiming otherwise would be
 *             the one kind of lie this page cannot afford.
 *   endpoint  POST to the Pages Function, which sends via Resend.
 *
 * Either way the form still works with JavaScript disabled: it has a real
 * action and method, and the Function answers a no-JS submission with a 303
 * back to ?enquiry=sent (or =error), which this module reads on load.
 */

const TO = 'contact@mywafito.com';

/** Every visible string the form can show. Nothing is invented at runtime. */
const COPY = {
  idle: {
    button: 'Send enquiry',
    note: `Goes straight to ${TO} — no list, no newsletter, no sequence.`,
  },
  sending: {
    button: 'Sending…',
    note: `Goes straight to ${TO} — no list, no newsletter, no sequence.`,
  },
  sent: {
    button: 'Message sent',
    note: 'Received — a reply follows within 1–2 business days, from Ibrahim.',
  },
  /** mailto only: handed to the mail client, not yet actually sent. */
  ready: {
    button: 'Message ready to send',
    note: `If your mail client did not open, write to ${TO} directly.`,
  },
  error: {
    button: 'Send enquiry',
    note: `That did not send. Write to ${TO} and it reaches the same inbox.`,
  },
} as const;

type State = keyof typeof COPY;

export interface Enquiry {
  name: string;
  email: string;
  organisation: string;
  message: string;
}

/**
 * A mailto: URL carrying the whole enquiry, in the same plain-text shape the
 * Pages Function sends, so a reply looks identical whichever route was used.
 *
 * Exported and pure so it can be asserted directly — Chrome treats mailto: as
 * an external protocol, which means a browser test can never actually observe
 * the handoff.
 */
export function buildMailto(to: string, f: Enquiry): string {
  const body = [
    `Name:     ${f.name}`,
    `Email:    ${f.email}`,
    `Business: ${f.organisation || '—'}`,
    '',
    f.message,
  ].join('\n');

  const params = new URLSearchParams({ subject: `Enquiry from ${f.name}`, body });
  // URLSearchParams encodes a space as "+", which mail clients render
  // literally in the subject line. Newlines must survive as %0A.
  return `mailto:${to}?${params.toString().replace(/\+/g, '%20')}`;
}

export function initContact(): void {
  const form = document.querySelector<HTMLFormElement>('[data-form]');
  if (!form) return;

  const button = form.querySelector<HTMLButtonElement>('[data-submit]');
  const note = form.querySelector<HTMLElement>('[data-note]');
  const endpoint = form.getAttribute('action');
  const mode = form.dataset.mode === 'endpoint' ? 'endpoint' : 'mailto';
  let busy = false;

  const field = (name: string) =>
    String(new FormData(form).get(name) ?? '').trim();

  function setState(state: State): void {
    if (button) {
      button.textContent = COPY[state].button;
      // 'ready' stays clickable: if the mail client did not open, the visitor
      // needs to be able to try again.
      button.disabled = state === 'sending' || state === 'sent';
    }
    if (note) {
      note.textContent = COPY[state].note;
      // Every resolved state lifts the note to full-strength text. The meaning
      // is carried by the words, never by the colour alone — there is no red
      // and no green anywhere in this form.
      note.classList.toggle('is-loud', state !== 'idle' && state !== 'sending');
    }
    busy = state === 'sending';
  }

  /* --- the no-JS round trip ---------------------------------------------
     A submission without JS lands back here with a query flag. Render it, then
     scrub the URL so a refresh or a shared link does not re-announce a state
     that did not happen this time. */
  const flag = new URLSearchParams(location.search).get('enquiry');
  if (flag === 'sent' || flag === 'error') {
    setState(flag);
    history.replaceState(null, '', location.pathname + location.hash);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;

    // Let the browser do the validation it is already good at, and show its own
    // messages, before anything is sent.
    if (!form.reportValidity()) return;

    if (mode === 'mailto') {
      // assign() rather than setting .href: identical behaviour, and it is a
      // real method, which means the handoff can actually be asserted in a
      // test instead of taken on trust.
      location.assign(
        buildMailto(TO, {
          name: field('name'),
          email: field('email'),
          organisation: field('organisation'),
          message: field('message'),
        })
      );
      setState('ready');
      return;
    }

    if (!endpoint) return;
    setState('sending');

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          name: field('name'),
          email: field('email'),
          organisation: field('organisation'),
          message: field('message'),
          website: field('website'),
        }),
      });

      const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (res.ok && data?.ok) {
        setState('sent');
        form.reset();
      } else {
        setState('error');
      }
    } catch {
      // Offline, DNS, a dropped connection — the visitor still needs a route
      // that works, and the error copy gives them one.
      setState('error');
    }
  });
}
