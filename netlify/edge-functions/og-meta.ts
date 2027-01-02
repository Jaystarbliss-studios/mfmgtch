/**
 * Netlify Edge Function — Universal Social & Messaging Link Preview Rewriter
 *
 * Ensures WhatsApp, Microsoft Teams, Slack, Telegram, Discord, iMessage, Facebook,
 * LinkedIn, and X/Twitter ALWAYS receive absolute HTTPS URLs for og:image,
 * og:image:secure_url, twitter:image, og:url, and canonical links across every
 * Netlify production domain, custom domain, and deploy preview URL.
 */

interface EdgeContext {
  next: () => Promise<Response>;
}

const ROUTE_META: Record<string, { title: string; description: string }> = {
  '/about': {
    title: 'Our Story, History & Leadership | MFM Guitar Choir',
    description:
      'Discover the history of the MFM Guitar Choir since September 3, 2006 at MFM International Headquarters, Lagos, and leadership under Dr. Joseph Olubukola.',
  },
  '/music': {
    title: 'Music Archive & Official Discography | MFM Guitar Choir',
    description:
      'Explore 32 official MFM Guitar Choir releases and over 88 worship songs across Apple Music, Spotify, Audiomack, SoundCloud, and YouTube.',
  },
  '/watch': {
    title: 'Watch GTCH Video Library | MFM Guitar Choir',
    description:
      'Watch verified MFM Guitar Choir concerts, multi-year New Year Retreats, New Song Challenge rounds, instrumental competitions, and Choir Awards performances.',
  },
  '/programmes': {
    title: 'Programmes, Events & Guidelines | MFM Guitar Choir',
    description:
      'Explore National Guitar Training, New Song Challenge, Mid-Year & New Year Retreats, event schedules, and MFM Guitar Choir guidelines.',
  },
  '/register': {
    title: 'Programme & Retreat Registration | MFM Guitar Choir',
    description:
      'Register for MFM Guitar Choir retreats, National Guitar Training, and annual programmes through regional coordinators and the GTCH digital registration portal.',
  },
  '/gallery': {
    title: 'Photographic Gallery | MFM Guitar Choir',
    description:
      'Browse authentic MFM Guitar Choir photographs from annual concerts, retreats, youth guitar training, New Song Challenge, and regional ministrations.',
  },
  '/news': {
    title: 'News, Announcements & Articles | MFM Guitar Choir',
    description:
      'Read verified announcements, music release news, and ministry updates from the MFM Guitar Choir.',
  },
  '/connect': {
    title: 'Connect With Us | MFM Guitar Choir',
    description:
      'Connect with official MFM Guitar Choir social channels, streaming platforms, and International Headquarters administration.',
  },
};

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default async function handler(request: Request, context: EdgeContext): Promise<Response> {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const reqUrl = new URL(request.url);
  const origin = `https://${reqUrl.host}`;
  const cleanPath = reqUrl.pathname === '/' ? '/' : reqUrl.pathname.replace(/\/+$/, '');
  const fullUrl = `${origin}${cleanPath}`;

  let html = await response.text();

  // Replace any placeholder or build-time origin with the exact live HTTPS origin
  html = html.replace(/__SITE_URL__/g, origin);
  html = html.replace(
    /(property="og:image(?::secure_url)?"|name="twitter:image"|itemprop="image")\s+content="[^"]*\/(og-logo(?:-square)?\.png)"/g,
    `$1 content="${origin}/$2"`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${escapeHtmlAttr(fullUrl)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${escapeHtmlAttr(fullUrl)}" />`
  );

  const routeMeta = ROUTE_META[cleanPath];
  if (routeMeta) {
    const safeTitle = escapeHtmlAttr(routeMeta.title);
    const safeDesc = escapeHtmlAttr(routeMeta.description);
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${safeTitle}</title>`);
    html = html.replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${safeTitle}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${safeTitle}" />`
    );
    html = html.replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${safeDesc}" />`
    );
    html = html.replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${safeDesc}" />`
    );
  }

  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
