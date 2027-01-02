const DEFAULT_YOUTUBE_CHANNEL_ID = 'UCfzWfVg-545uhAlmGNMFmQQ';

const LIVE_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes when live so ended broadcasts clear promptly
const OFFLINE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes when offline to conserve quota
const SEARCH_QUOTA_COOLDOWN_MS = 15 * 60 * 1000; // Max 1 search.list fallback call per 15 min

export interface LiveBroadcastPayload {
  isLive: boolean;
  source: 'youtube_verified_auto' | 'youtube_channel_live' | 'offline';
  checkedAt: string;
  channelId: string;
  broadcast: {
    videoId: string;
    title: string;
    thumbnailUrl: string;
    watchUrl: string;
    channelTitle: string;
    startedAt?: string;
  } | null;
}

const liveStatusCache = new Map<string, { expiresAt: number; payload: LiveBroadcastPayload }>();
const lastSearchQueryAt = new Map<string, number>();

export function sanitizeChannelId(raw?: string): string {
  if (raw && /^[a-zA-Z0-9_-]{10,40}$/.test(raw)) {
    return raw;
  }
  return DEFAULT_YOUTUBE_CHANNEL_ID;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/**
 * Layer 1: Zero-quota check of YouTube's public channel /live endpoint.
 * Strictly requires active live metadata (never treats normal uploads or upcoming premieres as live).
 */
async function probeChannelLivePage(channelId: string): Promise<{
  videoId: string;
  title: string;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MFMGTCHLiveStatus/1.0)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return null;
    const html = await res.text();

    // Must explicitly indicate an active live stream (not upcoming premiere, not ended VOD)
    const isLiveNow =
      /"isLiveNow"\s*:\s*true/.test(html) ||
      (/"isLive"\s*:\s*true/.test(html) &&
        !/"isUpcoming"\s*:\s*true/.test(html) &&
        !/"isLiveDvrEnabled"\s*:\s*false/.test(html));

    if (!isLiveNow) return null;

    // Extract canonical watch video ID
    const canonicalMatch =
      html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/) ||
      html.match(/"videoId"\s*:\s*"([a-zA-Z0-9_-]{11})"/);

    const videoId = canonicalMatch?.[1];
    if (!videoId) return null;

    // Ensure it belongs to the expected channel if channelId appears in response
    if (html.includes('"channelId":"') && !html.includes(`"channelId":"${channelId}"`)) {
      return null;
    }

    const titleMatch =
      html.match(/<meta\s+name="title"\s+content="([^"]+)"/) ||
      html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/);
    const title = titleMatch?.[1]
      ? decodeHtmlEntities(titleMatch[1]).replace(/\s*-\s*YouTube$/, '').trim()
      : 'MFM Guitar Choir Live Broadcast';

    return { videoId, title };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Layer 2: Low-cost (1 quota unit) YouTube Data API videos.list verification.
 * Authoritatively confirms liveBroadcastContent === 'live' AND actualStartTime set AND no actualEndTime.
 */
async function verifyVideoIsActivelyLive(
  videoId: string,
  expectedChannelId: string,
  apiKey: string
): Promise<LiveBroadcastPayload['broadcast'] | null> {
  const url = new URL('https://www.googleapis.com/youtube/v3/videos');
  url.searchParams.set('part', 'snippet,liveStreamingDetails');
  url.searchParams.set('id', videoId);
  url.searchParams.set('key', apiKey);

  const res = await fetch(url.toString());
  if (!res.ok) return null;
  const data = (await res.json()) as any;
  const item = data?.items?.[0];
  if (!item) return null;

  const snippet = item.snippet || {};
  const liveDetails = item.liveStreamingDetails || {};

  // Strict live verification: must be currently live on the verified channel and not ended
  if (snippet.channelId && snippet.channelId !== expectedChannelId) return null;
  if (snippet.liveBroadcastContent !== 'live') return null;
  if (!liveDetails.actualStartTime || liveDetails.actualEndTime) return null;

  return {
    videoId,
    title: snippet.title || 'MFM Guitar Choir Live Broadcast',
    thumbnailUrl:
      snippet.thumbnails?.maxres?.url ||
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    channelTitle: snippet.channelTitle || 'MFM Guitar Choir',
    startedAt: liveDetails.actualStartTime,
  };
}

export async function detectChannelLiveBroadcast(
  rawChannelId?: string,
  options?: { forceRefresh?: boolean }
): Promise<LiveBroadcastPayload> {
  const channelId = sanitizeChannelId(rawChannelId);
  const now = Date.now();
  const cached = liveStatusCache.get(channelId);
  if (!options?.forceRefresh && cached && cached.expiresAt > now) {
    return cached.payload;
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  const checkedAt = new Date().toISOString();

  // 1. Try zero-quota channel /live probe first
  const probed = await probeChannelLivePage(channelId);
  if (probed) {
    if (apiKey) {
      const verified = await verifyVideoIsActivelyLive(probed.videoId, channelId, apiKey);
      if (verified) {
        const payload: LiveBroadcastPayload = {
          isLive: true,
          source: 'youtube_verified_auto',
          checkedAt,
          channelId,
          broadcast: verified,
        };
        liveStatusCache.set(channelId, { expiresAt: now + LIVE_CACHE_TTL_MS, payload });
        return payload;
      }
    } else {
      const payload: LiveBroadcastPayload = {
        isLive: true,
        source: 'youtube_channel_live',
        checkedAt,
        channelId,
        broadcast: {
          videoId: probed.videoId,
          title: probed.title,
          thumbnailUrl: `https://i.ytimg.com/vi/${probed.videoId}/hqdefault.jpg`,
          watchUrl: `https://www.youtube.com/watch?v=${probed.videoId}`,
          channelTitle: 'MFM Guitar Choir',
        },
      };
      liveStatusCache.set(channelId, { expiresAt: now + LIVE_CACHE_TTL_MS, payload });
      return payload;
    }
  }

  // 2. Quota-guarded YouTube Data API search.list fallback (max 1 call per 15 min per channel)
  if (apiKey) {
    const lastSearch = lastSearchQueryAt.get(channelId) || 0;
    if (now - lastSearch >= SEARCH_QUOTA_COOLDOWN_MS) {
      lastSearchQueryAt.set(channelId, now);
      try {
        const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
        searchUrl.searchParams.set('part', 'snippet');
        searchUrl.searchParams.set('channelId', channelId);
        searchUrl.searchParams.set('eventType', 'live');
        searchUrl.searchParams.set('type', 'video');
        searchUrl.searchParams.set('maxResults', '1');
        searchUrl.searchParams.set('key', apiKey);

        const searchRes = await fetch(searchUrl.toString());
        if (searchRes.ok) {
          const searchData = (await searchRes.json()) as any;
          const candidateId = searchData?.items?.[0]?.id?.videoId;
          if (candidateId && /^[a-zA-Z0-9_-]{11}$/.test(candidateId)) {
            const verified = await verifyVideoIsActivelyLive(candidateId, channelId, apiKey);
            if (verified) {
              const payload: LiveBroadcastPayload = {
                isLive: true,
                source: 'youtube_verified_auto',
                checkedAt,
                channelId,
                broadcast: verified,
              };
              liveStatusCache.set(channelId, { expiresAt: now + LIVE_CACHE_TTL_MS, payload });
              return payload;
            }
          }
        }
      } catch {
        // Graceful fallback to offline status
      }
    }
  }

  const offlinePayload: LiveBroadcastPayload = {
    isLive: false,
    source: 'offline',
    checkedAt,
    channelId,
    broadcast: null,
  };
  liveStatusCache.set(channelId, { expiresAt: now + OFFLINE_CACHE_TTL_MS, payload: offlinePayload });
  return offlinePayload;
}
