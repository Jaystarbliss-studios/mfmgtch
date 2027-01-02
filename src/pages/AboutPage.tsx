import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Award, ArrowRight } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { SafeImage } from '../components/SafeImage';
import { GlobalReachMap } from '../components/GlobalReachMap';
import { usePageMeta } from '../hooks/usePageMeta';

const CATEGORY_LABELS: Record<string, string> = {
  founding: 'Founding',
  anniversary: 'Anniversary',
  award: 'Award & Recognition',
  programme: 'Major Programme',
  international: 'International',
  development: 'Ministry Development',
};

export const AboutPage: React.FC = () => {
  const { leadership, milestones, globalReach } = usePlatform();
  const location = useLocation();

  usePageMeta({
    title: 'About & History | MFM Guitar Choir',
    description:
      'Discover the story of MFM Guitar Choir since September 3, 2006, our historical timeline, leadership under Dr. Joseph Olubukola, awards, and global reach.',
  });

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash]);

  const awardMilestones = milestones.filter((m) => m.category === 'award');

  return (
    <div className="pt-16 sm:pt-18">
      {/* Editorial Header */}
      <section className="bg-[#0A1628] text-white py-20 lg:py-24 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-4">
                Institutional Archive · Mountain of Fire and Miracles Ministries
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] text-white">
                Our Story, Heritage &amp; Leadership
              </h1>
            </div>
            <div className="lg:col-span-4 text-sm text-slate-300 leading-relaxed">
              Tracing the spiritual origin, musical discipline, verified milestones, and leadership
              of the MFM Guitar Choir from September 3, 2006 to the present.
            </div>
          </div>
        </div>
      </section>

      {/* 1. Our Story — Long-form Editorial Spread */}
      <section id="story" className="bg-[#FFFFFF] py-20 lg:py-24 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-7 space-y-6 editorial-prose text-base text-slate-700">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF]">
                01 · Our Story
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
                Born in Worship, Built on Discipline
              </h2>

              <p className="first-letter:font-display first-letter:text-5xl first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-[#0A1628]">
                Established at the Mountain of Fire and Miracles Ministries International
                Headquarters in Lagos, Nigeria, the MFM Guitar Choir was founded to glorify God and
                advance the church&rsquo;s vision through disciplined, guitar-led worship that
                ministers deliverance, revival, and spiritual upliftment.
              </p>

              <p>
                Publicly reported ministry accounts trace the choir&rsquo;s beginnings in 2006 to a
                pioneering group of 13 teenagers dedicated to learning the guitar and choral harmony,
                leading to the choir&rsquo;s first official ministration on September 3, 2006. Over
                more than nineteen years, that humble seed has grown into an officially recognised
                music ministry under the MFM Music Ministry Department.
              </p>

              <blockquote className="py-6 my-6 border-y border-[#0A1628]/15 font-display italic text-xl sm:text-2xl text-[#0A1628] leading-snug">
                &ldquo;Using guitars and string instruments alongside choral singing to support
                church services, evangelism, and youth musical training in alignment with MFM
                standards.&rdquo;
              </blockquote>

              <p>
                Beyond regular Sunday services, Power Must Change Hands gatherings, and annual
                retreats, the choir invests deeply in youth development through structured training
                initiatives such as National Guitar Training and creative songwriting endeavours
                such as the New Song Challenge—equipping younger generations with both musical
                proficiency and scriptural character.
              </p>
            </div>

            <aside className="lg:col-span-5 space-y-8">
              <figure>
                <SafeImage
                  src="/images/MFM%20GTCH%20111.jpg"
                  alt="Junior guitarists of MFM Guitar Choir ministering during Thanksgiving Service"
                  className="w-full aspect-[4/3] object-cover bg-[#0A1628]"
                />
                <figcaption className="mt-2.5 text-xs text-slate-500">
                  Fig. 1 — Youth and junior guitarists continuing the founding tradition of raising
                  young worship instrumentalists.
                </figcaption>
              </figure>

              <div className="bg-[#F8FAFC] p-6 border border-[#0A1628]/10 space-y-4">
                <h3 className="font-display text-lg font-semibold text-[#0A1628]">
                  Ministry Mandate
                </h3>
                <dl className="space-y-4 text-sm divide-y divide-[#0A1628]/8">
                  <div className="pt-1">
                    <dt className="font-semibold text-[#0A1628]">Vision</dt>
                    <dd className="text-slate-600 mt-1">
                      To glorify God and advance the vision of MFM through disciplined, guitar-led
                      worship that ministers deliverance, revival, and spiritual upliftment.
                    </dd>
                  </div>
                  <div className="pt-4">
                    <dt className="font-semibold text-[#0A1628]">Mission</dt>
                    <dd className="text-slate-600 mt-1">
                      Supporting church services and MFM programmes through inspired music ministry,
                      evangelism, and training members in line with MFM standards.
                    </dd>
                  </div>
                  <div className="pt-4">
                    <dt className="font-semibold text-[#0A1628]">Affiliation</dt>
                    <dd className="text-slate-600 mt-1">
                      MFM Music Ministry Department · MFM International Headquarters, Lagos, Nigeria.
                    </dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* 2. Continuous Historical Timeline */}
      <section id="milestones" className="bg-[#F8FAFC] py-20 lg:py-24 border-b border-[#0A1628]/8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-14">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
              02 · Chronological Archive
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
              History &amp; Verified Milestones
            </h2>
          </div>

          <div className="relative border-l border-[#0A1628]/20 pl-8 sm:pl-12 space-y-12">
            {milestones.map((m) => (
              <article key={m.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[37px] sm:-left-[53px] top-1.5 w-3 h-3 rounded-full bg-[#D946EF] ring-4 ring-[#F8FAFC]"
                />
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-3">
                    <div className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                      {m.year}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {m.dateLabel || m.year} · {CATEGORY_LABELS[m.category] || m.category}
                    </div>
                  </div>
                  <div className="md:col-span-9 space-y-3">
                    <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#0A1628]">
                      {m.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {m.summary}
                    </p>
                    {m.imageUrl && (
                      <div className="pt-2 max-w-md">
                        <SafeImage
                          src={m.imageUrl}
                          alt={m.title}
                          className="w-full aspect-[16/10] object-cover bg-[#0A1628]"
                          width={700}
                        />
                      </div>
                    )}
                    {m.sourceAttribution && (
                      <p className="text-xs text-slate-500 italic">
                        Source: {m.sourceAttribution}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Achievements & Recognitions */}
      <section className="bg-[#FFFFFF] py-16 lg:py-20 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                03 · Honours
              </p>
              <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
                Verified Awards &amp; Recognition
              </h2>
            </div>
            <div className="lg:col-span-8 divide-y divide-[#0A1628]/10">
              {awardMilestones.map((award) => (
                <div key={award.id} className="py-6 first:pt-0 flex items-start gap-5">
                  <div className="w-10 h-10 bg-[#0A1628] text-[#E879F9] flex items-center justify-center shrink-0 mt-1">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-mono-tabular text-xs text-slate-500">
                      {award.dateLabel || award.year}
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#0A1628] mt-0.5">
                      {award.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{award.summary}</p>
                    {award.sourceAttribution && (
                      <p className="text-xs text-slate-500 mt-2">
                        Attribution: {award.sourceAttribution}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Leadership */}
      <section id="leadership" className="bg-[#F8FAFC] py-20 lg:py-24 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
              04 · Spiritual &amp; Musical Oversight
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628]">
              Leadership
            </h2>
          </div>

          <div className="space-y-12">
            {leadership.map((leader) => (
              <div
                key={leader.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-[#FFFFFF] border border-[#0A1628]/10 p-6 sm:p-10"
              >
                <div className="lg:col-span-4">
                  <SafeImage
                    src={leader.photoUrl}
                    alt={`${leader.name} — ${leader.roleTitle}`}
                    className="w-full aspect-square object-cover bg-[#0A1628]"
                    width={640}
                  />
                </div>
                <div className="lg:col-span-8 space-y-4">
                  {leader.department && (
                    <div className="text-xs font-medium text-slate-500">{leader.department}</div>
                  )}
                  <h3 className="font-display text-3xl font-semibold text-[#0A1628]">
                    {leader.name}
                  </h3>
                  <div className="text-sm font-semibold text-[#D946EF]">{leader.roleTitle}</div>
                  <p className="text-base text-slate-600 leading-relaxed editorial-prose">
                    {leader.bio}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Global Reach */}
      <section id="global-reach" className="bg-[#0A1628] text-white py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-2">
                05 · Global Reach
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white">
                Verified Ministry Footprint
              </h2>
              <p className="text-sm text-slate-300 mt-2 max-w-2xl">
                Separating verified regional branches, international performance destinations, and
                outreach partnerships so every published location reflects confirmed ministry records.
              </p>
            </div>
            <Link
              to="/connect"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#E879F9] hover:text-white transition-colors shrink-0"
            >
              <span>Connect internationally</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <GlobalReachMap entries={globalReach} />
        </div>
      </section>
    </div>
  );
};
