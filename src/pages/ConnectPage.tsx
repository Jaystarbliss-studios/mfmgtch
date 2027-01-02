import React from 'react';
import { ArrowUpRight, Mail, MapPin } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { SocialBrandIcon } from '../components/SocialBrandIcon';
import { usePageMeta } from '../hooks/usePageMeta';

export const ConnectPage: React.FC = () => {
  const { settings, socialLinks } = usePlatform();

  usePageMeta({
    title: 'Connect With Us | MFM Guitar Choir',
    description:
      'Connect with the official MFM Guitar Choir channels across YouTube, Instagram, Facebook, Spotify, Apple Music, Audiomack, and SoundCloud, or reach headquarters in Lagos.',
  });

  const socialChannels = socialLinks.filter((l) => l.category === 'social');
  const streamingChannels = socialLinks.filter((l) => l.category === 'streaming');

  return (
    <div className="pt-16 sm:pt-18">
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-3">
            Official Channels &amp; Ministry Office
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white">
            Connect With MFM Guitar Choir
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-2xl">
            Follow verified ministry channels, stream our music, or contact the MFM Guitar Choir
            office at International Headquarters.
          </p>
        </div>
      </section>

      <section className="bg-[#FFFFFF] py-16 lg:py-22">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Headquarters & Contact Info */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                Headquarters &amp; Ministry Contact
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                MFM Guitar Choir operates under the MFM Music Ministry Department at Mountain of
                Fire and Miracles Ministries International Headquarters.
              </p>
            </div>

            <div className="space-y-5 border-t border-[#0A1628]/10 pt-6 text-sm">
              {settings.headquartersAddress && (
                <div className="flex items-start gap-3.5">
                  <MapPin className="w-4 h-4 text-[#D946EF] mt-1 shrink-0" />
                  <div>
                    <div className="font-semibold text-[#0A1628]">International Headquarters</div>
                    <p className="text-slate-600 mt-0.5">{settings.headquartersAddress}</p>
                  </div>
                </div>
              )}

              {settings.contactEmail && (
                <div className="flex items-start gap-3.5">
                  <Mail className="w-4 h-4 text-[#D946EF] mt-1 shrink-0" />
                  <div>
                    <div className="font-semibold text-[#0A1628]">Ministry Office Email</div>
                    <a
                      href={`mailto:${settings.contactEmail}`}
                      className="text-slate-600 hover:text-[#D946EF] mt-0.5 inline-block"
                    >
                      {settings.contactEmail}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Official Platforms Directory */}
          <div className="lg:col-span-7 space-y-10">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0A1628] pb-3 border-b border-[#0A1628]/12">
                Social Media &amp; Video Channels
              </h2>
              <div className="divide-y divide-[#0A1628]/10">
                {socialChannels.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-5 flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <SocialBrandIcon platform={item.platform} className="w-6 h-6 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-base text-[#0A1628] group-hover:text-[#D946EF] transition-colors">
                          {item.platform}
                        </div>
                        {item.handle && <div className="text-xs text-slate-500">{item.handle}</div>}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A1628] group-hover:text-[#D946EF] shrink-0">
                      Visit Channel <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0A1628] pb-3 border-b border-[#0A1628]/12">
                Music Streaming Platforms
              </h2>
              <div className="divide-y divide-[#0A1628]/10">
                {streamingChannels.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-5 flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <SocialBrandIcon platform={item.platform} className="w-6 h-6 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-base text-[#0A1628] group-hover:text-[#D946EF] transition-colors">
                          {item.platform}
                        </div>
                        {item.handle && <div className="text-xs text-slate-500">{item.handle}</div>}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A1628] group-hover:text-[#D946EF] shrink-0">
                      Listen Now <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
