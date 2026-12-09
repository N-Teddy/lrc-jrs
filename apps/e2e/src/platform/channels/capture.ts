import { env } from '../../config/env';

/**
 * Client for the mock gateway (src/mocks/server.mjs) that captures everything
 * the server would otherwise send to WhatsApp (JiFiHub), Expo push, and SMTP.
 * Tests poll these captures to assert delivery without real third parties.
 */

export interface CapturedEmail {
  id: string;
  mailFrom: string;
  rcptTo: string[];
  subject: string;
  raw: string;
  receivedAt: string;
}

export interface CapturedWhatsAppMessage {
  id: string;
  to: string;
  text: string;
  receivedAt: string;
}

export interface CapturedWhatsAppContactCheck {
  id: string;
  phone: string;
  receivedAt: string;
}

export interface CapturedExpoBatch {
  id: string;
  messages: Array<Record<string, unknown>>;
  receivedAt: string;
}

export interface Captures {
  emails: CapturedEmail[];
  whatsapp: CapturedWhatsAppMessage[];
  whatsappContacts: CapturedWhatsAppContactCheck[];
  expo: CapturedExpoBatch[];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class CaptureClient {
  constructor(private readonly baseUrl: string = env.MOCK_BASE_URL) {}

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  async health(): Promise<boolean> {
    try {
      const res = await fetch(this.url('/__health'));
      return res.ok;
    } catch {
      return false;
    }
  }

  async getCaptures(): Promise<Captures> {
    const res = await fetch(this.url('/__captures'));
    if (!res.ok) throw new Error(`Capture fetch failed: ${res.status}`);
    return (await res.json()) as Captures;
  }

  async clear(): Promise<void> {
    await fetch(this.url('/__captures'), { method: 'DELETE' });
  }

  /** Poll until `predicate` matches a capture or the timeout elapses. */
  private async waitFor<T>(
    label: string,
    timeoutMs: number,
    pick: (captures: Captures) => T[],
    predicate: (item: T) => boolean,
  ): Promise<T | undefined> {
    const deadline = Date.now() + timeoutMs;
    let last: T[] = [];
    while (Date.now() < deadline) {
      const captures = await this.getCaptures().catch(() => null);
      if (captures) {
        last = pick(captures);
        const hit = last.find(predicate);
        if (hit) return hit;
      }
      await sleep(250);
    }
    throw new Error(
      `Timed out after ${timeoutMs}ms waiting for ${label}. ` +
        `Last captures: ${JSON.stringify(last).slice(0, 2000)}`,
    );
  }

  async waitForEmail(
    predicate: (email: CapturedEmail) => boolean,
    timeoutMs = env.REQUEST_TIMEOUT_MS * 3,
  ): Promise<CapturedEmail> {
    const hit = await this.waitFor(
      'email',
      timeoutMs,
      (c) => c.emails,
      predicate,
    );
    return hit as CapturedEmail;
  }

  async waitForWhatsAppMessage(
    predicate: (message: CapturedWhatsAppMessage) => boolean,
    timeoutMs = env.REQUEST_TIMEOUT_MS * 3,
  ): Promise<CapturedWhatsAppMessage> {
    const hit = await this.waitFor(
      'whatsapp message',
      timeoutMs,
      (c) => c.whatsapp,
      predicate,
    );
    return hit as CapturedWhatsAppMessage;
  }

  async waitForExpoBatch(
    predicate: (batch: CapturedExpoBatch) => boolean = () => true,
    timeoutMs = env.REQUEST_TIMEOUT_MS * 3,
  ): Promise<CapturedExpoBatch> {
    const hit = await this.waitFor(
      'expo batch',
      timeoutMs,
      (c) => c.expo,
      predicate,
    );
    return hit as CapturedExpoBatch;
  }
}
