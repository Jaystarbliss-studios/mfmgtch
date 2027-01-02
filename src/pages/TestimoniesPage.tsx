import React from 'react';
import { Link } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { usePageMeta } from '../hooks/usePageMeta';

export const TestimoniesPage: React.FC = () => {
  const { testimonies } = usePlatform();
  const approved = testimonies.filter((t) => t.consentConfirmed);

  usePageMeta({
    title: 'Testimonies | MFM Guitar Choir',
    description:
      'Approved testimonies of God’s faithfulness, deliverance, and spiritual growth shared with consent through the MFM Guitar Choir ministry.',
  });

  return (
    <div className="pt-16 sm:pt-18">
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-3">
            Verified Ministry Accounts
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white">
            Testimonies
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-2xl">
            Every testimony published here has been reviewed and approved by ministry leadership with
            recorded contributor consent.
          </p>
        </div>
      </section>

      <section className="bg-[#FFFFFF] py-16 lg:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {approved.length === 0 ? (
            <div className="py-16 px-8 bg-[#F8FAFC] border border-[#0A1628]/10 text-center space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                Approved Testimonies Archive
              </h2>
              <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                To maintain authenticity and participant consent, testimonies are never fabricated.
                Approved testimonies submitted with documented consent will appear here once
                published through the Admin CMS.
              </p>
              <div className="pt-3">
                <Link
                  to="/connect"
                  className="inline-flex items-center px-5 py-2.5 bg-[#0A1628] text-white text-sm font-medium hover:bg-[#1a2847]"
                >
                  Contact Ministry Office
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#0A1628]/12">
              {approved.map((t) => (
                <article key={t.id} className="py-10 first:pt-0 space-y-4">
                  <div className="text-xs font-mono-tabular text-slate-500">
                    {t.dateLabel || 'Approved Testimony'}
                    {t.roleOrRegion ? ` · ${t.roleOrRegion}` : ''}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A1628]">
                    {t.title}
                  </h2>
                  <p className="text-base text-slate-700 leading-relaxed editorial-prose">
                    {t.body}
                  </p>
                  <div className="text-sm font-semibold text-[#0A1628]">— {t.authorName}</div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
