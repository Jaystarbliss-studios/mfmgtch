import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Play,
  Radio,
  Search,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OFFICIAL_LINKS, WATCH_CATEGORIES } from '../data/verifiedSeed';
import { extractYouTubeVideoId } from '../lib/contentService';
import { SafeImage } from '../components/SafeImage';
import { PageHeroHeader } from '../components/PageHeroHeader';
import { usePageMeta } from '../hooks/usePageMeta';
import type { VideoItem } from '../types/platform';

interface LiveBroadcastResponse {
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

const LIVE_POLL_INTERVAL_MS = 3 * 60 * 1000;
const VIDEOS_PER_PAGE = 12;

export const WatchPage: React.FC = () => {
  const { videos: curatedVideos, settings } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();

  usePageMeta({
    title: 'Video Library | MFM Guitar Choir',
    description:
      'Discover MFM Guitar Choir performances, worship sessions, retreats, live broadcasts, and special events.',
  });

  const [apiVideos, setApiVideos] = useState<VideoItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // Live broadcast status (reuses existing quota-safe endpoint + CMS manual override)
  const [liveStatus, setLiveStatus] = useState<LiveBroadcastResponse | null>(null);
  const [liveLoading, setLiveLoading] = useState(true);
  const [livePlayerOpen, setLivePlayerOpen] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || 'All'
  );
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [playerOpen, setPlayerOpen] = useState(false);

  const channelId = settings.youtubeChannelId || 'UCfzWfVg-545uhAlmGNMFmQQ';

  const checkLiveBroadcast = useCallback(async () => {
    try {
      const url = new URL('/api/youtube-videos', window.location.origin);
      url.searchParams.set('mode', 'live');
      url.searchParams.set('channelId', channelId);
      const res = await fetch(url.toString());
      if (!res.ok) return;
      const data = (await res.json()) as LiveBroadcastResponse;
      if (typeof data?.isLive === 'boolean') {
        setLiveStatus(data);
      }
    } catch {
      // Quietly fall back to offline / admin manual override
    } finally {
      setLiveLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    checkLiveBroadcast();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkLiveBroadcast();
      }
    }, LIVE_POLL_INTERVAL_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkLiveBroadcast();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [checkLiveBroadcast]);

  // Resolve active live broadcast: 1) Automatic verified YouTube Live -> 2) Manual admin override -> 3) Offline
  const activeLiveBroadcast = useMemo(() => {
    if (liveStatus?.isLive && liveStatus.broadcast?.videoId) {
      return {
        videoId: liveStatus.broadcast.videoId,
        title: liveStatus.broadcast.title || 'MFM Guitar Choir Live Broadcast',
        thumbnailUrl:
          liveStatus.broadcast.thumbnailUrl ||
          `https://i.ytimg.com/vi/${liveStatus.broadcast.videoId}/hqdefault.jpg`,
        watchUrl:
          liveStatus.broadcast.watchUrl ||
          `https://www.youtube.com/watch?v=${liveStatus.broadcast.videoId}`,
        channelTitle: liveStatus.broadcast.channelTitle || 'MFM Guitar Choir',
      };
    }

    if (settings.liveOverrideActive && settings.liveOverrideUrl) {
      const manualId = extractYouTubeVideoId(settings.liveOverrideUrl);
      if (manualId) {
        return {
          videoId: manualId,
          title: settings.liveOverrideTitle?.trim() || 'MFM Guitar Choir Live Broadcast',
          thumbnailUrl: `https://i.ytimg.com/vi/${manualId}/hqdefault.jpg`,
          watchUrl: `https://www.youtube.com/watch?v=${manualId}`,
          channelTitle: 'MFM Guitar Choir',
        };
      }
    }

    return null;
  }, [liveStatus, settings.liveOverrideActive, settings.liveOverrideTitle, settings.liveOverrideUrl]);

  const fetchYouTubeBatch = useCallback(
    async (pageToken = '') => {
      try {
        const url = new URL('/api/youtube-videos', window.location.origin);
        url.searchParams.set('channelId', channelId);
        if (pageToken) url.searchParams.set('pageToken', pageToken);

        const res = await fetch(url.toString());
        if (!res.ok) return;
        const data = await res.json();
        if (data.configured && Array.isArray(data.videos)) {
          setApiVideos((prev) => (pageToken ? [...prev, ...data.videos] : data.videos));
          setNextPageToken(data.nextPageToken || null);
        }
      } catch {
        // Fallback smoothly to curated Firestore / verified archive
      }
    },
    [channelId]
  );

  useEffect(() => {
    fetchYouTubeBatch();
  }, [fetchYouTubeBatch]);

  // Sync ?category= URL query changes
  useEffect(() => {
    const paramCat = searchParams.get('category') || 'All';
    setSelectedCategory(paramCat);
  }, [searchParams]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedYear, searchQuery]);

  // Merge Firestore curated videos + YouTube API uploads deduplicated by YouTube ID
  const allVideos = useMemo(() => {
    const map = new Map<string, VideoItem>();
    curatedVideos.forEach((v) => {
      const ytId = v.youtubeId || (v.youtubeUrl ? extractYouTubeVideoId(v.youtubeUrl) : null);
      map.set(ytId || v.id, { ...v, youtubeId: ytId || undefined });
    });
    apiVideos.forEach((v) => {
      const ytId = v.youtubeId || (v.youtubeUrl ? extractYouTubeVideoId(v.youtubeUrl) : null);
      const key = ytId || v.id;
      if (!map.has(key)) {
        map.set(key, { ...v, youtubeId: ytId || undefined });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.year - a.year);
  }, [curatedVideos, apiVideos]);

  // Dynamic categories in canonical GTCH order plus any custom CMS categories
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    WATCH_CATEGORIES.forEach((c) => counts.set(c, 0));
    allVideos.forEach((v) => {
      if (v.category) {
        counts.set(v.category, (counts.get(v.category) || 0) + 1);
      }
    });
    return Array.from(counts.entries()).filter(([, count]) => count > 0);
  }, [allVideos]);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    allVideos.forEach((v) => {
      if (v.year) set.add(v.year);
    });
    return Array.from(set)
      .sort((a, b) => b - a)
      .map(String);
  }, [allVideos]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allVideos.filter((v) => {
      if (selectedCategory !== 'All' && v.category !== selectedCategory) return false;
      if (selectedYear !== 'All' && String(v.year) !== selectedYear) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        (v.programme || '').toLowerCase().includes(q) ||
        (v.round || '').toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.originChannel.toLowerCase().includes(q)
      );
    });
  }, [allVideos, selectedCategory, selectedYear, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / VIDEOS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedVideos = useMemo(() => {
    const start = (safePage - 1) * VIDEOS_PER_PAGE;
    return filteredVideos.slice(start, start + VIDEOS_PER_PAGE);
  }, [filteredVideos, safePage]);

  const selectedVideo = useMemo(() => {
    if (activeVideoId) {
      const fromFiltered = filteredVideos.find((v) => v.id === activeVideoId);
      if (fromFiltered) return fromFiltered;
      const fromAll = allVideos.find((v) => v.id === activeVideoId);
      if (fromAll) return fromAll;
    }
    return filteredVideos.find((v) => v.featured) || filteredVideos[0] || allVideos[0] || null;
  }, [filteredVideos, allVideos, activeVideoId]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== 'All' || selectedYear !== 'All';

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    const nextParams = new URLSearchParams(searchParams);
    if (cat === 'All') {
      nextParams.delete('category');
    } else {
      nextParams.set('category', cat);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedYear('All');
    handleSelectCategory('All');
  };

  const handleSelectVideo = (video: VideoItem) => {
    setActiveVideoId(video.id);
    setPlayerOpen(true);
    setLivePlayerOpen(false);
    window.setTimeout(() => {
      document
        .getElementById('featured-video-stage')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handlePlayFeaturedFromHero = () => {
    if (!selectedVideo) return;
    handleSelectVideo(selectedVideo);
  };

  const handleBrowseVideos = () => {
    document
      .getElementById('video-archive-grid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLiveToolbarClick = () => {
    if (activeLiveBroadcast) {
      setLivePlayerOpen(true);
      setPlayerOpen(false);
    }
    document
      .getElementById('live-broadcast-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    document
      .getElementById('video-archive-grid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleLoadMore = async () => {
    if (!nextPageToken) return;
    setLoadingMore(true);
    await fetchYouTubeBatch(nextPageToken);
    setLoadingMore(false);
  };

  return (
    <div className="pt-16 sm:pt-18 bg-[#0A1628] text-white min-h-screen overflow-x-clip">
      {/* 1. Atmospheric Video Library Hero Header + Integrated Filter Toolbar */}
      <PageHeroHeader
        title="Video"
        accentTitle="Library"
        subtitle="Discover MFM Guitar Choir performances, worship sessions, retreats and special events."
        backgroundImage="/images/MFM%20GTCH%201111.jpg"
        backgroundAlt="MFM Guitar Choir live guitar ministration under worship stage lighting"
        imagePosition="object-center lg:object-[75%_30%]"
        actions={
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleBrowseVideos}
              className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 bg-[#D946EF] text-white text-xs sm:text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
              <span>Browse Videos</span>
            </button>
            <a
              href={OFFICIAL_LINKS.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-200 hover:text-[#E879F9] transition-colors"
            >
              <span>Official YouTube Channel</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        }
        rightSlot={
          selectedVideo?.youtubeId ? (
            <div className="hidden lg:flex items-center justify-center">
              <button
                type="button"
                onClick={handlePlayFeaturedFromHero}
                aria-label={`Play featured video: ${selectedVideo.title}`}
                className="group relative flex flex-col items-center gap-2.5 cursor-pointer focus-visible:outline-none"
              >
                <span className="w-20 h-20 rounded-full border-2 border-white/80 bg-[#0A1628]/45 backdrop-blur-sm text-white flex items-center justify-center shadow-[0_0_40px_rgba(217,70,239,0.3)] group-hover:scale-105 group-hover:bg-[#D946EF] group-hover:border-[#D946EF] transition-all">
                  <Play className="w-8 h-8 ml-1 fill-current" />
                </span>
                <span className="text-xs font-medium text-slate-200/90 group-hover:text-white transition-colors">
                  Watch Featured
                </span>
              </button>
            </div>
          ) : undefined
        }
        bottomSlot={
          <div
            aria-label="Filter video archive"
            className="bg-[#0A1628]/80 backdrop-blur-md border border-white/15 p-2 sm:p-2.5 space-y-2"
          >
            <div className="flex flex-col lg:flex-row lg:items-center gap-2 sm:gap-2.5">
              {/* Search Input */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search videos..."
                  aria-label="Search videos"
                  className="w-full h-9 sm:h-10 pl-8 sm:pl-9 pr-8 bg-[#0e1c36]/90 border border-white/12 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:border-[#D946EF] focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div aria-hidden="true" className="hidden lg:block w-px h-6 bg-white/12 shrink-0" />

              {/* Compact 2-Column Mobile / Inline Desktop Selectors + Live Button */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-center gap-2 sm:gap-2.5 shrink-0">
                {/* Category Selector */}
                <div className="relative min-w-0">
                  <LayoutGrid className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Filter by category"
                    value={selectedCategory}
                    onChange={(e) => handleSelectCategory(e.target.value)}
                    className="w-full lg:w-48 h-9 sm:h-10 pl-8 sm:pl-9 pr-7 sm:pr-8 bg-[#0e1c36]/90 border border-white/12 text-xs sm:text-sm text-white focus:border-[#D946EF] focus:outline-none appearance-none cursor-pointer transition-colors truncate"
                  >
                    <option value="All">All Categories</option>
                    {categoryStats.map(([cat, count]) => (
                      <option key={cat} value={cat}>
                        {cat} ({count})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Year Selector */}
                <div className="relative min-w-0">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Filter by year"
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full lg:w-32 h-9 sm:h-10 pl-8 sm:pl-9 pr-7 sm:pr-8 bg-[#0e1c36]/90 border border-white/12 text-xs sm:text-sm text-white focus:border-[#D946EF] focus:outline-none appearance-none cursor-pointer transition-colors"
                  >
                    <option value="All">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Live Broadcast Quick Button */}
                <button
                  type="button"
                  onClick={handleLiveToolbarClick}
                  className={`col-span-2 sm:col-span-1 h-9 sm:h-10 px-3 sm:px-3.5 border text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
                    activeLiveBroadcast
                      ? 'bg-[#D946EF]/20 border-[#D946EF]/75 text-white hover:bg-[#D946EF]/30'
                      : 'bg-[#0e1c36]/90 border-white/12 text-slate-200 hover:border-[#D946EF]/50 hover:text-white'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      activeLiveBroadcast ? 'bg-red-500 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  <span className="truncate">Live Broadcast</span>
                  <Radio className="w-3.5 h-3.5 text-[#E879F9] shrink-0" />
                </button>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-white/10 text-[11px] sm:text-xs px-0.5">
                <span className="font-mono-tabular text-slate-300">
                  {filteredVideos.length} {filteredVideos.length === 1 ? 'result' : 'results'}
                </span>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="font-medium text-[#E879F9] hover:text-white transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        }
      />

      {/* Main Single-Column Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 sm:space-y-10">
        {/* 2. Atmospheric Live Broadcast Card (Dynamic Live / Offline State) */}
        <section
          id="live-broadcast-section"
          aria-label="Live broadcast status"
          className="scroll-mt-24"
        >
          <div className="relative overflow-hidden border border-white/12 bg-[#0e1c36]">
            {/* Related Worship Concert Backdrop */}
            <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
              <SafeImage
                src="https://i.ytimg.com/vi/XWJIoOhhcjA/maxresdefault.jpg"
                alt=""
                width={1400}
                className="w-full h-full object-cover object-center opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0A1628] via-[#0e1c36]/90 to-[#2a1242]/55" />
            </div>

            <div className="relative z-10 p-5 sm:p-7">
              {liveLoading && !activeLiveBroadcast ? (
                <div
                  aria-busy="true"
                  className="flex items-center justify-between gap-4 py-1 animate-pulse"
                >
                  <div className="space-y-2">
                    <div className="h-5 w-40 bg-white/10" />
                    <div className="h-3.5 w-60 bg-white/10" />
                  </div>
                  <div className="h-9 w-28 bg-white/10 hidden sm:block" />
                </div>
              ) : activeLiveBroadcast ? (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <div className="space-y-2 max-w-2xl">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-red-600 text-[11px] font-bold tracking-wider uppercase text-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        LIVE
                      </span>
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                        Live Broadcast
                      </h2>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        {activeLiveBroadcast.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setLivePlayerOpen((open) => !open);
                            setPlayerOpen(false);
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0A1628] text-xs sm:text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{livePlayerOpen ? 'Hide Live Stream' : 'Watch Live'}</span>
                        </button>
                        <a
                          href={activeLiveBroadcast.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-[#E879F9] transition-colors"
                        >
                          <span>Watch on YouTube</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {livePlayerOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      className="max-w-5xl mx-auto"
                    >
                      <div className="aspect-video bg-[#070f1d] border border-white/15 overflow-hidden">
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${activeLiveBroadcast.videoId}?autoplay=1&rel=0`}
                          title={activeLiveBroadcast.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      </div>
                    </motion.div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                      Live Broadcast
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300">
                      We&apos;re not live at the moment. Live worship services and retreats appear
                      here automatically whenever our stream begins.
                    </p>
                  </div>
                  <a
                    href={`${OFFICIAL_LINKS.youtube}/streams`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 border border-white/25 bg-[#0A1628]/60 text-xs font-semibold text-white hover:border-[#E879F9] hover:text-[#E879F9] transition-colors shrink-0 self-start sm:self-center"
                  >
                    <span>YouTube Live</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 3. Featured Video Player Stage (Opens seamlessly when playing a selected video) */}
        <AnimatePresence>
          {playerOpen && selectedVideo && selectedVideo.youtubeId && (
            <motion.section
              id="featured-video-stage"
              aria-label="Selected video player"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="scroll-mt-24"
            >
              <div className="max-w-5xl mx-auto bg-[#0e1c36]/95 border border-white/12 p-4 sm:p-5 space-y-4">
                <div className="aspect-video bg-[#070f1d] border border-white/10 overflow-hidden">
                  <iframe
                    key={selectedVideo.youtubeId}
                    src={`https://www.youtube-nocookie.com/embed/${selectedVideo.youtubeId}?autoplay=1&rel=0`}
                    title={selectedVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <h2 className="font-display text-lg sm:text-2xl font-semibold text-white leading-snug">
                      {selectedVideo.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                      <span className="font-mono-tabular text-slate-300">{selectedVideo.year}</span>
                      <span aria-hidden="true">|</span>
                      <span>{selectedVideo.category}</span>
                      {selectedVideo.round && (
                        <>
                          <span aria-hidden="true">|</span>
                          <span>{selectedVideo.round}</span>
                        </>
                      )}
                      <span aria-hidden="true">|</span>
                      <span>{selectedVideo.originChannel}</span>
                    </div>
                    {selectedVideo.description && (
                      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-3xl pt-0.5 line-clamp-2">
                        {selectedVideo.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <a
                      href={
                        selectedVideo.youtubeUrl ||
                        `https://www.youtube.com/watch?v=${selectedVideo.youtubeId}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-[#E879F9] transition-colors"
                    >
                      <span>YouTube</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setPlayerOpen(false)}
                      aria-label="Close video player"
                      className="inline-flex items-center gap-1 px-3 py-1.5 border border-white/15 text-xs text-slate-300 hover:text-white hover:border-white/35 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Close</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* 4. Minimalist 3-Column Video Archive Grid */}
        <section id="video-archive-grid" aria-label="Video archive" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
              {selectedCategory === 'All' ? 'All Videos' : selectedCategory}
            </h2>
            <Link
              to="/programmes/new-song-challenge"
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#E879F9] transition-colors"
            >
              <span>New Song Challenge Archive</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {paginatedVideos.length === 0 ? (
            <div className="py-16 text-center border border-white/10 bg-[#0e1c36]/50 px-6 space-y-4">
              <p className="text-sm text-slate-300">No videos match your current filters.</p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-5 py-2.5 bg-[#D946EF] text-white text-xs font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedVideos.map((video) => {
                const isSelected = playerOpen && selectedVideo?.id === video.id;
                return (
                  <article key={video.id} className="group min-w-0">
                    <button
                      type="button"
                      onClick={() => handleSelectVideo(video)}
                      aria-pressed={isSelected}
                      className={`w-full h-full flex flex-col text-left rounded-xl overflow-hidden bg-[#0e1c36]/90 border transition-all duration-200 cursor-pointer focus-visible:outline-none ${
                        isSelected
                          ? 'border-[#D946EF] shadow-[0_0_24px_rgba(217,70,239,0.22)]'
                          : 'border-white/10 hover:border-[#D946EF]/50 hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Clean 16:9 Thumbnail with Outlined Play Circle */}
                      <div className="relative w-full aspect-video bg-[#070f1d] overflow-hidden">
                        <SafeImage
                          src={
                            video.thumbnailUrl ||
                            (video.youtubeId
                              ? `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`
                              : '/images/MFM%20GTCH%20CHOIR%201.jpg')
                          }
                          alt={video.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          width={560}
                        />
                        <div className="absolute inset-0 bg-[#0A1628]/25 group-hover:bg-[#0A1628]/10 transition-colors flex items-center justify-center">
                          <span
                            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'bg-[#D946EF] border-[#D946EF] text-white'
                                : 'border-white/85 bg-[#0A1628]/45 backdrop-blur-[2px] text-white group-hover:bg-[#D946EF] group-hover:border-[#D946EF]'
                            }`}
                          >
                            <Play className="w-4 h-4 ml-0.5 fill-current" />
                          </span>
                        </div>
                        {isSelected && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#0A1628]/85 text-[11px] font-medium text-[#E879F9]">
                            Now Playing
                          </span>
                        )}
                      </div>

                      {/* Clean Card Typography */}
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                        <h3
                          className={`text-sm sm:text-[15px] font-semibold leading-snug line-clamp-2 transition-colors ${
                            isSelected
                              ? 'text-[#E879F9]'
                              : 'text-white group-hover:text-[#E879F9]'
                          }`}
                        >
                          {video.title}
                        </h3>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="font-mono-tabular">{video.year}</span>
                          <span aria-hidden="true" className="text-slate-600">
                            |
                          </span>
                          <span className="truncate">{video.round || video.category}</span>
                        </div>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* Clean Numbered Pagination + API Load More */}
          {(totalPages > 1 || nextPageToken) && (
            <div className="pt-4 flex flex-col items-center gap-4">
              {totalPages > 1 && (
                <nav
                  aria-label="Video library pagination"
                  className="flex items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => handlePageChange(safePage - 1)}
                    aria-label="Previous page"
                    className="w-9 h-9 border border-white/12 bg-[#0e1c36] text-slate-300 hover:border-[#D946EF]/60 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => handlePageChange(page)}
                      aria-current={page === safePage ? 'page' : undefined}
                      className={`w-9 h-9 text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                        page === safePage
                          ? 'bg-[#D946EF] text-white'
                          : 'border border-white/12 bg-[#0e1c36] text-slate-300 hover:border-[#D946EF]/60 hover:text-white'
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => handlePageChange(safePage + 1)}
                    aria-label="Next page"
                    className="w-9 h-9 border border-white/12 bg-[#0e1c36] text-slate-300 hover:border-[#D946EF]/60 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </nav>
              )}

              {nextPageToken && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  className="px-6 py-2.5 border border-white/15 text-xs sm:text-sm font-medium text-white hover:border-[#D946EF] hover:text-[#E879F9] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {loadingMore ? 'Loading more videos...' : 'Load More Videos from YouTube'}
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
