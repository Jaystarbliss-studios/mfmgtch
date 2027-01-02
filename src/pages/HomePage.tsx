import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Calendar, MapPin, Play, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { OFFICIAL_LINKS, VERIFIED_HERO_SLIDES } from '../data/verifiedSeed';
import { extractYouTubeVideoId, resolveEventState, sanitizeSafeUrl } from '../lib/contentService';
import { SafeImage } from '../components/SafeImage';
import { SocialBrandIcon } from '../components/SocialBrandIcon';
import { usePageMeta } from '../hooks/usePageMeta';

export const HomePage: React.FC = () => {
  const {
    settings,
    releases,
    tracks,
    videos,
    milestones,
    events,
    programmes,
    galleryItems,
    socialLinks,
  } = usePlatform();

  usePageMeta({
    title: 'MFM Guitar Choir | Official Worship Ministry & Music Archive',
    description:
      'Official website of the MFM Guitar Choir under Mountain of Fire and Miracles Ministries. Explore our history since 2006, 88+ official songs, live worship videos, programmes, and gallery.',
  });

  const [activeSlide, setActiveSlide] = useState(0);
  const [playingFeaturedVideo, setPlayingFeaturedVideo] = useState(false);
  const [dismissedNotice, setDismissedNotice] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % VERIFIED_HERO_SLIDES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  const featuredReleases = useMemo(() => {
    const flagged = releases.filter((r) => r.featured);
    return (flagged.length > 0 ? flagged : releases).slice(0, 4);
  }, [releases]);

  const featuredVideo = useMemo(() => {
    const valid = videos.filter((v) => v.youtubeId || (v.youtubeUrl && extractYouTubeVideoId(v.youtubeUrl)));
    return valid.find((v) => v.featured) || valid[0] || null;
  }, [videos]);

  const featuredVideoId = featuredVideo
    ? featuredVideo.youtubeId || (featuredVideo.youtubeUrl ? extractYouTubeVideoId(featuredVideo.youtubeUrl) : null)
    : null;

  const activeEvents = useMemo(() => {
    return events.filter((evt) => {
      const state = resolveEventState(evt);
      return state === 'upcoming' || state === 'ongoing';
    });
  }, [events]);

  const keyMilestones = useMemo(() => {
    return milestones.slice(0, 5);
  }, [milestones]);

  const galleryPreview = useMemo(() => {
    return galleryItems.slice(0, 4);
  }, [galleryItems]);

  const currentSlide = VERIFIED_HERO_SLIDES[activeSlide];

  return (
    <div>
      {/* 1. Full-Width Photographic Hero */}
      <section className="relative min-h-[88vh] lg:min-h-[92vh] bg-[#0A1628] overflow-hidden flex items-end">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            <img
              src={currentSlide.imageUrl}
              alt={currentSlide.caption}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628] via-[#0A1628]/65 to-[#0A1628]/35" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0A1628]/90 via-[#0A1628]/45 to-transparent" />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-14 lg:pb-20">
          <div className="max-w-2xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={`copy-${activeSlide}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45 }}
              >
                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-white leading-[1.08] tracking-tight mb-8">
                  {activeSlide === 0 && settings.heroHeadline
                    ? settings.heroHeadline
                    : currentSlide.headline}
                </h1>
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/music"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors"
              >
                <span>Explore Our Music</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/watch"
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-white/30 bg-[#0A1628]/50 backdrop-blur-sm text-white text-sm font-semibold hover:border-white hover:bg-white/10 transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Watch Performances</span>
              </Link>
            </div>
          </div>

          {/* Minimalist Editorial Slide Controls */}
          <div className="mt-12 pt-6 border-t border-white/15 flex items-center justify-end">
            <div className="flex items-center gap-2" role="tablist" aria-label="Hero slides">
              {VERIFIED_HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.imageUrl}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeSlide}
                  aria-label={`View slide ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className={`h-1.5 transition-all cursor-pointer ${
                    idx === activeSlide
                      ? 'w-10 bg-[#D946EF]'
                      : 'w-5 bg-white/30 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Optional CMS Announcement Banner (Non-Intrusive Inline Strip, No Arrival Popup) */}
      {settings.announcementActive && settings.announcementTitle && !dismissedNotice && (
        <section className="bg-[#1a2847] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
            <div className="text-sm leading-relaxed">
              <span className="font-semibold text-[#E879F9] mr-2">Announcement:</span>
              <span className="font-medium text-white">{settings.announcementTitle}</span>
              {settings.announcementBody && (
                <span className="text-slate-300 ml-2">— {settings.announcementBody}</span>
              )}
              {sanitizeSafeUrl(settings.announcementUrl) && (
                <a
                  href={sanitizeSafeUrl(settings.announcementUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 ml-3 text-[#E879F9] underline underline-offset-4 hover:text-white"
                >
                  Details <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDismissedNotice(true)}
              aria-label="Dismiss announcement"
              className="p-1.5 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 2. About Preview — Editorial Asymmetric Split */}
      <section className="bg-[#FFFFFF] py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF]">
                Our Identity
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628] leading-tight">
                A dedicated guitar-led choral ministry serving MFM since 2006
              </h2>
              <p className="text-base text-slate-600 leading-relaxed editorial-prose">
                Operating under the Mountain of Fire and Miracles Ministries Music Ministry
                Department at International Headquarters in Lagos, the MFM Guitar Choir unites
                acoustic and electric guitars, string instruments, and choral voices to minister
                deliverance, revival, and spiritual upliftment.
              </p>
              <p className="text-base text-slate-600 leading-relaxed editorial-prose">
                Guided by Lead Coordinator and Conductor Dr. Joseph Olubukola, the ministry trains
                youth and adult instrumentalists across generations while representing MFM on church,
                national, and digital worship platforms.
              </p>

              {/* Quiet typographic figures — no pill boxes */}
              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[#0A1628]/10">
                <div>
                  <div className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                    2006
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Established Sept 3</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                    {tracks.length}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Archived Songs</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                    2020
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Lagos Choir Awards</div>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors"
                >
                  <span>Read our full story &amp; history</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure>
                <div className="overflow-hidden bg-[#0A1628]">
                  <SafeImage
                    src="/images/MFM%20GTCH%20CHOIR%201.jpg"
                    alt="MFM Guitar Choir ensemble ministering during the 70 Days Prayer and Fasting Thanksgiving Service"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
                <figcaption className="mt-3 text-xs text-slate-500 flex items-center justify-between gap-4">
                  <span>MFM Guitar Choir &amp; youth ensemble ministering at International Headquarters.</span>
                  <span className="font-mono-tabular shrink-0">Lagos, NG</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Music — Discography Showcase */}
      <section className="bg-[#F8FAFC] py-20 lg:py-24 border-y border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-[#0A1628]/10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Discography
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
                Selected Worship Releases
              </h2>
            </div>
            <Link
              to="/music"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors shrink-0"
            >
              <span>Browse full music archive ({tracks.length} tracks)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mt-10">
            {featuredReleases.map((release) => (
              <article key={release.id} className="group flex flex-col">
                <Link
                  to={`/music?release=${encodeURIComponent(release.id)}`}
                  className="block overflow-hidden bg-[#0A1628] aspect-square mb-4"
                >
                  <SafeImage
                    src={release.artworkUrl}
                    alt={`${release.title} release artwork`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    width={600}
                  />
                </Link>
                <div className="text-xs text-slate-500 font-mono-tabular mb-1">
                  {release.yearLabel || release.year} · {release.releaseType}
                </div>
                <h3 className="font-display text-xl font-semibold text-[#0A1628] group-hover:text-[#D946EF] transition-colors">
                  <Link to={`/music?release=${encodeURIComponent(release.id)}`}>
                    {release.title}
                  </Link>
                </h3>
                {release.description && (
                  <p className="text-sm text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                    {release.description}
                  </p>
                )}
                <div className="mt-4 pt-3 border-t border-[#0A1628]/8 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-600">
                  {release.spotifyUrl && (
                    <a
                      href={release.spotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#D946EF] transition-colors"
                    >
                      <SocialBrandIcon platform="Spotify" className="w-3.5 h-3.5 shrink-0" />
                      <span>Spotify</span>
                    </a>
                  )}
                  {release.appleMusicUrl && (
                    <a
                      href={release.appleMusicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#D946EF] transition-colors"
                    >
                      <SocialBrandIcon platform="Apple Music" className="w-3.5 h-3.5 shrink-0" />
                      <span>Apple Music</span>
                    </a>
                  )}
                  {release.youtubeUrl && (
                    <a
                      href={release.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-[#D946EF] transition-colors"
                    >
                      <SocialBrandIcon platform="YouTube" className="w-3.5 h-3.5 shrink-0" />
                      <span>YouTube</span>
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Featured Video — Dark Cinema Band */}
      <section className="bg-[#0A1628] text-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9]">
                Watch GTCH
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white leading-tight">
                {featuredVideo ? featuredVideo.title : 'Live Ministrations & Worship Performances'}
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {featuredVideo?.description ||
                  'Experience live worship ministrations, concerts, New Song Challenge entries, and training highlights from the official MFM Guitar Choir YouTube channel.'}
              </p>
              <div className="text-xs text-slate-400">
                Origin Channel: {featuredVideo?.originChannel || 'MFM Guitar Choir Official YouTube'}
              </div>
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <Link
                  to="/watch"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors"
                >
                  <span>Open Video Library</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={OFFICIAL_LINKS.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-200 hover:text-[#E879F9] transition-colors"
                >
                  <span>Official YouTube Channel</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative aspect-video bg-[#1a2847] overflow-hidden border border-white/10">
                {playingFeaturedVideo && featuredVideoId ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${featuredVideoId}?autoplay=1&rel=0`}
                    title={featuredVideo?.title || 'MFM Guitar Choir Video'}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div className="relative w-full h-full group">
                    <SafeImage
                      src={
                        featuredVideo?.thumbnailUrl ||
                        (featuredVideoId
                          ? `https://i.ytimg.com/vi/${featuredVideoId}/hqdefault.jpg`
                          : '/images/MFM%20GTCH%201111.jpg')
                      }
                      alt={featuredVideo?.title || 'MFM Guitar Choir Live Ministration'}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-103"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/85 via-[#0A1628]/30 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      {featuredVideoId ? (
                        <button
                          type="button"
                          onClick={() => setPlayingFeaturedVideo(true)}
                          aria-label={`Play ${featuredVideo?.title}`}
                          className="w-18 h-18 rounded-full bg-[#D946EF] text-white flex items-center justify-center shadow-2xl hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors cursor-pointer"
                        >
                          <Play className="w-7 h-7 ml-0.5 fill-current" />
                        </button>
                      ) : (
                        <Link
                          to="/watch"
                          className="inline-flex items-center gap-3 px-6 py-3.5 bg-[#0A1628]/85 border border-white/25 text-white text-sm font-semibold hover:bg-[#D946EF] hover:border-[#D946EF] transition-colors"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Explore Watch GTCH Library</span>
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Milestone Preview — Continuous Editorial Timeline Rail */}
      <section className="bg-[#FFFFFF] py-20 lg:py-24 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-14">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Chronology
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
                Key Historical Milestones
              </h2>
            </div>
            <Link
              to="/about#milestones"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors shrink-0"
            >
              <span>Explore full timeline</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="relative">
            <div className="hidden lg:block absolute top-3 left-0 right-0 h-px bg-[#0A1628]/15" />
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              {keyMilestones.map((item) => (
                <div key={item.id} className="relative pt-0 lg:pt-8 border-l lg:border-l-0 border-[#0A1628]/15 pl-6 lg:pl-0">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[5px] top-1.5 lg:left-0 lg:top-[7px] w-2.5 h-2.5 rounded-full bg-[#D946EF]"
                  />
                  <div className="font-mono-tabular text-xl font-semibold text-[#0A1628] mb-2">
                    {item.year}
                  </div>
                  <h3 className="font-sans text-sm font-semibold text-[#0A1628] mb-1.5 leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Programmes & Active Events (Populated Centrally — No Expired Upcoming Events) */}
      <section className="bg-[#F8FAFC] py-20 lg:py-24 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-[#0A1628]/10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Ministry Activities
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
                {activeEvents.length > 0 ? 'Upcoming & Ongoing Programmes' : 'Flagship GTCH Programmes'}
              </h2>
            </div>
            <Link
              to="/programmes"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors shrink-0"
            >
              <span>View all programmes &amp; archive</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {activeEvents.length > 0 ? (
            <div className="divide-y divide-[#0A1628]/10">
              {activeEvents.slice(0, 4).map((evt) => (
                <div
                  key={evt.id}
                  className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                >
                  <div className="md:col-span-3 font-mono-tabular text-sm text-[#0A1628]">
                    <div className="flex items-center gap-2 font-semibold">
                      <Calendar className="w-4 h-4 text-[#D946EF]" />
                      <span>{evt.startDate}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 capitalize">
                      {resolveEventState(evt)}
                    </div>
                  </div>
                  <div className="md:col-span-6">
                    <h3 className="font-display text-xl font-semibold text-[#0A1628]">
                      {evt.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1 line-clamp-2">{evt.description}</p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{evt.venue}</span>
                    </div>
                  </div>
                  <div className="md:col-span-3 md:text-right">
                    <Link
                      to="/programmes"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF]"
                    >
                      <span>Programme Details</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[#0A1628]/10">
              {programmes.slice(0, 4).map((prog, index) => (
                <div
                  key={prog.id}
                  className="py-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                >
                  <div className="md:col-span-1 font-mono-tabular text-sm text-slate-400">
                    0{index + 1}
                  </div>
                  <div className="md:col-span-4">
                    <h3 className="font-display text-xl font-semibold text-[#0A1628]">
                      <Link
                        to={`/programmes/${prog.slug}`}
                        className="hover:text-[#D946EF] transition-colors"
                      >
                        {prog.title}
                      </Link>
                    </h3>
                    {prog.cadence && (
                      <div className="text-xs text-slate-500 mt-1">{prog.cadence}</div>
                    )}
                  </div>
                  <div className="md:col-span-5 text-sm text-slate-600 leading-relaxed">
                    {prog.subtitle || prog.overview}
                  </div>
                  <div className="md:col-span-2 md:text-right">
                    <Link
                      to={`/programmes/${prog.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors"
                    >
                      <span>Explore</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Gallery Preview — Mixed Editorial Photographic Layout */}
      <section className="bg-[#FFFFFF] py-20 lg:py-24 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Photographic Archive
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
                Moments From Ministration
              </h2>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors shrink-0"
            >
              <span>Open full gallery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {galleryPreview[0] && (
              <Link
                to="/gallery"
                className="md:col-span-7 group relative overflow-hidden bg-[#0A1628] aspect-[16/10] md:aspect-auto md:min-h-[420px]"
              >
                <SafeImage
                  src={galleryPreview[0].imageUrl}
                  alt={galleryPreview[0].title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-103"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/85 via-transparent to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6 text-white">
                  <div className="text-xs text-slate-300 font-mono-tabular mb-1">
                    {galleryPreview[0].year} · {galleryPreview[0].category}
                  </div>
                  <div className="font-display text-xl font-medium">{galleryPreview[0].title}</div>
                </div>
              </Link>
            )}
            <div className="md:col-span-5 grid grid-cols-1 gap-5">
              {galleryPreview.slice(1, 3).map((photo) => (
                <Link
                  key={photo.id}
                  to="/gallery"
                  className="group relative overflow-hidden bg-[#0A1628] aspect-[16/9]"
                >
                  <SafeImage
                    src={photo.imageUrl}
                    alt={photo.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-103"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-4 text-white">
                    <div className="text-xs text-slate-300 font-mono-tabular">
                      {photo.year} · {photo.category}
                    </div>
                    <div className="font-display text-base font-medium mt-0.5">{photo.title}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Social Media & Official Platforms Strip */}
      <section className="bg-[#F8FAFC] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Stay Connected
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                Official Streaming &amp; Social Channels
              </h2>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                Follow live worship ministrations, stream albums, and connect with verified MFM
                Guitar Choir channels.
              </p>
            </div>
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-6 gap-y-5">
              {socialLinks.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group py-3 border-b border-[#0A1628]/12 hover:border-[#D946EF] transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <SocialBrandIcon platform={item.platform} className="w-5 h-5 shrink-0" />
                      <span className="font-semibold text-sm text-[#0A1628] group-hover:text-[#D946EF] transition-colors truncate">
                        {item.platform}
                      </span>
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#D946EF] transition-colors shrink-0" />
                  </div>
                  <span className="text-xs text-slate-500 mt-1.5 pl-7.5 truncate">
                    {item.handle || item.category}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
