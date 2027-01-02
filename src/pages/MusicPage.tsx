import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Disc3,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OFFICIAL_LINKS } from '../data/verifiedSeed';
import { SafeImage } from '../components/SafeImage';
import { SocialBrandIcon } from '../components/SocialBrandIcon';
import { PageHeroHeader } from '../components/PageHeroHeader';
import { usePageMeta } from '../hooks/usePageMeta';
import type { MusicRelease, MusicTrack } from '../types/platform';

type MusicFilterType =
  | 'all'
  | 'Album'
  | 'EP'
  | 'Single'
  | 'Live Release'
  | 'Instrumental'
  | 'collaborations';

const MUSIC_TYPE_OPTIONS: ReadonlyArray<{ id: MusicFilterType; label: string }> = [
  { id: 'all', label: 'All Music' },
  { id: 'Album', label: 'Albums' },
  { id: 'EP', label: 'EPs' },
  { id: 'Single', label: 'Singles' },
  { id: 'Live Release', label: 'Live' },
  { id: 'Instrumental', label: 'Instrumentals' },
  { id: 'collaborations', label: 'Collaborations' },
];

export const MusicPage: React.FC = () => {
  const { releases, tracks } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();

  usePageMeta({
    title: 'Music Archive & Discography | MFM Guitar Choir',
    description:
      'Explore the complete chronological MFM Guitar Choir discography: albums, EPs, singles, collaborations, and streaming destinations across Spotify, Apple Music, Audiomack, and SoundCloud.',
  });

  const initialFilter = (searchParams.get('filter') as MusicFilterType) || 'all';
  const initialReleaseId = searchParams.get('release') || '';

  const [typeFilter, setTypeFilter] = useState<MusicFilterType>(initialFilter);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedReleases, setExpandedReleases] = useState<Record<string, boolean>>({});

  // Dynamically measure actual fixed navbar + sticky toolbar heights so year markers never clip
  const toolbarRef = useRef<HTMLElement | null>(null);
  const [stickyTopPx, setStickyTopPx] = useState<number>(168);

  useEffect(() => {
    const computeStickyTop = () => {
      const headerEl = document.querySelector('header');
      const navHeight = headerEl ? Math.ceil(headerEl.getBoundingClientRect().height) : 72;
      const toolbarHeight = toolbarRef.current
        ? Math.ceil(toolbarRef.current.getBoundingClientRect().height)
        : 72;
      setStickyTopPx(navHeight + toolbarHeight + 24);
    };

    computeStickyTop();
    window.addEventListener('resize', computeStickyTop);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(computeStickyTop);
      const headerEl = document.querySelector('header');
      if (headerEl) observer.observe(headerEl);
      if (toolbarRef.current) observer.observe(toolbarRef.current);
    }

    return () => {
      window.removeEventListener('resize', computeStickyTop);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const paramFilter = searchParams.get('filter') as MusicFilterType | null;
    if (paramFilter) setTypeFilter(paramFilter);
    const relParam = searchParams.get('release');
    if (relParam) {
      setExpandedReleases((prev) => ({ ...prev, [relParam]: true }));
      window.setTimeout(() => {
        document
          .getElementById(`release-${relParam}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [searchParams]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    releases.forEach((r) => years.add(r.yearLabel || String(r.year)));
    tracks.forEach((t) => years.add(t.yearLabel || String(t.year || 'Various')));
    return Array.from(years).sort((a, b) => {
      if (a === 'Various') return 1;
      if (b === 'Various') return -1;
      return Number(b) - Number(a);
    });
  }, [releases, tracks]);

  const tracksByRelease = useMemo(() => {
    const map = new Map<string, MusicTrack[]>();
    tracks.forEach((track) => {
      const key = track.releaseId || 'unassigned';
      const list = map.get(key) || [];
      list.push(track);
      map.set(key, list);
    });
    map.forEach((list) =>
      list.sort((a, b) => (a.trackNumber ?? 999) - (b.trackNumber ?? 999))
    );
    return map;
  }, [tracks]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return releases
      .map((release) => {
        const relTracks = tracksByRelease.get(release.id) || [];
        const relYear = release.yearLabel || String(release.year);

        const matchingTracks = relTracks.filter((track) => {
          const trackYear = track.yearLabel || String(track.year || 'Various');
          if (yearFilter !== 'all' && trackYear !== yearFilter && relYear !== yearFilter) {
            return false;
          }
          if (typeFilter === 'collaborations' && !track.features) {
            return false;
          }
          if (
            typeFilter === 'Instrumental' &&
            !track.trackType.toLowerCase().includes('instrumental')
          ) {
            return false;
          }
          if (
            typeFilter !== 'all' &&
            typeFilter !== 'collaborations' &&
            typeFilter !== 'Instrumental'
          ) {
            const releaseMatch = release.releaseType === typeFilter;
            const trackMatch = track.trackType.toLowerCase().includes(typeFilter.toLowerCase());
            if (!releaseMatch && !trackMatch) return false;
          }
          if (!q) return true;
          return (
            track.title.toLowerCase().includes(q) ||
            (track.album || '').toLowerCase().includes(q) ||
            (track.features || '').toLowerCase().includes(q) ||
            (track.description || '').toLowerCase().includes(q) ||
            release.title.toLowerCase().includes(q)
          );
        });

        const releaseMatchesWithoutTracks =
          relTracks.length === 0 &&
          (yearFilter === 'all' || relYear === yearFilter) &&
          (typeFilter === 'all' || release.releaseType === typeFilter) &&
          (!q ||
            release.title.toLowerCase().includes(q) ||
            (release.description || '').toLowerCase().includes(q));

        if (matchingTracks.length === 0 && !releaseMatchesWithoutTracks) {
          return null;
        }
        return { release, tracks: matchingTracks };
      })
      .filter((x): x is { release: MusicRelease; tracks: MusicTrack[] } => x !== null);
  }, [releases, tracksByRelease, yearFilter, typeFilter, searchQuery]);

  const groupedByYear = useMemo(() => {
    const groups = new Map<string, Array<{ release: MusicRelease; tracks: MusicTrack[] }>>();
    filteredData.forEach((entry) => {
      const yearKey = entry.release.yearLabel || String(entry.release.year);
      const list = groups.get(yearKey) || [];
      list.push(entry);
      groups.set(yearKey, list);
    });
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === 'Various') return 1;
      if (b === 'Various') return -1;
      return Number(b) - Number(a);
    });
  }, [filteredData]);

  const totalMatchingTracks = useMemo(
    () => filteredData.reduce((sum, item) => sum + item.tracks.length, 0),
    [filteredData]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 || yearFilter !== 'all' || typeFilter !== 'all';

  const toggleRelease = (id: string) => {
    setExpandedReleases((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleFilterChange = (next: MusicFilterType) => {
    setTypeFilter(next);
    if (next === 'all') {
      searchParams.delete('filter');
    } else {
      searchParams.set('filter', next);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setYearFilter('all');
    handleFilterChange('all');
  };

  return (
    <div
      className="pt-16 sm:pt-18"
      style={{ '--music-year-sticky-top': `${stickyTopPx}px` } as React.CSSProperties}
    >
      {/* Atmospheric Music Archive Header */}
      <PageHeroHeader
        title="MFM Guitar Choir"
        accentTitle="Music Archive"
        backgroundImage="/images/gtch-vocal-acoustic.webp"
        backgroundAlt="MFM Guitar Choir vocalists and acoustic guitarists ministering in worship"
        imagePosition="object-center lg:object-[72%_25%]"
        compact
        rightSlot={
          <div className="flex flex-wrap lg:justify-end gap-x-5 gap-y-2.5 text-xs font-medium">
            <a
              href={OFFICIAL_LINKS.spotify}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#E879F9] transition-colors"
            >
              <SocialBrandIcon platform="Spotify" className="w-4 h-4 shrink-0" />
              <span>Spotify</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <a
              href={OFFICIAL_LINKS.appleMusic}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#E879F9] transition-colors"
            >
              <SocialBrandIcon platform="Apple Music" className="w-4 h-4 shrink-0" />
              <span>Apple Music</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <a
              href={OFFICIAL_LINKS.audiomack}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#E879F9] transition-colors"
            >
              <SocialBrandIcon platform="Audiomack" className="w-4 h-4 shrink-0" />
              <span>Audiomack</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <a
              href={OFFICIAL_LINKS.soundcloud}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#E879F9] transition-colors"
            >
              <SocialBrandIcon platform="SoundCloud" className="w-4 h-4 shrink-0" />
              <span>SoundCloud</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <a
              href={OFFICIAL_LINKS.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-[#E879F9] transition-colors"
            >
              <SocialBrandIcon platform="YouTube" className="w-4 h-4 shrink-0" />
              <span>YouTube</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        }
      />

      {/* Compact Single-Line Discovery Toolbar */}
      <section
        ref={toolbarRef}
        aria-label="Filter music archive"
        className="sticky top-16 sm:top-18 z-30 bg-[#F8FAFC]/95 backdrop-blur-md border-b border-[#0A1628]/10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5 md:gap-3">
            {/* Search Field */}
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search music..."
                aria-label="Search music archive"
                className="w-full h-10 pl-10 pr-8 bg-white border border-[#0A1628]/15 text-sm text-[#0A1628] placeholder:text-slate-400 focus:border-[#D946EF] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0A1628] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Compact Dropdowns + Result Count */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
              {/* Year Dropdown */}
              <div className="relative flex-1 sm:flex-initial">
                <Calendar className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="Filter by year"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="w-full sm:w-auto h-10 pl-8 pr-8 bg-white border border-[#0A1628]/15 text-xs sm:text-sm font-medium text-[#0A1628] focus:border-[#D946EF] focus:outline-none appearance-none cursor-pointer transition-colors"
                >
                  <option value="all">Year: All</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Year: {yr}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Music Type Dropdown */}
              <div className="relative flex-1 sm:flex-initial">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="Filter by music type"
                  value={typeFilter}
                  onChange={(e) => handleFilterChange(e.target.value as MusicFilterType)}
                  className="w-full sm:w-auto h-10 pl-8 pr-8 bg-white border border-[#0A1628]/15 text-xs sm:text-sm font-medium text-[#0A1628] focus:border-[#D946EF] focus:outline-none appearance-none cursor-pointer transition-colors"
                >
                  {MUSIC_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Reset (only when filtered) */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-10 px-3 text-xs font-semibold text-[#D946EF] hover:text-[#0A1628] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Reset
                </button>
              )}

              {/* Inline Archive Count */}
              <div className="hidden lg:block pl-3 ml-0.5 border-l border-[#0A1628]/12 text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                {filteredData.length} releases · {totalMatchingTracks} tracks
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Chronological Release & Track Ledger */}
      <section className="bg-[#FFFFFF] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:hidden mb-6 text-xs text-slate-500 font-mono-tabular">
            {filteredData.length} releases · {totalMatchingTracks} tracks
          </div>

          {groupedByYear.length === 0 ? (
            <div className="py-18 text-center border border-[#0A1628]/10 bg-[#F8FAFC] px-6">
              <Disc3 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <h2 className="font-display text-xl font-semibold text-[#0A1628]">
                No matching releases
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Try another year, format, or search term.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 px-5 py-2.5 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-16">
              {groupedByYear.map(([yearHeading, items]) => (
                <div
                  key={yearHeading}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
                >
                  {/* Desktop Sticky Year Marker (dynamically offset below nav + toolbar, static on mobile) */}
                  <div className="lg:col-span-2 lg:sticky lg:top-[var(--music-year-sticky-top)] lg:pt-1">
                    <div className="font-mono-tabular text-3xl sm:text-4xl font-semibold text-[#0A1628] leading-none">
                      {yearHeading}
                    </div>
                    <div className="text-xs text-slate-500 mt-2">
                      {items.length} {items.length === 1 ? 'Release' : 'Releases'}
                    </div>
                  </div>

                  {/* Releases Column */}
                  <div className="lg:col-span-10 divide-y divide-[#0A1628]/12 border-t border-[#0A1628]/12">
                    {items.map(({ release, tracks: relTracks }) => {
                      const isExpanded =
                        expandedReleases[release.id] ??
                        (initialReleaseId === release.id ||
                          searchQuery.trim().length > 0 ||
                          relTracks.length <= 4);

                      return (
                        <motion.article
                          id={`release-${release.id}`}
                          key={release.id}
                          initial={{ opacity: 0, y: 8 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{ duration: 0.25 }}
                          className="py-8 first:pt-6 scroll-mt-[var(--music-year-sticky-top)]"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                            {/* Release Artwork */}
                            <div className="md:col-span-3">
                              <div className="aspect-square bg-[#0A1628] overflow-hidden">
                                <SafeImage
                                  src={release.artworkUrl}
                                  alt={`${release.title} cover art`}
                                  className="w-full h-full object-cover"
                                  width={480}
                                />
                              </div>
                            </div>

                            {/* Release Metadata & Actions */}
                            <div className="md:col-span-9 space-y-4">
                              <div className="flex flex-wrap items-start justify-between gap-4">
                                <div>
                                  <div className="text-xs text-slate-500 font-mono-tabular">
                                    {release.releaseType} · {release.yearLabel || release.year} ·{' '}
                                    {relTracks.length}{' '}
                                    {relTracks.length === 1 ? 'Track' : 'Tracks'}
                                  </div>
                                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A1628] mt-1">
                                    {release.title}
                                  </h2>
                                </div>

                                {relTracks.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleRelease(release.id)}
                                    aria-expanded={isExpanded}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0A1628]/15 text-xs font-semibold text-[#0A1628] hover:border-[#D946EF] hover:text-[#D946EF] transition-colors cursor-pointer"
                                  >
                                    <span>{isExpanded ? 'Hide Tracklist' : 'View Tracklist'}</span>
                                    {isExpanded ? (
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>

                              {release.description && (
                                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                                  {release.description}
                                </p>
                              )}

                              {/* Verified Streaming Links */}
                              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold">
                                {release.spotifyUrl && (
                                  <a
                                    href={release.spotifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[#0A1628] hover:text-[#D946EF] transition-colors"
                                  >
                                    <SocialBrandIcon
                                      platform="Spotify"
                                      className="w-4 h-4 shrink-0"
                                    />
                                    <span>Spotify</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {release.appleMusicUrl && (
                                  <a
                                    href={release.appleMusicUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[#0A1628] hover:text-[#D946EF] transition-colors"
                                  >
                                    <SocialBrandIcon
                                      platform="Apple Music"
                                      className="w-4 h-4 shrink-0"
                                    />
                                    <span>Apple Music</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {release.audiomackUrl && (
                                  <a
                                    href={release.audiomackUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[#0A1628] hover:text-[#D946EF] transition-colors"
                                  >
                                    <SocialBrandIcon
                                      platform="Audiomack"
                                      className="w-4 h-4 shrink-0"
                                    />
                                    <span>Audiomack</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {release.soundcloudUrl && (
                                  <a
                                    href={release.soundcloudUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[#0A1628] hover:text-[#D946EF] transition-colors"
                                  >
                                    <SocialBrandIcon
                                      platform="SoundCloud"
                                      className="w-4 h-4 shrink-0"
                                    />
                                    <span>SoundCloud</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                {release.youtubeUrl && (
                                  <a
                                    href={release.youtubeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-[#0A1628] hover:text-[#D946EF] transition-colors"
                                  >
                                    <SocialBrandIcon
                                      platform="YouTube"
                                      className="w-4 h-4 shrink-0"
                                    />
                                    <span>YouTube</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  </a>
                                )}
                              </div>

                              {/* Clean Typographic Tracklist Table */}
                              {isExpanded && relTracks.length > 0 && (
                                <div className="pt-4 overflow-x-auto">
                                  <table className="w-full text-left border-collapse">
                                    <thead>
                                      <tr className="border-b border-[#0A1628]/12 text-[11px] uppercase tracking-wider text-slate-500">
                                        <th className="py-2 pr-3 font-medium w-10">#</th>
                                        <th className="py-2 pr-4 font-medium">Track &amp; Notes</th>
                                        <th className="py-2 pr-4 font-medium hidden sm:table-cell">
                                          Format
                                        </th>
                                        <th className="py-2 text-right font-medium">Platforms</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#0A1628]/8 text-sm">
                                      {relTracks.map((track, idx) => (
                                        <tr
                                          key={track.id}
                                          className="hover:bg-[#F8FAFC] transition-colors"
                                        >
                                          <td className="py-3 pr-3 font-mono-tabular text-xs text-slate-400 align-top">
                                            {String(track.trackNumber ?? idx + 1).padStart(2, '0')}
                                          </td>
                                          <td className="py-3 pr-4 align-top">
                                            <div className="flex items-start gap-3">
                                              <div className="w-10 h-10 bg-[#0A1628] shrink-0 overflow-hidden mt-0.5">
                                                <SafeImage
                                                  src={track.artworkUrl || release.artworkUrl}
                                                  alt={`${track.title} cover artwork`}
                                                  className="w-full h-full object-cover"
                                                  width={120}
                                                />
                                              </div>
                                              <div className="min-w-0">
                                                <div className="font-semibold text-[#0A1628]">
                                                  {track.title}
                                                </div>
                                                {track.features && (
                                                  <div className="text-xs text-[#D946EF] mt-0.5">
                                                    Featuring {track.features}
                                                  </div>
                                                )}
                                                {track.description && (
                                                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                                    {track.description}
                                                  </p>
                                                )}
                                              </div>
                                            </div>
                                          </td>
                                          <td className="py-3 pr-4 text-xs text-slate-500 align-top hidden sm:table-cell whitespace-nowrap">
                                            {track.trackType}
                                          </td>
                                          <td className="py-3 text-right text-xs text-slate-600 align-top">
                                            <div className="flex flex-col items-end gap-1">
                                              <span>
                                                {(track.platforms || ['Streaming']).join(' · ')}
                                              </span>
                                              <div className="flex items-center gap-2 text-[11px] font-medium">
                                                {track.spotifyUrl && (
                                                  <a
                                                    href={track.spotifyUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-[#D946EF] hover:underline"
                                                  >
                                                    Spotify
                                                  </a>
                                                )}
                                                {track.appleMusicUrl && (
                                                  <a
                                                    href={track.appleMusicUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-[#D946EF] hover:underline"
                                                  >
                                                    Apple Music
                                                  </a>
                                                )}
                                                {track.youtubeUrl && (
                                                  <a
                                                    href={track.youtubeUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-[#D946EF] hover:underline"
                                                  >
                                                    Video
                                                  </a>
                                                )}
                                              </div>
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
