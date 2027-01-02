import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, ChevronUp, Disc3, Search } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OFFICIAL_LINKS } from '../data/verifiedSeed';
import { SafeImage } from '../components/SafeImage';
import { SocialBrandIcon } from '../components/SocialBrandIcon';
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

  useEffect(() => {
    const paramFilter = searchParams.get('filter') as MusicFilterType | null;
    if (paramFilter) setTypeFilter(paramFilter);
    const relParam = searchParams.get('release');
    if (relParam) {
      setExpandedReleases((prev) => ({ ...prev, [relParam]: true }));
      window.setTimeout(() => {
        document.getElementById(`release-${relParam}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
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
          if (typeFilter === 'Instrumental' && !track.trackType.toLowerCase().includes('instrumental')) {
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

  return (
    <div className="pt-16 sm:pt-18">
      {/* Archival Header */}
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-3">
                Official Discography · Chronological Music Archive
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white leading-tight">
                MFM Guitar Choir Music Archive
              </h1>
              <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-2xl leading-relaxed">
                A curated catalogue of albums, EPs, live releases, worship singles, and archival
                feature tracks. Listen through verified official streaming destinations.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-x-5 gap-y-2.5 text-xs font-medium">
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
          </div>
        </div>
      </section>

      {/* Discovery Controls Bar */}
      <section className="sticky top-16 sm:top-18 z-30 bg-[#F8FAFC]/95 backdrop-blur-md border-b border-[#0A1628]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Search input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs, albums, or featured ministers..."
                aria-label="Search music archive"
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#0A1628]/15 text-sm text-[#0A1628] placeholder:text-slate-400 focus:border-[#D946EF] focus:outline-none"
              />
            </div>

            {/* Category filter tabs */}
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter music by format">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'Album', label: 'Albums' },
                  { id: 'EP', label: 'EPs' },
                  { id: 'Single', label: 'Singles' },
                  { id: 'Live Release', label: 'Live' },
                  { id: 'Instrumental', label: 'Instrumentals' },
                  { id: 'collaborations', label: 'Collaborations' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === tab.id}
                  onClick={() => handleFilterChange(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-[#0A1628] text-white'
                      : 'bg-white text-slate-600 border border-[#0A1628]/10 hover:text-[#0A1628]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chronological Year Rail */}
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#0A1628]/6 overflow-x-auto">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 whitespace-nowrap mr-1">Timeline Year:</span>
              <button
                type="button"
                onClick={() => setYearFilter('all')}
                className={`px-2.5 py-1 text-xs font-mono-tabular cursor-pointer whitespace-nowrap transition-colors ${
                  yearFilter === 'all'
                    ? 'text-[#D946EF] font-semibold underline underline-offset-4'
                    : 'text-slate-600 hover:text-[#0A1628]'
                }`}
              >
                All Years
              </button>
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYearFilter(yr)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular cursor-pointer whitespace-nowrap transition-colors ${
                    yearFilter === yr
                      ? 'text-[#D946EF] font-semibold underline underline-offset-4'
                      : 'text-slate-600 hover:text-[#0A1628]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap shrink-0">
              {filteredData.length} releases · {totalMatchingTracks} tracks
            </div>
          </div>
        </div>
      </section>

      {/* Chronological Release & Track Ledger */}
      <section className="bg-[#FFFFFF] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {groupedByYear.length === 0 ? (
            <div className="py-20 text-center border border-[#0A1628]/10 bg-[#F8FAFC] px-6">
              <Disc3 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <h2 className="font-display text-xl font-semibold text-[#0A1628]">
                No matching songs or releases
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Try clearing your search or selecting another release year or format.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setYearFilter('all');
                  handleFilterChange('all');
                }}
                className="mt-5 px-5 py-2.5 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Archive Filters
              </button>
            </div>
          ) : (
            <div className="space-y-16">
              {groupedByYear.map(([yearHeading, items]) => (
                <div key={yearHeading} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Sticky Year Marker */}
                  <div className="lg:col-span-2 lg:sticky lg:top-44">
                    <div className="font-mono-tabular text-3xl sm:text-4xl font-semibold text-[#0A1628]">
                      {yearHeading}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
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
                        <article
                          id={`release-${release.id}`}
                          key={release.id}
                          className="py-8 first:pt-6"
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
                                    <SocialBrandIcon platform="Spotify" className="w-4 h-4 shrink-0" />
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
                                    <SocialBrandIcon platform="Apple Music" className="w-4 h-4 shrink-0" />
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
                                    <SocialBrandIcon platform="Audiomack" className="w-4 h-4 shrink-0" />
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
                                    <SocialBrandIcon platform="SoundCloud" className="w-4 h-4 shrink-0" />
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
                                    <SocialBrandIcon platform="YouTube" className="w-4 h-4 shrink-0" />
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
                        </article>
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
