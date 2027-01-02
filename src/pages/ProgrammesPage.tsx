import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Calendar, Check, MapPin, MinusCircle } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { resolveEventState, sanitizeSafeUrl } from '../lib/contentService';
import { SafeImage } from '../components/SafeImage';
import { usePageMeta } from '../hooks/usePageMeta';
import type { EventState } from '../types/platform';

export const ProgrammesPage: React.FC = () => {
  const { programmes, events, guidelines } = usePlatform();
  const location = useLocation();

  usePageMeta({
    title: 'Programmes, Events & Guidelines | MFM Guitar Choir',
    description:
      'Explore MFM Guitar Choir programmes including National Guitar Training, New Song Challenge, Retreats, Sports Evangelism, event calendar, and ministry guidelines.',
  });

  const [eventTab, setEventTab] = useState<'active' | 'completed' | 'archived'>('active');

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.replace('#', ''));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const classifiedEvents = useMemo(() => {
    const groups: Record<EventState, typeof events> = {
      upcoming: [],
      ongoing: [],
      completed: [],
      archived: [],
    };
    events.forEach((evt) => {
      const state = resolveEventState(evt);
      groups[state].push(evt);
    });
    return groups;
  }, [events]);

  const displayedEvents = useMemo(() => {
    if (eventTab === 'active') {
      return [...classifiedEvents.ongoing, ...classifiedEvents.upcoming];
    }
    if (eventTab === 'completed') return classifiedEvents.completed;
    return [...classifiedEvents.archived, ...classifiedEvents.completed];
  }, [classifiedEvents, eventTab]);

  const dos = guidelines.filter((g) => g.ruleType === 'do');
  const donts = guidelines.filter((g) => g.ruleType === 'dont');

  return (
    <div className="pt-16 sm:pt-18">
      {/* Header */}
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-3">
            Ministry Calendar &amp; Recurring Initiatives
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white max-w-3xl leading-tight">
            Programmes, Events &amp; Ministry Guidelines
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-2xl leading-relaxed">
            Training initiatives, annual retreats, creative worship challenges, and archived
            milestones managed from the central MFM Guitar Choir platform.
          </p>
          <div className="mt-6">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors"
            >
              <span>Programme &amp; Retreat Registration</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Recurring Programmes Directory */}
      <section className="bg-[#FFFFFF] py-16 lg:py-22 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
              Recurring Initiatives
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
              Core GTCH Programmes
            </h2>
          </div>

          <div className="divide-y divide-[#0A1628]/12 border-t border-[#0A1628]/12">
            {programmes.map((prog) => (
              <article
                key={prog.id}
                className="py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <div className="lg:col-span-4">
                  <Link to={`/programmes/${prog.slug}`} className="block overflow-hidden bg-[#0A1628]">
                    <SafeImage
                      src={prog.imageUrl}
                      alt={prog.title}
                      className="w-full aspect-[16/10] object-cover hover:scale-103 transition-transform duration-500"
                      width={640}
                    />
                  </Link>
                </div>
                <div className="lg:col-span-8 space-y-3">
                  {prog.cadence && (
                    <div className="text-xs font-medium text-[#D946EF]">{prog.cadence}</div>
                  )}
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                    <Link
                      to={`/programmes/${prog.slug}`}
                      className="hover:text-[#D946EF] transition-colors"
                    >
                      {prog.title}
                    </Link>
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                    {prog.overview}
                  </p>
                  <div className="pt-2">
                    <Link
                      to={`/programmes/${prog.slug}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors"
                    >
                      <span>View programme page &amp; archive</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Events Calendar & Auto-Archived History */}
      <section className="bg-[#F8FAFC] py-16 lg:py-22 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#0A1628]/10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Event Schedule
              </p>
              <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
                Events &amp; Historical Archive
              </h2>
            </div>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="Filter event status">
              {(
                [
                  {
                    id: 'active',
                    label: `Upcoming & Ongoing (${
                      classifiedEvents.upcoming.length + classifiedEvents.ongoing.length
                    })`,
                  },
                  {
                    id: 'completed',
                    label: `Completed (${classifiedEvents.completed.length})`,
                  },
                  {
                    id: 'archived',
                    label: `Archive (${
                      classifiedEvents.archived.length + classifiedEvents.completed.length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={eventTab === tab.id}
                  onClick={() => setEventTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    eventTab === tab.id
                      ? 'bg-[#0A1628] text-white'
                      : 'bg-white border border-[#0A1628]/12 text-slate-600 hover:text-[#0A1628]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {displayedEvents.length === 0 ? (
            <div className="py-14 text-center bg-white border border-[#0A1628]/10 mt-8 px-6">
              <p className="font-display text-xl font-semibold text-[#0A1628]">
                {eventTab === 'active'
                  ? 'No upcoming events currently published'
                  : 'No events in this section yet'}
              </p>
              <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto">
                Events are managed centrally in Firestore and automatically move out of Upcoming
                once their date passes. Check the Archive tab for past milestones.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#0A1628]/10 mt-4">
              {displayedEvents.map((evt) => {
                const state = resolveEventState(evt);
                const regUrl = sanitizeSafeUrl(evt.registrationUrl);
                const ytUrl = sanitizeSafeUrl(evt.youtubeUrl);
                return (
                  <article
                    key={evt.id}
                    className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start"
                  >
                    <div className="md:col-span-3">
                      {evt.posterUrl && (
                        <SafeImage
                          src={evt.posterUrl}
                          alt={evt.title}
                          className="w-full aspect-[16/10] object-cover bg-[#0A1628] mb-3"
                          width={480}
                        />
                      )}
                      <div className="font-mono-tabular text-xs text-[#0A1628] flex items-center gap-1.5 font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-[#D946EF]" />
                        <span>
                          {evt.startDate}
                          {evt.endDate && evt.endDate !== evt.startDate ? ` — ${evt.endDate}` : ''}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 capitalize">
                        {state} {evt.category ? `· ${evt.category}` : ''}
                      </div>
                    </div>
                    <div className="md:col-span-9 space-y-2.5">
                      <h3 className="font-display text-2xl font-semibold text-[#0A1628]">
                        {evt.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{evt.venue}</span>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                        {evt.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-semibold">
                        {regUrl && (state === 'upcoming' || state === 'ongoing') && (
                          <a
                            href={regUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#D946EF] hover:underline"
                          >
                            Register / Details <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {ytUrl && (
                          <a
                            href={ytUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0A1628] hover:text-[#D946EF]"
                          >
                            Watch Recording <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Approved GTCH Guidelines (Do's & Don'ts) */}
      <section id="guidelines" className="bg-[#FFFFFF] py-16 lg:py-22">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
              Standards of Conduct
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
              MFM Guitar Choir Guidelines (Do&rsquo;s &amp; Don&rsquo;ts)
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">
              Official ministry expectations guiding worship consecration, rehearsal discipline, and
              representation. Editable by authorised administrators in the CMS.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="space-y-5">
              <h3 className="font-display text-xl font-semibold text-[#0A1628] pb-3 border-b border-[#0A1628]/12">
                Approved Practices (Do&rsquo;s)
              </h3>
              <ul className="space-y-5">
                {dos.map((item) => (
                  <li key={item.id} className="flex items-start gap-3.5">
                    <Check className="w-4 h-4 text-[#D946EF] mt-1 shrink-0" />
                    <div>
                      <div className="font-semibold text-sm text-[#0A1628]">{item.title}</div>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-5">
              <h3 className="font-display text-xl font-semibold text-[#0A1628] pb-3 border-b border-[#0A1628]/12">
                Conduct Restrictions (Don&rsquo;ts)
              </h3>
              <ul className="space-y-5">
                {donts.map((item) => (
                  <li key={item.id} className="flex items-start gap-3.5">
                    <MinusCircle className="w-4 h-4 text-[#0A1628] mt-1 shrink-0" />
                    <div>
                      <div className="font-semibold text-sm text-[#0A1628]">{item.title}</div>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
