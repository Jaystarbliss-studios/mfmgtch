import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { handleStaffAuthAction, verifyStaffSessionToken } from './netlify/functions/lib/staffAuthEngine';
import { detectChannelLiveBroadcast } from './netlify/functions/lib/youtubeLiveDetector';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const DEFAULT_YOUTUBE_CHANNEL_ID = 'UCfzWfVg-545uhAlmGNMFmQQ';

// In-memory cache for YouTube API quota conservation (15-minute TTL)
const youtubeCache = new Map<string, { expiresAt: number; payload: unknown }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      youtubeConfigured: Boolean(process.env.YOUTUBE_API_KEY),
      cloudinaryConfigured: Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
      ),
    });
  });

  // Server-side Staff Access Code & Multi-Role Session Verification API
  app.post('/api/staff-auth', async (req, res) => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.ip ||
      'unknown';

    const result = await handleStaffAuthAction({
      method: req.method,
      body: req.body && typeof req.body === 'object' ? req.body : {},
      authorization: req.headers.authorization,
      clientIp,
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.statusCode).json(result.body);
  });

  // Server-side YouTube Data API proxy & Live Broadcast detector (never exposes YOUTUBE_API_KEY to browser)
  app.get('/api/youtube-videos', async (req, res) => {
    const channelId =
      typeof req.query.channelId === 'string' && /^[a-zA-Z0-9_-]{10,40}$/.test(req.query.channelId)
        ? req.query.channelId
        : DEFAULT_YOUTUBE_CHANNEL_ID;

    if (req.query.mode === 'live') {
      const forceRefresh = req.query.refresh === '1';
      const liveStatus = await detectChannelLiveBroadcast(channelId, { forceRefresh });
      res.setHeader('Cache-Control', liveStatus.isLive ? 'public, max-age=60' : 'public, max-age=180');
      return res.json(liveStatus);
    }

    const pageToken =
      typeof req.query.pageToken === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(req.query.pageToken)
        ? req.query.pageToken
        : '';

    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
      return res.json({
        source: 'fallback',
        configured: false,
        channelId,
        videos: [],
        nextPageToken: null,
        message: 'YouTube Data API key not configured on server; displaying curated Firestore archive.',
      });
    }

    const cacheKey = `${channelId}:${pageToken}`;
    const cached = youtubeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.payload);
    }

    try {
      // Step 1: Resolve channel uploads playlist ID
      const channelUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
      channelUrl.searchParams.set('part', 'contentDetails,snippet');
      channelUrl.searchParams.set('id', channelId);
      channelUrl.searchParams.set('key', apiKey);

      const channelRes = await fetch(channelUrl.toString());
      if (!channelRes.ok) {
        return res.status(502).json({
          source: 'fallback',
          configured: true,
          videos: [],
          message: 'Unable to reach YouTube Data API at this time.',
        });
      }
      const channelData = (await channelRes.json()) as any;
      const uploadsPlaylistId =
        channelData?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      const channelTitle = channelData?.items?.[0]?.snippet?.title || 'MFM Guitar Choir';

      if (!uploadsPlaylistId) {
        return res.json({
          source: 'youtube_api',
          configured: true,
          channelId,
          channelTitle,
          videos: [],
          nextPageToken: null,
        });
      }

      // Step 2: Fetch paginated playlist items
      const playlistUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
      playlistUrl.searchParams.set('part', 'snippet,contentDetails');
      playlistUrl.searchParams.set('playlistId', uploadsPlaylistId);
      playlistUrl.searchParams.set('maxResults', '12');
      playlistUrl.searchParams.set('key', apiKey);
      if (pageToken) {
        playlistUrl.searchParams.set('pageToken', pageToken);
      }

      const playlistRes = await fetch(playlistUrl.toString());
      if (!playlistRes.ok) {
        return res.status(502).json({
          source: 'fallback',
          configured: true,
          videos: [],
          message: 'YouTube playlist retrieval failed.',
        });
      }
      const playlistData = (await playlistRes.json()) as any;

      const videos = (playlistData.items || [])
        .map((item: any) => {
          const videoId = item?.contentDetails?.videoId || item?.snippet?.resourceId?.videoId;
          if (!videoId) return null;
          const publishedAt = item?.snippet?.publishedAt || '';
          const year = publishedAt ? new Date(publishedAt).getFullYear() : new Date().getFullYear();
          return {
            id: `yt-${videoId}`,
            youtubeId: videoId,
            youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
            title: item?.snippet?.title || 'Untitled Worship Video',
            description: item?.snippet?.description || '',
            category: 'Featured Performances',
            year,
            originChannel: channelTitle,
            isExternalMfmChannel: false,
            thumbnailUrl:
              item?.snippet?.thumbnails?.high?.url ||
              item?.snippet?.thumbnails?.medium?.url ||
              `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            featured: false,
            status: 'published',
            updatedAt: publishedAt || new Date().toISOString(),
          };
        })
        .filter(Boolean);

      const payload = {
        source: 'youtube_api',
        configured: true,
        channelId,
        channelTitle,
        videos,
        nextPageToken: playlistData.nextPageToken || null,
      };

      youtubeCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
      return res.json(payload);
    } catch {
      return res.status(502).json({
        source: 'fallback',
        configured: true,
        videos: [],
        message: 'Temporary error retrieving YouTube videos.',
      });
    }
  });

  // Signed Cloudinary Upload Parameter Generator (secret stays server-side)
  app.post('/api/cloudinary-sign', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authorised staff sign-in required for media uploads.' });
    }

    const idToken = authHeader.slice(7).trim();
    const staffSessionCheck = verifyStaffSessionToken(idToken);
    if (!staffSessionCheck.valid) {
      const fs = await import('fs');
      let webApiKey = process.env.FIREBASE_WEB_API_KEY || '';
      if (!webApiKey) {
        try {
          const cfg = JSON.parse(
            fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8')
          );
          webApiKey = cfg.apiKey || '';
        } catch {
          webApiKey = '';
        }
      }

      if (!webApiKey) {
        return res.status(500).json({ error: 'Authentication verification configuration missing.' });
      }

      try {
        const verifyRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          }
        );
        if (!verifyRes.ok) {
          return res.status(401).json({ error: 'Invalid or expired authentication token.' });
        }
        const verifyData = (await verifyRes.json()) as any;
        const verifiedUser = verifyData?.users?.[0];
        const verifiedEmail = String(verifiedUser?.email || '').toLowerCase();
        if (!verifiedEmail || !verifiedUser?.emailVerified) {
          return res.status(401).json({ error: 'Verified account required for media uploads.' });
        }

        const allowlist = new Set(
          (process.env.ADMIN_EMAIL_ALLOWLIST || '')
            .split(',')
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean)
        );
        allowlist.add('johnrufai242@gmail.com');
        if (!allowlist.has(verifiedEmail)) {
          return res.status(403).json({
            error: 'Your account is not authorised for Cloudinary signed uploads.',
          });
        }
      } catch {
        return res.status(502).json({ error: 'Unable to verify authentication token right now.' });
      }
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(503).json({
        configured: false,
        error: 'Cloudinary environment variables are not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server.',
      });
    }

    const rawFolder = typeof req.body?.folder === 'string' ? req.body.folder : 'mfmgtch/public';
    const safeFolder = /^[a-zA-Z0-9/_-]{1,80}$/.test(rawFolder) ? rawFolder : 'mfmgtch/public';
    const accessMode = req.body?.accessMode === 'authenticated' ? 'authenticated' : 'public';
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
      .map((k) => `${k}=${paramsToSign[k]}`)
      .join('&');

    const signature = crypto
      .createHash('sha1')
      .update(sortedString + apiSecret)
      .digest('hex');

    return res.json({
      configured: true,
      cloudName,
      apiKey,
      timestamp,
      folder: safeFolder,
      accessMode,
      signature,
    });
  });

  // Legacy redirects from old static HTML paths to clean SPA routes
  app.get('/blog.html', (_req, res) => res.redirect(301, '/news'));
  app.get('/gallery.html', (_req, res) => res.redirect(301, '/gallery'));
  app.get('/admin.html', (_req, res) => res.redirect(301, '/admin'));

  const resolveRequestOrigin = (req: express.Request): string => {
    const envOrigin = (process.env.APP_URL || process.env.URL || '').replace(/\/+$/, '');
    const host = req.get('x-forwarded-host') || req.get('host') || '';
    if (host && !host.startsWith('127.0.0.1') && !host.startsWith('localhost')) {
      const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
      return `${proto}://${host}`;
    }
    if (envOrigin) return envOrigin;
    return host ? `${req.protocol || 'http'}://${host}` : `http://localhost:${PORT}`;
  };

  if (process.env.NODE_ENV === 'production') {
    const fs = await import('fs');
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const rawHtml = fs.readFileSync(indexPath, 'utf8');
      const origin = resolveRequestOrigin(req);
      res.type('html').send(rawHtml.replace(/__SITE_URL__/g, origin));
    });
  } else {
    const fs = await import('fs');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const origin = resolveRequestOrigin(req);
        const transformed = await vite.transformIndexHtml(
          req.originalUrl,
          rawHtml.replace(/__SITE_URL__/g, origin)
        );
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`MFM Guitar Choir platform running at http://${HOST}:${PORT}`);
  });
}

startServer();
