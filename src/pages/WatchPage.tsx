import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Film, Play, Search } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OFFICIAL_LINKS, WATCH_CATEGORIES } from '../data/verifiedSeed';
import { extractYouTubeVideoId } from '../lib/contentService';
import { SafeImage } from '../components/SafeImage';
import { SocialBrandIcon } from '../components/SocialBrandIcon';
import { usePageMeta } from '../hooks/usePageMeta';
import type { VideoItem } from '../types/platform';

export const WatchPage: React.FC = () => {
  const { videos: curatedVideos, settings } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();

  usePageMeta({
    title: 'Watch GTCH | Video & YouTube Library | MFM Guitar Choir',
    description:
      'Watch MFM Guitar Choir annual concerts, New Year retreats, New Song Challenge rounds, Guitar Praise instrumental competitions, Choir Awards, official music videos, and live worship medleys.',
  });

  const [apiVideos, setApiVideos] = useState<VideoItem[]>([]);
  const [apiStatus, setApiStatus] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || 'All'
  );
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [embedPlaying, setEmbedPlaying] = useState(false);

  const fetchYouTubeBatch = async (pageToken = '') => {
    try {
      const channelId = settings.youtubeChannelId || 'UCfzWfVg-545uhAlmGNMFmQQ';
      const url = new URL('/api/youtube-videos', window.location.origin);
      url.searchParams.set('channelId', channelId);
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(url.toString());
      if (!res.ok) {
        setApiStatus('fallback');
        return;
      }
      const data = await res.json();
      if (data.configured && Array.isArray(data.videos)) {
        setApiVideos((prev) => (pageToken ? [...prev, ...data.videos] : data.videos));
        setNextPageToken(data.nextPageToken || null);
        setApiStatus('live');
      } else {
        setApiStatus('fallback');
      }
    } catch {
      setApiStatus('fallback');
    }
  };

  useEffect(() => {
    fetchYouTubeBatch();
  }, [settings.youtubeChannelId]);

  // Merge Firestore curated videos + YouTube API uploads deduplicated by YouTube ID
  const allVideos = useMemo(() => {
    const map = new Map<string, VideoItem>();
    curatedVideos.forEach((v) => {
      const ytId = v.youtubeId || (v.youtubeUrl ? extractYouTubeVideoId(v.youtubeUrl) : null);
      map.set(ytId || v.id, { ...v, youtubeId: ytId || undefined });
    });
    apiVideos.forEach((v) => {
      const key = v.youtubeId || v.id;
      if (!map.has(key)) map.set(key, v);
    });
    return Array.from(map.values()).sort((a, b) => b.year - a.year);
  }, [curatedVideos, apiVideos]);

  // Preserve canonical MFMGTCH watch categories order + any additional CMS categories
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

  const activeYears = useMemo(() => {
    const set = new Set<number>();
    allVideos.forEach((v) => set.add(v.year));
    return ['All', ...Array.from(set).sort((a, b) => b - a).map(String)];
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
        v.category.toLowerCase().includes(q) ||
        v.originChannel.toLowerCase().includes(q)
      );
    });
  }, [allVideos, selectedCategory, selectedYear, searchQuery]);

  const groupedByCategory = useMemo(() => {
    const groups: Array<{ category: string; items: VideoItem[] }> = [];
    for (const [cat] of categoryStats) {
      const items = filteredVideos.filter((v) => v.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [categoryStats, filteredVideos]);

  const selectedVideo = useMemo(() => {
    if (activeVideoId) {
      const found = filteredVideos.find((v) => v.id === activeVideoId);
      if (found) return found;
    }
    return filteredVideos.find((v) => v.featured) || filteredVideos[0] || null;
  }, [filteredVideos, activeVideoId]);

  const newSongChallengeVideos = useMemo(
    () =>
      allVideos.filter(
        (v) =>
          v.category === 'New Song Challenge' ||
          (v.programme || '').toLowerCase().includes('new song challenge')
      ),
    [allVideos]
  );

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    setEmbedPlaying(false);
    if (cat === 'All') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', cat);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const handleSelectVideo = (video: VideoItem) => {
    setActiveVideoId(video.id);
    setEmbedPlaying(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadMore = async () => {
    if (!nextPageToken) return;
    setLoadingMore(true);
    await fetchYouTubeBatch(nextPageToken);
    setLoadingMore(false);
  };

  const showCategoryShelves =
    selectedCategory === 'All' && selectedYear === 'All' && !searchQuery.trim();

  const renderVideoCard = (video: VideoItem) => {
    const isCurrent = selectedVideo?.id === video.id;
    return (
      <article
        key={video.id}
        className={`group border transition-colors ${
          isCurrent
            ? 'border-[#D946EF] bg-[#1a2847]'
            : 'border-white/10 bg-[#111f38] hover:border-white/25'
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelectVideo(video)}
          className="w-full text-left cursor-pointer"
        >
          <div className="relative aspect-video bg-[#0A1628] overflow-hidden">
            <SafeImage
              src={
                video.thumbnailUrl ||
                (video.youtubeId
                  ? `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`
                  : '/images/MFM%20GTCH%20CHOIR%201.jpg')
              }
              alt={video.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-104"
              width={560}
            />
            <div className="absolute inset-0 bg-[#0A1628]/25 group-hover:bg-[#0A1628]/10 transition-colors flex items-center justify-center">
              <span className="w-11 h-11 rounded-full bg-[#0A1628]/80 text-white flex items-center justify-center group-hover:bg-[#D946EF] transition-colors">
                <Play className="w-4 h-4 ml-0.5 fill-current" />
              </span>
            </div>
          </div>
          <div className="p-4 space-y-1.5">
            <div className="text-[11px] font-mono-tabular text-slate-400">
              {video.year} · {video.round || video.category}
            </div>
            <h4 className="font-sans text-sm font-semibold text-white line-clamp-2 group-hover:text-[#E879F9] transition-colors">
              {video.title}
            </h4>
            <div className="text-xs text-slate-400 truncate">{video.originChannel}</div>
          </div>
        </button>
      </article>
    );
  };

  return (
    <div className="pt-16 sm:pt-18 bg-[#0A1628] text-white min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Category & Archive Rail */}
          <aside className="lg:col-span-3 space-y-6 lg:sticky lg:top-24">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-2">
                Watch GTCH
              </p>
              <h1 className="font-display text-3xl font-semibold text-white">Video Library</h1>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Explore {allVideos.length} verified MFM Guitar Choir videos across{' '}
                {categoryStats.length} watchable ministry categories.
              </p>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search concerts, retreats, rounds..."
                aria-label="Search videos"
                className="w-full pl-9 pr-3 py-2.5 bg-[#1a2847] border border-white/12 text-sm text-white placeholder:text-slate-400 focus:border-[#D946EF] focus:outline-none"
              />
            </div>

            {/* All Watchable MFMGTCH Categories */}
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Watchable Categories ({categoryStats.length})
              </div>
              <button
                type="button"
                onClick={() => handleSelectCategory('All')}
                className={`w-full text-left px-3 py-2 text-sm transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  selectedCategory === 'All'
                    ? 'bg-[#D946EF] text-white font-semibold'
                    : 'text-slate-300 hover:bg-[#1a2847] hover:text-white'
                }`}
              >
                <span className="truncate">All Categories</span>
                <span className="font-mono-tabular text-xs opacity-80">{allVideos.length}</span>
              </button>
              {categoryStats.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`w-full text-left px-3 py-2 text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedCategory === cat
                      ? 'bg-[#D946EF] text-white font-semibold'
                      : 'text-slate-300 hover:bg-[#1a2847] hover:text-white'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="font-mono-tabular text-xs opacity-75 shrink-0">{count}</span>
                </button>
              ))}
            </div>

            {/* Year Filter */}
            {activeYears.length > 1 && (
              <div className="pt-4 border-t border-white/10">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Filter by Year
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeYears.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`px-2.5 py-1 text-xs font-mono-tabular cursor-pointer transition-colors ${
                        selectedYear === yr
                          ? 'bg-white text-[#0A1628] font-semibold'
                          : 'bg-[#1a2847] text-slate-300 hover:text-white'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Official YouTube Channel & NSC Link */}
            <div className="pt-4 border-t border-white/10 space-y-2.5 text-xs">
              <a
                href={OFFICIAL_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 bg-[#1a2847] border border-white/10 text-slate-200 hover:border-[#D946EF] hover:text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <SocialBrandIcon platform="YouTube" className="w-4 h-4 shrink-0" />
                  <span>Official YouTube Channel</span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-[#E879F9]" />
              </a>
              <Link
                to="/programmes/new-song-challenge"
                className="flex items-center justify-between p-3 bg-[#1a2847]/60 border border-white/10 text-slate-200 hover:border-[#D946EF] hover:text-white transition-colors"
              >
                <span className="font-medium">New Song Challenge Archive</span>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          </aside>

          {/* Main Cinema Stage & Categorised Library */}
          <main className="lg:col-span-9 space-y-10">
            {/* Featured Stage Player */}
            {selectedVideo && selectedVideo.youtubeId && (
              <section aria-label="Featured video player" className="space-y-4">
                <div className="aspect-video bg-[#1a2847] border border-white/12 overflow-hidden relative">
                  {embedPlaying ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${selectedVideo.youtubeId}?autoplay=1&rel=0`}
                      title={selectedVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="relative w-full h-full group">
                      <SafeImage
                        src={
                          selectedVideo.thumbnailUrl ||
                          `https://i.ytimg.com/vi/${selectedVideo.youtubeId}/hqdefault.jpg`
                        }
                        alt={selectedVideo.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/92 via-[#0A1628]/35 to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setEmbedPlaying(true)}
                          aria-label={`Play ${selectedVideo.title}`}
                          className="w-20 h-20 rounded-full bg-[#D946EF] text-white flex items-center justify-center hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors cursor-pointer"
                        >
                          <Play className="w-8 h-8 ml-0.5 fill-current" />
                        </button>
                      </div>
                      <div className="absolute bottom-0 inset-x-0 p-6">
                        <div className="text-xs text-[#E879F9] font-mono-tabular mb-1">
                          {selectedVideo.category} · {selectedVideo.year}
                          {selectedVideo.round ? ` · ${selectedVideo.round}` : ''}
                        </div>
                        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                          {selectedVideo.title}
                        </h2>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-white/10">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-2xl font-semibold text-white">
                      {selectedVideo.title}
                    </h2>
                    <div className="text-xs text-slate-400">
                      Channel:{' '}
                      <span className="text-slate-200">{selectedVideo.originChannel}</span>
                      {selectedVideo.isExternalMfmChannel && (
                        <span> · Official MFM / Partner Broadcast</span>
                      )}
                      {selectedVideo.programme && <span> · {selectedVideo.programme}</span>}
                    </div>
                    {selectedVideo.description && (
                      <p className="text-sm text-slate-300 leading-relaxed pt-2 max-w-3xl">
                        {selectedVideo.description}
                      </p>
                    )}
                  </div>
                  <a
                    href={
                      selectedVideo.youtubeUrl ||
                      `https://www.youtube.com/watch?v=${selectedVideo.youtubeId}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#1a2847] border border-white/15 text-xs font-semibold text-white hover:border-[#D946EF] shrink-0"
                  >
                    <SocialBrandIcon platform="YouTube" className="w-4 h-4 shrink-0" />
                    <span>Watch on YouTube</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </section>
            )}

            {/* Category Quick-Switch Strip (Mobile & Quick Access) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => handleSelectCategory('All')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer border transition-colors ${
                  selectedCategory === 'All'
                    ? 'bg-white text-[#0A1628] border-white font-semibold'
                    : 'bg-[#1a2847] text-slate-300 border-white/10 hover:border-white/30'
                }`}
              >
                All Categories
              </button>
              {categoryStats.map(([cat]) => (
                <button
                  key={`strip-${cat}`}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer border transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#D946EF] text-white border-[#D946EF] font-semibold'
                      : 'bg-[#1a2847] text-slate-300 border-white/10 hover:border-white/30'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Categorised Shelves (All Mode) OR Filtered Grid */}
            {filteredVideos.length === 0 ? (
              <div className="py-16 text-center border border-white/10 bg-[#111f38] px-6">
                <p className="text-sm text-slate-300">
                  No videos match your current search or year filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedYear('All');
                    handleSelectCategory('All');
                  }}
                  className="mt-4 px-5 py-2.5 bg-[#D946EF] text-white text-xs font-semibold cursor-pointer"
                >
                  Show All Watch Categories
                </button>
              </div>
            ) : showCategoryShelves ? (
              <div className="space-y-12">
                {groupedByCategory.map(({ category, items }) => (
                  <section key={category} aria-label={category} className="space-y-4">
                    <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                          {category}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
                          {items.length} {items.length === 1 ? 'video' : 'videos'}
                        </p>
                      </div>
                      {items.length > 3 && (
                        <button
                          type="button"
                          onClick={() => handleSelectCategory(category)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E879F9] hover:text-white cursor-pointer shrink-0"
                        >
                          <span>View all {items.length}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {items.slice(0, 3).map(renderVideoCard)}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <section aria-label="Browse videos" className="space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                    {selectedCategory === 'All' ? 'Matching Videos' : selectedCategory} (
                    {filteredVideos.length})
                  </h3>
                  {apiStatus === 'live' && (
                    <span className="text-xs text-slate-400">
                      Synced via server-side YouTube Data API
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredVideos.map(renderVideoCard)}
                </div>

                {nextPageToken && (
                  <div className="pt-4 text-center">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={handleLoadMore}
                      className="px-6 py-3 bg-[#1a2847] border border-white/15 text-sm font-semibold text-white hover:border-[#D946EF] disabled:opacity-50 cursor-pointer"
                    >
                      {loadingMore ? 'Loading more videos...' : 'Load More Videos'}
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* New Song Challenge Highlight Banner */}
            <section className="border border-white/12 bg-[#1a2847]/70 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E879F9]">
                  <Film className="w-4 h-4" />
                  <span>Yearly Contestant &amp; Round Archive</span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-white">
                  New Song Challenge Archive
                </h3>
                <p className="text-sm text-slate-300 max-w-xl">
                  Browse verified New Song Challenge editions organised by year and round (
                  {newSongChallengeVideos.length} verified videos archived across 2022–2026).
                </p>
              </div>
              <Link
                to="/programmes/new-song-challenge"
                className="px-5 py-3 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors shrink-0 text-center"
              >
                Open Archive
              </Link>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
};
