/**
 * Mock boundary server for the E2E suite. Single process, two listeners:
 *
 *  - SMTP on MOCK_SMTP_PORT (default 11025): a minimal RFC 5321 sink that
 *    accepts mail from nodemailer and stores each message for capture.
 *  - HTTP on MOCK_HTTP_PORT (default 13000):
 *      POST /whatsapp/messages/text   -> JiFiHub sendText shape
 *      GET  /whatsapp/contacts/:phone -> JiFiHub contact check shape
 *      POST /expo/push/send           -> Expo push batch shape
 *      GET  /__captures               -> all captured messages
 *      DELETE /__captures             -> clear captures
 *      GET  /__health                 -> liveness probe
 *
 * No external dependencies — plain node:http / node:net.
 */

import { randomUUID } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';

const SMTP_PORT = Number(process.env.MOCK_SMTP_PORT || 11025);
const HTTP_PORT = Number(process.env.MOCK_HTTP_PORT || 13000);

const captures = {
  emails: [],
  whatsapp: [],
  whatsappContacts: [],
  expo: [],
};

function extractSubject(raw) {
  const match = raw.match(/^Subject:\s*(.+)$/im);
  return match ? match[1].trim() : '';
}

/* ------------------------------------------------------------------ */
/* Minimal SMTP server                                                 */
/* ------------------------------------------------------------------ */

function startSmtpServer() {
  const server = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let dataBuffer = '';
    let mailFrom = '';
    let rcptTo = [];

    const send = (line) => socket.write(`${line}\r\n`);

    socket.setEncoding('utf8');
    send('220 e2e-mock ESMTP ready');

    socket.on('data', (chunk) => {
      buffer += chunk;

      if (inData) {
        const end = dataBuffer + buffer;
        const terminator = end.indexOf('\r\n.\r\n');
        if (terminator === -1) {
          dataBuffer += buffer;
          buffer = '';
          return;
        }
        const raw = end.slice(0, terminator);
        buffer = end.slice(terminator + 5);
        dataBuffer = '';
        inData = false;

        captures.emails.push({
          id: randomUUID(),
          mailFrom,
          rcptTo: [...rcptTo],
          subject: extractSubject(raw),
          raw,
          receivedAt: new Date().toISOString(),
        });
        send('250 OK: message accepted');
      }

      // Process complete command lines outside DATA mode.
      while (!inData) {
        const lineEnd = buffer.indexOf('\r\n');
        if (lineEnd === -1) break;
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        const upper = line.toUpperCase();

        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          // No STARTTLS / AUTH advertised: nodemailer sends plaintext.
          send('250-e2e-mock');
          send('250 8BITMIME');
        } else if (upper.startsWith('MAIL FROM:')) {
          const m = line.match(/<([^>]*)>/);
          mailFrom = m ? m[1] : line.slice(10).trim();
          rcptTo = [];
          send('250 OK');
        } else if (upper.startsWith('RCPT TO:')) {
          const m = line.match(/<([^>]*)>/);
          if (m) rcptTo.push(m[1]);
          send('250 OK');
        } else if (upper === 'DATA') {
          inData = true;
          send('354 End data with <CR><LF>.<CR><LF>');
        } else if (upper === 'RSET') {
          mailFrom = '';
          rcptTo = [];
          send('250 OK');
        } else if (upper === 'NOOP') {
          send('250 OK');
        } else if (upper.startsWith('VRFY')) {
          send('252 Cannot VRFY user');
        } else if (upper === 'QUIT') {
          send('221 Bye');
          socket.end();
          return;
        } else {
          send('500 Command not recognized');
        }
      }
    });

    socket.on('error', () => {});
  });

  server.listen(SMTP_PORT, '127.0.0.1', () => {
    console.log(`[e2e-mock] SMTP listening on 127.0.0.1:${SMTP_PORT}`);
  });
  return server;
}

/* ------------------------------------------------------------------ */
/* HTTP mock gateway                                                   */
/* ------------------------------------------------------------------ */

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function startHttpServer() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${HTTP_PORT}`);
    const path = url.pathname;

    try {
      if (req.method === 'GET' && path === '/__health') {
        return json(res, 200, { ok: true, service: 'e2e-mock' });
      }

      if (req.method === 'GET' && path === '/__captures') {
        return json(res, 200, captures);
      }

      if (req.method === 'DELETE' && path === '/__captures') {
        captures.emails.length = 0;
        captures.whatsapp.length = 0;
        captures.whatsappContacts.length = 0;
        captures.expo.length = 0;
        return json(res, 200, { cleared: true });
      }

      // JiFiHub-shaped WhatsApp endpoints
      if (path.startsWith('/whatsapp/contacts/') && req.method === 'GET') {
        const phone = decodeURIComponent(
          path.slice('/whatsapp/contacts/'.length),
        );
        const entry = {
          id: randomUUID(),
          phone,
          receivedAt: new Date().toISOString(),
        };
        captures.whatsappContacts.push(entry);
        return json(res, 200, {
          success: true,
          data: { number: phone, exists: true, quotaConsumed: false },
        });
      }

      if (path === '/whatsapp/messages/text' && req.method === 'POST') {
        const raw = await readBody(req);
        let payload = {};
        try {
          payload = JSON.parse(raw.toString('utf8'));
        } catch {
          /* keep empty */
        }
        const entry = {
          id: randomUUID(),
          to: payload.to ?? null,
          text: payload.text ?? null,
          receivedAt: new Date().toISOString(),
        };
        captures.whatsapp.push(entry);
        return json(res, 200, {
          success: true,
          data: { message: `mock-${entry.id}` },
          meta: {
            quota: {
              remaining: 999,
              limit: 1000,
              resetAt: new Date(Date.now() + 3600_000).toISOString(),
            },
          },
        });
      }

      // Expo-shaped push endpoint
      if (path === '/expo/push/send' && req.method === 'POST') {
        const raw = await readBody(req);
        let messages = [];
        try {
          const parsed = JSON.parse(raw.toString('utf8'));
          messages = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          /* keep empty */
        }
        const entry = {
          id: randomUUID(),
          messages,
          receivedAt: new Date().toISOString(),
        };
        captures.expo.push(entry);
        return json(res, 200, {
          data: messages.map((_, i) => ({
            status: 'ok',
            id: `ticket-${entry.id}-${i}`,
          })),
        });
      }

      return json(res, 404, { error: 'not found', path });
    } catch (err) {
      return json(res, 500, {
        error: 'mock server error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  });

  server.listen(HTTP_PORT, '127.0.0.1', () => {
    console.log(`[e2e-mock] HTTP listening on 127.0.0.1:${HTTP_PORT}`);
  });
  return server;
}

startSmtpServer();
startHttpServer();
