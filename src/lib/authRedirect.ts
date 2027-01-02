/**
 * Safe internal redirect helpers for the dedicated /login and /admin flows.
 * Prevents open redirects by accepting only validated internal application paths.
 */

const ALLOWED_INTERNAL_PREFIXES = [
  '/admin',
  '/register',
  '/programmes',
  '/watch',
  '/music',
  '/about',
  '/news',
  '/gallery',
  '/testimonies',
  '/connect',
];

export function sanitizeInternalNextPath(
  rawNext: string | null | undefined,
  fallback = '/admin'
): string {
  if (!rawNext || typeof rawNext !== 'string') return fallback;

  let candidate = rawNext.trim();
  if (!candidate) return fallback;

  // Reject protocol-relative URLs, backslashes, control characters, or explicit schemes
  if (
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\') ||
    /[\r\n\t]/.test(candidate)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(candidate, 'https://gtch.internal');
    if (parsed.origin !== 'https://gtch.internal') {
      return fallback;
    }

    const pathname = parsed.pathname;
    // Never redirect back into /login or legacy .html routes
    if (pathname === '/login' || pathname.startsWith('/login/')) {
      return fallback;
    }

    const isAllowed =
      pathname === '/' ||
      ALLOWED_INTERNAL_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );

    if (!isAllowed) {
      return fallback;
    }

    candidate = `${pathname}${parsed.search}${parsed.hash}`;
    return candidate;
  } catch {
    return fallback;
  }
}

export function buildLoginUrl(nextPath?: string | null): string {
  const safeNext = sanitizeInternalNextPath(nextPath, '/admin');
  if (safeNext === '/admin') {
    return '/login';
  }
  return `/login?next=${encodeURIComponent(safeNext)}`;
}
