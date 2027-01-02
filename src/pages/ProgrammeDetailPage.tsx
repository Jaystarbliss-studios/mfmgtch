import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Play } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { extractYouTubeVideoId, resolveEventState } from '../lib/contentService';
import { SafeImage } from '../components/SafeImage';
import { usePageMeta } from '../hooks/usePageMeta';

export const ProgrammeDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { programmes, events, videos } = usePlatform();

  const programme = programmes.find((p) => p.slug === slug);
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [playingId, setPlayingId] = useState<string | null>(null);

  usePageMeta({
    title: programme
      ? `${programme.title} | MFM Guitar Choir`
      : 'Programme Details | MFM Guitar Choir',
    description:
      programme?.overview || 'MFM Guitar Choir ministry programme overview and historical archive.',
  });

  const isNewSongChallenge = slug === 'new-song-challenge';
  const isRetreats = slug === 'retreats';

  const relatedVideos = useMemo(() => {
    if (!programme) return [];
    const titleLower = programme.title.toLowerCase();
    return videos.filter(
      (v) =>
        (v.programme || '').toLowerCase().includes(titleLower) ||
        v.category.toLowerCase().includes(titleLower) ||
        (isNewSongChallenge && v.category === 'New Song Challenge') ||
        (isRetreats && v.category === 'Retreats & Prayer Sessions')
    );
  }, [videos, programme, isNewSongChallenge, isRetreats]);

  const videoYears = useMemo(() => {
    const years = Array.from(new Set(relatedVideos.map((v) => String(v.year)))).sort(
      (a, b) => Number(b) - Number(a)
    );
    return ['All', ...years];
  }, [relatedVideos]);

  const filteredVideos = useMemo(() => {
    if (selectedYear === 'All') return relatedVideos;
    return relatedVideos.filter((v) => String(v.year) === selectedYear);
  }, [relatedVideos, selectedYear]);

  const relatedEvents = useMemo(
    () => events.filter((e) => e.programmeSlug === slug),
    [events, slug]
  );

  if (!programme) {
    return (
      <div className="pt-28 pb-20 max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0A1628]">Programme not found</h1>
        <p className="text-sm text-slate-600 mt-3">
          This programme page may have been archived or moved.
        </p>
        <Link
          to="/programmes"
          className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 bg-[#0A1628] text-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Programmes
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-16 sm:pt-18">
      {/* Hero Banner */}
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Link
            to="/programmes"
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#E879F9] mb-6"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Programmes
          </Link>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              {programme.cadence && (
                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9]">
                  {programme.cadence}
                </p>
              )}
              <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white leading-tight">
                {programme.title}
              </h1>
              {programme.subtitle && (
                <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                  {programme.subtitle}
                </p>
              )}
            </div>
            {programme.imageUrl && (
              <div className="lg:col-span-5">
                <SafeImage
                  src={programme.imageUrl}
                  alt={programme.title}
                  className="w-full aspect-[16/10] object-cover border border-white/15"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Programme Overview & Highlights */}
      <section className="bg-[#FFFFFF] py-16 lg:py-20 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A1628]">
              Purpose &amp; Structure
            </h2>
            <p className="text-base text-slate-700 leading-relaxed editorial-prose">
              {programme.overview}
            </p>
          </div>
          {programme.highlights && programme.highlights.length > 0 && (
            <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#0A1628]/10 p-6 sm:p-8 space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#0A1628]">
                Key Pillars
              </h3>
              <ul className="space-y-3">
                {programme.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-slate-700">
                    <Check className="w-4 h-4 text-[#D946EF] mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Dedicated New Song Challenge / Programme Video Archive */}
      <section className="bg-[#0A1628] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E879F9] mb-2">
                {isNewSongChallenge ? 'Yearly Edition & Round Archive' : 'Programme Video Archive'}
              </p>
              <h2 className="font-display text-3xl font-semibold text-white">
                {isNewSongChallenge
                  ? 'New Song Challenge Performances'
                  : `${programme.title} Highlights`}
              </h2>
            </div>

            {videoYears.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {videoYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={`px-3 py-1.5 text-xs font-mono-tabular cursor-pointer ${
                      selectedYear === yr
                        ? 'bg-[#D946EF] text-white font-semibold'
                        : 'bg-[#1a2847] text-slate-300 hover:text-white'
                    }`}
                  >
                    {yr === 'All' ? 'All Editions' : `${yr}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredVideos.length === 0 ? (
            <div className="bg-[#1a2847] border border-white/10 p-8 text-center">
              <p className="font-display text-xl text-white">
                No verified videos archived for {programme.title} yet
              </p>
              <p className="text-sm text-slate-300 mt-2 max-w-xl mx-auto">
                Administrators can add verified YouTube performance URLs tagged with year and round
                in the Admin CMS, and they will appear here automatically.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link
                  to="/watch"
                  className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold"
                >
                  Browse Watch GTCH
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVideos.map((vid) => {
                const ytId = vid.youtubeId || (vid.youtubeUrl ? extractYouTubeVideoId(vid.youtubeUrl) : null);
                const isPlaying = playingId === vid.id && ytId;
                return (
                  <article key={vid.id} className="bg-[#1a2847] border border-white/10">
                    <div className="aspect-video bg-[#0A1628] relative overflow-hidden">
                      {isPlaying ? (
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`}
                          title={vid.title}
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => ytId && setPlayingId(vid.id)}
                          className="w-full h-full relative group cursor-pointer"
                        >
                          <SafeImage
                            src={
                              vid.thumbnailUrl ||
                              (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : programme.imageUrl)
                            }
                            alt={vid.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-[#0A1628]/35 flex items-center justify-center">
                            <span className="w-12 h-12 rounded-full bg-[#D946EF] text-white flex items-center justify-center">
                              <Play className="w-5 h-5 ml-0.5 fill-current" />
                            </span>
                          </div>
                        </button>
                      )}
                    </div>
                    <div className="p-4 space-y-1">
                      <div className="text-xs font-mono-tabular text-[#E879F9]">
                        {vid.year}
                        {vid.round ? ` · ${vid.round}` : ''}
                      </div>
                      <h3 className="font-semibold text-sm text-white">{vid.title}</h3>
                      <div className="text-xs text-slate-400">{vid.originChannel}</div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Related Scheduled / Archived Occurrences */}
      {relatedEvents.length > 0 && (
        <section className="bg-[#F8FAFC] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-semibold text-[#0A1628] mb-6">
              Recorded Editions &amp; Dates
            </h2>
            <div className="divide-y divide-[#0A1628]/10 bg-white border border-[#0A1628]/10 px-6">
              {relatedEvents.map((evt) => (
                <div key={evt.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#0A1628]">{evt.title}</div>
                    <div className="text-xs text-slate-500">{evt.venue}</div>
                  </div>
                  <div className="font-mono-tabular text-xs text-slate-600 capitalize">
                    {evt.startDate} · {resolveEventState(evt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
