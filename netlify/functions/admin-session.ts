import crypto from 'crypto';
import firebaseConfig from '../../firebase-applet-config.json';

interface NetlifyEvent {
  httpMethod: string;
  body: string | null;
}

const BOOTSTRAP_ADMIN_EMAIL = 'johnrufai242@gmail.com';
const EPHEMERAL_SESSION_KEY = crypto.randomBytes(32).toString('hex');

function getAllowedEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAIL_ALLOWLIST || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  configured.push(BOOTSTRAP_ADMIN_EMAIL);
  return new Set(configured);
}

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SESSION_KEY;
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  let parsed: { idToken?: string } = {};
  try {
    parsed = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON payload.' }),
    };
  }

  if (!parsed.idToken || typeof parsed.idToken !== 'string') {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'An authentication ID token is required.' }),
    };
  }

  const webApiKey = process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey;
  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: parsed.idToken }),
      }
    );

    if (!verifyRes.ok) {
      return {
        statusCode: 401,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Authentication token verification failed.' }),
      };
    }

    const data = (await verifyRes.json()) as any;
    const user = data?.users?.[0];
    const email = String(user?.email || '').toLowerCase();
    const emailVerified = Boolean(user?.emailVerified);

    if (!email || !emailVerified) {
      return {
        statusCode: 401,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'A verified email address is required.' }),
      };
    }

    const allowed = getAllowedEmails();
    if (!allowed.has(email)) {
      return {
        statusCode: 403,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Email is not on the administrator allowlist.' }),
      };
    }

    const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
    const payload = Buffer.from(
      JSON.stringify({ email, uid: user.localId, expiresAt })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(payload)
      .digest('base64url');

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authenticated: true,
        email,
        expiresAt,
        sessionToken: `${payload}.${sig}`,
      }),
    };
  } catch {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Temporary error verifying administrator session.' }),
    };
  }
};
