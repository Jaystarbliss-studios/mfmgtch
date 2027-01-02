import crypto from 'crypto';
import firebaseConfig from '../../../firebase-applet-config.json';

export type ServerStaffRoleType =
  | 'super_admin'
  | 'leadership'
  | 'central_management'
  | 'regional_leader'
  | 'group_leader'
  | 'registration_officer'
  | 'hostel_officer';

export const VALID_STAFF_ROLES: ServerStaffRoleType[] = [
  'super_admin',
  'leadership',
  'central_management',
  'regional_leader',
  'group_leader',
  'registration_officer',
  'hostel_officer',
];

export interface ServerStaffAccountRecord {
  id: string;
  accountId: string;
  email: string;
  displayName?: string;
  role: ServerStaffRoleType;
  roles: ServerStaffRoleType[];
  assignedRegion?: string;
  assignedGroup?: string;
  active: boolean;
  activationStatus: 'pending' | 'active' | 'revoked' | 'disabled';
  accessCodeStatus: 'none' | 'issued' | 'activated' | 'expired' | 'revoked';
  accessCodeExpiresAt?: string;
  accessCodeIssuedAt?: string;
  lastActivityAt?: string;
  updatedAt: string;
}

export interface ServerHashedCredential {
  accountId: string;
  email: string;
  codeSalt: string;
  codeHash: string;
  oneTimeActivation: boolean;
  activated: boolean;
  revoked: boolean;
  expiresAt: string;
  issuedAt: string;
  issuedBy?: string;
}

const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'johnrufai242@gmail.com';
const EPHEMERAL_SESSION_KEY = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 6;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// In-memory hashed-only credential store, account directory, rate limiter, and session revocation list
const staffAccountsByEmail = new Map<string, ServerStaffAccountRecord>();
const staffEmailByAccountId = new Map<string, string>();
const hashedCredentialsByEmail = new Map<string, ServerHashedCredential>();
const revokedSessionJtis = new Set<string>();
const loginAttemptBuckets = new Map<string, { count: number; resetAt: number }>();

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SESSION_KEY;
}

function getAllowedSuperAdminEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAIL_ALLOWLIST || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  configured.push(BOOTSTRAP_SUPER_ADMIN_EMAIL);
  for (const acc of staffAccountsByEmail.values()) {
    if (acc.active && acc.roles.includes('super_admin')) {
      configured.push(acc.email.toLowerCase());
    }
  }
  return new Set(configured);
}

function generateCryptoCodeSegment(length: number): string {
  const bytes = crypto.randomBytes(length * 2);
  let out = '';
  for (let i = 0; i < bytes.length && out.length < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function generateSecureAccessCode(): string {
  return `GTCH-${generateCryptoCodeSegment(4)}-${generateCryptoCodeSegment(4)}-${generateCryptoCodeSegment(4)}`;
}

export function generateStaffAccountId(): string {
  return `GTCH-STF-${generateCryptoCodeSegment(5)}`;
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function hashAccessCode(plainCode: string, salt?: string): { salt: string; hash: string } {
  const finalSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalizeCode(plainCode), finalSalt, 64).toString('hex');
  return { salt: finalSalt, hash: derived };
}

export function verifyHashedAccessCode(plainCode: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(normalizeCode(plainCode), salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function sanitizeRoles(rolesInput: unknown, fallbackRole?: unknown): ServerStaffRoleType[] {
  const list: ServerStaffRoleType[] = [];
  if (Array.isArray(rolesInput)) {
    for (const r of rolesInput) {
      if (typeof r === 'string' && (VALID_STAFF_ROLES as string[]).includes(r)) {
        const typed = r as ServerStaffRoleType;
        if (!list.includes(typed)) list.push(typed);
      }
    }
  }
  if (
    list.length === 0 &&
    typeof fallbackRole === 'string' &&
    (VALID_STAFF_ROLES as string[]).includes(fallbackRole)
  ) {
    list.push(fallbackRole as ServerStaffRoleType);
  }
  return list.slice(0, 7);
}

function checkRateLimit(bucketKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = loginAttemptBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    loginAttemptBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function clearRateLimit(bucketKey: string): void {
  loginAttemptBuckets.delete(bucketKey);
}

export function signStaffSessionToken(account: ServerStaffAccountRecord): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const jti = crypto.randomBytes(12).toString('hex');
  const payloadObj = {
    jti,
    accountId: account.accountId,
    email: account.email,
    displayName: account.displayName || account.email,
    role: account.roles[0] || account.role,
    roles: account.roles,
    assignedRegion: account.assignedRegion || '',
    assignedGroup: account.assignedGroup || '',
    authMethod: 'access_code',
    exp: expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifyStaffSessionToken(token: string): {
  valid: boolean;
  payload?: {
    jti: string;
    accountId: string;
    email: string;
    displayName: string;
    role: ServerStaffRoleType;
    roles: ServerStaffRoleType[];
    assignedRegion: string;
    assignedGroup: string;
    authMethod: string;
    exp: number;
  };
} {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');
  try {
    const a = Buffer.from(sigB64);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false };
    }
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return { valid: false };
    }
    if (decoded.jti && revokedSessionJtis.has(decoded.jti)) {
      return { valid: false };
    }
    const liveAccount = staffAccountsByEmail.get(String(decoded.email || '').toLowerCase());
    if (liveAccount && !liveAccount.active) {
      return { valid: false };
    }
    return { valid: true, payload: decoded };
  } catch {
    return { valid: false };
  }
}

async function verifyFirebaseSuperAdmin(idToken?: string): Promise<{
  ok: boolean;
  email?: string;
  error?: string;
}> {
  if (!idToken || typeof idToken !== 'string') {
    return { ok: false, error: 'Super Administrator authentication token is required.' };
  }
  const webApiKey = process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey;
  if (!webApiKey) {
    return { ok: false, error: 'Authentication verification key is not configured.' };
  }
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) {
      return { ok: false, error: 'Invalid or expired Firebase ID token.' };
    }
    const data = (await res.json()) as any;
    const user = data?.users?.[0];
    const email = String(user?.email || '').toLowerCase();
    const verified = Boolean(user?.emailVerified);
    if (!email || !verified) {
      return { ok: false, error: 'Verified Super Administrator email required.' };
    }
    if (!getAllowedSuperAdminEmails().has(email)) {
      return { ok: false, error: 'Super Administrator privileges are required for this action.' };
    }
    return { ok: true, email };
  } catch {
    return { ok: false, error: 'Temporary error verifying administrator credentials.' };
  }
}

export interface StaffAuthHttpRequest {
  method: string;
  body: Record<string, any>;
  authorization?: string;
  clientIp?: string;
}

export interface StaffAuthHttpResponse {
  statusCode: number;
  body: Record<string, unknown>;
}

export async function handleStaffAuthAction(req: StaffAuthHttpRequest): Promise<StaffAuthHttpResponse> {
  if (req.method !== 'POST') {
    return { statusCode: 405, body: { error: 'Method not allowed.' } };
  }

  const action = typeof req.body?.action === 'string' ? req.body.action : '';
  const bearerToken =
    req.authorization && req.authorization.startsWith('Bearer ')
      ? req.authorization.slice(7).trim()
      : undefined;

  // 1. Verify existing session token
  if (action === 'verify-session') {
    const token = bearerToken || (typeof req.body?.sessionToken === 'string' ? req.body.sessionToken : '');
    const verified = verifyStaffSessionToken(token);
    if (!verified.valid || !verified.payload) {
      return { statusCode: 401, body: { authenticated: false, error: 'Session is invalid or expired.' } };
    }
    const liveAccount = staffAccountsByEmail.get(verified.payload.email.toLowerCase());
    return {
      statusCode: 200,
      body: {
        authenticated: true,
        expiresAt: verified.payload.exp,
        staffRole: liveAccount || {
          id: verified.payload.email,
          accountId: verified.payload.accountId,
          email: verified.payload.email,
          displayName: verified.payload.displayName,
          role: verified.payload.role,
          roles: verified.payload.roles,
          assignedRegion: verified.payload.assignedRegion || undefined,
          assignedGroup: verified.payload.assignedGroup || undefined,
          active: true,
          activationStatus: 'active',
          accessCodeStatus: 'activated',
          updatedAt: new Date().toISOString(),
        },
      },
    };
  }

  // 2. Logout & revoke current session token
  if (action === 'logout') {
    const token = bearerToken || (typeof req.body?.sessionToken === 'string' ? req.body.sessionToken : '');
    const verified = verifyStaffSessionToken(token);
    if (verified.valid && verified.payload?.jti) {
      revokedSessionJtis.add(verified.payload.jti);
    }
    return { statusCode: 200, body: { ok: true } };
  }

  // 3. Login with Staff Account ID or Email + Issued Access Code (Rate-Limited)
  if (action === 'login') {
    const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const rawCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode.trim() : '';

    if (!rawIdentifier || !rawCode || rawIdentifier.length > 160 || rawCode.length > 80) {
      return {
        statusCode: 400,
        body: { error: 'Enter your Staff Account ID (or email) and issued access code.' },
      };
    }

    const ipKey = `ip:${req.clientIp || 'unknown'}`;
    const idKey = `id:${rawIdentifier.toLowerCase()}`;
    const ipLimit = checkRateLimit(ipKey);
    const idLimit = checkRateLimit(idKey);
    if (!ipLimit.allowed || !idLimit.allowed) {
      const retry = Math.max(ipLimit.retryAfterSec, idLimit.retryAfterSec);
      return {
        statusCode: 429,
        body: {
          error: `Too many sign-in attempts. Please wait ${Math.ceil(retry / 60)} minute(s) before trying again.`,
          retryAfterSec: retry,
        },
      };
    }

    // Resolve account by email or accountId
    const lowerId = rawIdentifier.toLowerCase();
    const upperId = rawIdentifier.toUpperCase();
    const resolvedEmail = staffEmailByAccountId.get(upperId) || lowerId;
    const account = staffAccountsByEmail.get(resolvedEmail);
    const cred = hashedCredentialsByEmail.get(resolvedEmail);

    if (!account || !cred) {
      return {
        statusCode: 401,
        body: { error: 'Invalid staff identifier or access code.' },
      };
    }

    if (!account.active || account.activationStatus === 'disabled') {
      return {
        statusCode: 403,
        body: { error: 'This staff account is currently deactivated. Contact the Super Administrator.' },
      };
    }

    if (cred.revoked || account.accessCodeStatus === 'revoked') {
      return {
        statusCode: 401,
        body: { error: 'This access code has been revoked. Request a new code from the Super Administrator.' },
      };
    }

    if (new Date(cred.expiresAt).getTime() <= Date.now()) {
      account.accessCodeStatus = 'expired';
      return {
        statusCode: 401,
        body: { error: 'This access code has expired. Request a new code from the Super Administrator.' },
      };
    }

    if (cred.oneTimeActivation && cred.activated) {
      return {
        statusCode: 401,
        body: {
          error:
            'This one-time activation code has already been used. Sign in with your authorised Google account or request a reset from the Super Administrator.',
        },
      };
    }

    const codeValid = verifyHashedAccessCode(rawCode, cred.codeSalt, cred.codeHash);
    if (!codeValid) {
      return {
        statusCode: 401,
        body: { error: 'Invalid staff identifier or access code.' },
      };
    }

    // Success: update activation status, last activity, clear rate limits, issue HMAC session token
    clearRateLimit(ipKey);
    clearRateLimit(idKey);
    const nowIso = new Date().toISOString();
    if (cred.oneTimeActivation) {
      cred.activated = true;
    }
    account.activationStatus = 'active';
    account.accessCodeStatus = 'activated';
    account.lastActivityAt = nowIso;
    account.updatedAt = nowIso;

    const { token, expiresAt } = signStaffSessionToken(account);
    return {
      statusCode: 200,
      body: {
        authenticated: true,
        sessionToken: token,
        expiresAt,
        staffRole: account,
      },
    };
  }

  // All management actions below require verified Super Administrator Firebase ID token
  const superCheck = await verifyFirebaseSuperAdmin(bearerToken || req.body?.idToken);
  if (!superCheck.ok || !superCheck.email) {
    return { statusCode: 403, body: { error: superCheck.error || 'Super Administrator access required.' } };
  }

  // 4. Sync existing Firestore staffRoles + hashed staffCredentials into server verifier
  if (action === 'sync-records') {
    const accounts = Array.isArray(req.body?.accounts) ? req.body.accounts : [];
    const credentials = Array.isArray(req.body?.credentials) ? req.body.credentials : [];

    for (const acc of accounts) {
      const email = String(acc?.email || '').trim().toLowerCase();
      if (!email) continue;
      const roles = sanitizeRoles(acc.roles, acc.role);
      if (roles.length === 0) continue;
      const accountId =
        typeof acc.accountId === 'string' && acc.accountId.trim()
          ? acc.accountId.trim().toUpperCase()
          : generateStaffAccountId();
      const record: ServerStaffAccountRecord = {
        id: email,
        accountId,
        email,
        displayName: typeof acc.displayName === 'string' ? acc.displayName.slice(0, 120) : '',
        role: roles[0],
        roles,
        assignedRegion: typeof acc.assignedRegion === 'string' ? acc.assignedRegion.slice(0, 64) : '',
        assignedGroup: typeof acc.assignedGroup === 'string' ? acc.assignedGroup.slice(0, 64) : '',
        active: Boolean(acc.active),
        activationStatus: acc.activationStatus || (acc.active ? 'active' : 'disabled'),
        accessCodeStatus: acc.accessCodeStatus || 'none',
        accessCodeExpiresAt: acc.accessCodeExpiresAt,
        accessCodeIssuedAt: acc.accessCodeIssuedAt,
        lastActivityAt: acc.lastActivityAt,
        updatedAt: acc.updatedAt || new Date().toISOString(),
      };
      staffAccountsByEmail.set(email, record);
      staffEmailByAccountId.set(accountId, email);
    }

    for (const c of credentials) {
      const email = String(c?.email || '').trim().toLowerCase();
      if (!email || !c?.codeSalt || !c?.codeHash) continue;
      hashedCredentialsByEmail.set(email, {
        accountId: String(c.accountId || '').toUpperCase(),
        email,
        codeSalt: String(c.codeSalt),
        codeHash: String(c.codeHash),
        oneTimeActivation: Boolean(c.oneTimeActivation),
        activated: Boolean(c.activated),
        revoked: Boolean(c.revoked),
        expiresAt: String(c.expiresAt || ''),
        issuedAt: String(c.issuedAt || ''),
        issuedBy: c.issuedBy ? String(c.issuedBy) : undefined,
      });
    }

    return {
      statusCode: 200,
      body: {
        syncedAccounts: staffAccountsByEmail.size,
        syncedCredentials: hashedCredentialsByEmail.size,
      },
    };
  }

  // 5. Issue / Regenerate / Reset Access Code (returns plaintext ONCE, stores ONLY scrypt hash)
  if (action === 'issue-code' || action === 'reset-credentials') {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return { statusCode: 400, body: { error: 'A valid staff email address is required.' } };
    }
    const roles = sanitizeRoles(req.body?.roles, req.body?.role);
    if (roles.length === 0) {
      return { statusCode: 400, body: { error: 'Select at least one staff role.' } };
    }

    const accountId =
      typeof req.body?.accountId === 'string' && /^GTCH-STF-[A-Z0-9]{4,10}$/i.test(req.body.accountId.trim())
        ? req.body.accountId.trim().toUpperCase()
        : staffAccountsByEmail.get(email)?.accountId || generateStaffAccountId();

    const expiryHoursRaw = Number(req.body?.expiryHours);
    const expiryHours =
      Number.isFinite(expiryHoursRaw) && expiryHoursRaw >= 1 && expiryHoursRaw <= 720
        ? expiryHoursRaw
        : 72;
    const oneTimeActivation = req.body?.oneTimeActivation !== false;

    const plainCode = generateSecureAccessCode();
    const { salt, hash } = hashAccessCode(plainCode);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000).toISOString();

    const credentialRecord: ServerHashedCredential = {
      accountId,
      email,
      codeSalt: salt,
      codeHash: hash,
      oneTimeActivation,
      activated: false,
      revoked: false,
      expiresAt,
      issuedAt: nowIso,
      issuedBy: superCheck.email,
    };

    const accountRecord: ServerStaffAccountRecord = {
      id: email,
      accountId,
      email,
      displayName: typeof req.body?.displayName === 'string' ? req.body.displayName.slice(0, 120) : '',
      role: roles[0],
      roles,
      assignedRegion:
        typeof req.body?.assignedRegion === 'string' ? req.body.assignedRegion.slice(0, 64) : '',
      assignedGroup:
        typeof req.body?.assignedGroup === 'string' ? req.body.assignedGroup.slice(0, 64) : '',
      active: req.body?.active !== false,
      activationStatus: 'pending',
      accessCodeStatus: 'issued',
      accessCodeExpiresAt: expiresAt,
      accessCodeIssuedAt: nowIso,
      lastActivityAt: staffAccountsByEmail.get(email)?.lastActivityAt,
      updatedAt: nowIso,
    };

    staffAccountsByEmail.set(email, accountRecord);
    staffEmailByAccountId.set(accountId, email);
    hashedCredentialsByEmail.set(email, credentialRecord);

    return {
      statusCode: 200,
      body: {
        issuedCode: plainCode,
        accountRecord,
        credentialRecord,
      },
    };
  }

  // 6. Revoke an issued access code immediately
  if (action === 'revoke-code') {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) {
      return { statusCode: 400, body: { error: 'Staff email is required to revoke code.' } };
    }
    const existingCred = hashedCredentialsByEmail.get(email);
    if (existingCred) {
      existingCred.revoked = true;
    }
    const existingAcc = staffAccountsByEmail.get(email);
    if (existingAcc) {
      existingAcc.accessCodeStatus = 'revoked';
      existingAcc.updatedAt = new Date().toISOString();
    }
    return {
      statusCode: 200,
      body: {
        revoked: true,
        email,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // 7. Toggle active status on server store immediately
  if (action === 'set-active') {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const active = Boolean(req.body?.active);
    const existingAcc = staffAccountsByEmail.get(email);
    if (existingAcc) {
      existingAcc.active = active;
      existingAcc.activationStatus = active ? 'active' : 'disabled';
      existingAcc.updatedAt = new Date().toISOString();
    }
    return { statusCode: 200, body: { ok: true, email, active } };
  }

  return { statusCode: 400, body: { error: 'Unsupported staff authentication action.' } };
}
