import crypto from 'crypto';
import firebaseConfig from '../../firebase-applet-config.json';
import { verifyStaffSessionToken } from './lib/staffAuthEngine';

interface NetlifyEvent {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}

const BOOTSTRAP_ADMIN_EMAIL = 'johnrufai242@gmail.com';

function getAllowedEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAIL_ALLOWLIST || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  configured.push(BOOTSTRAP_ADMIN_EMAIL);
  return new Set(configured);
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ email: string; emailVerified: boolean } | null> {
  const webApiKey = process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey;
  if (!webApiKey || !idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    const user = data?.users?.[0];
    if (!user?.email) return null;
    return {
      email: String(user.email).toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      statusCode: 401,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Authorised staff sign-in required for media uploads.' }),
    };
  }

  const token = authHeader.slice(7).trim();
  const staffSession = verifyStaffSessionToken(token);
  if (!staffSession.valid || !staffSession.payload) {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified || !verified.emailVerified) {
      return {
        statusCode: 401,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Invalid or unverified authentication token.' }),
      };
    }

    const allowedEmails = getAllowedEmails();
    if (!allowedEmails.has(verified.email)) {
      return {
        statusCode: 403,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Your account is not authorised for Cloudinary signed uploads.' }),
      };
    }
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        configured: false,
        error: 'Cloudinary environment variables are not configured on Netlify yet.',
      }),
    };
  }

  let parsedBody: { folder?: string; accessMode?: string } = {};
  try {
    parsedBody = event.body ? JSON.parse(event.body) : {};
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON request payload.' }),
    };
  }

  const rawFolder = typeof parsedBody.folder === 'string' ? parsedBody.folder : 'mfmgtch/public';
  const safeFolder = /^[a-zA-Z0-9/_-]{1,80}$/.test(rawFolder) ? rawFolder : 'mfmgtch/public';
  const accessMode = parsedBody.accessMode === 'authenticated' ? 'authenticated' : 'public';
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign: Record<string, string | number> = {
    folder: safeFolder,
    timestamp,
  };
  if (accessMode === 'authenticated') {
    paramsToSign.type = 'authenticated';
  }

  const sortedString = Object.keys(paramsToSign)
    .sort()
    .map((key) => `${key}=${paramsToSign[key]}`)
    .join('&');

  const signature = crypto
    .createHash('sha1')
    .update(sortedString + apiSecret)
    .digest('hex');

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      configured: true,
      cloudName,
      apiKey,
      timestamp,
      folder: safeFolder,
      accessMode,
      signature,
    }),
  };
};
