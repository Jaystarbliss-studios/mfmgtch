import { detectChannelLiveBroadcast } from './lib/youtubeLiveDetector';

const DEFAULT_YOUTUBE_CHANNEL_ID = 'UCfzWfVg-545uhAlmGNMFmQQ';
const CACHE_TTL_MS = 15 * 60 * 1000;
const responseCache = new Map<string, { expiresAt: number; body: string }>();

interface NetlifyEvent {
  httpMethod: string;
  queryStringParameters?: Record<string, string | undefined>;
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const rawChannelId = event.queryStringParameters?.channelId || '';
  const channelId = /^[a-zA-Z0-9_-]{10,40}$/.test(rawChannelId)
    ? rawChannelId
    : DEFAULT_YOUTUBE_CHANNEL_ID;

  // Dedicated server-side live broadcast detection endpoint (?mode=live)
  if (event.queryStringParameters?.mode === 'live') {
    const forceRefresh = event.queryStringParameters?.refresh === '1';
    const liveStatus = await detectChannelLiveBroadcast(channelId, { forceRefresh });
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': liveStatus.isLive ? 'public, max-age=60' : 'public, max-age=180',
      },
      body: JSON.stringify(liveStatus),
    };
  }

  const rawPageToken = event.queryStringParameters?.pageToken || '';
  const pageToken = /^[a-zA-Z0-9_-]{1,64}$/.test(rawPageToken) ? rawPageToken : '';

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=300',
      },
      body: JSON.stringify({
        source: 'fallback',
        configured: false,
        channelId,
        videos: [],
        nextPageToken: null,
        message: 'YouTube Data API key is not configured on Netlify; displaying curated Firestore archive.',
      }),
    };
  }

  const cacheKey = `${channelId}:${pageToken}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=900',
      },
      body: cached.body,
    };
  }

  try {
    const channelUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
    channelUrl.searchParams.set('part', 'contentDetails,snippet');
    channelUrl.searchParams.set('id', channelId);
    channelUrl.searchParams.set('key', apiKey);

    const channelRes = await fetch(channelUrl.toString());
    if (!channelRes.ok) {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'fallback',
          configured: true,
          videos: [],
          message: 'Unable to reach YouTube Data API at this time.',
        }),
      };
    }

    const channelData = (await channelRes.json()) as any;
    const uploadsPlaylistId =
      channelData?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    const channelTitle = channelData?.items?.[0]?.snippet?.title || 'MFM Guitar Choir';

    if (!uploadsPlaylistId) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'youtube_api',
          configured: true,
          channelId,
          channelTitle,
          videos: [],
          nextPageToken: null,
        }),
      };
    }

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
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'fallback',
          configured: true,
          videos: [],
          message: 'YouTube playlist retrieval failed.',
        }),
      };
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

    const body = JSON.stringify({
      source: 'youtube_api',
      configured: true,
      channelId,
      channelTitle,
      videos,
      nextPageToken: playlistData.nextPageToken || null,
    });

    responseCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, body });

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=900',
      },
      body,
    };
  } catch {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'fallback',
        configured: true,
        videos: [],
        message: 'Temporary error retrieving YouTube videos.',
      }),
    };
  }
};
