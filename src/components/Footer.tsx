import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { SocialBrandIcon } from './SocialBrandIcon';

export const Footer: React.FC = () => {
  const { settings, socialLinks } = usePlatform();

  return (
    <footer className="bg-[#0A1628] text-[#F8FAFC] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Identity */}
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt="MFM Guitar Choir Logo"
                className="w-10 h-10 rounded-full object-cover bg-white p-0.5"
              />
              <div>
                <div className="font-display text-lg font-semibold text-white">
                  {settings.siteName}
                </div>
                <div className="text-xs text-slate-400">
                  Mountain of Fire and Miracles Ministries
                </div>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Established September 3, 2006 at MFM International Headquarters, Lagos, Nigeria.
              Advancing spirit-filled guitar-led worship, youth musicianship, and evangelism.
            </p>
            {settings.headquartersAddress && (
              <p className="text-xs text-slate-400 leading-relaxed">
                {settings.headquartersAddress}
              </p>
            )}
          </div>

          {/* Navigation */}
          <div className="md:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 font-sans">
              Explore
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/about" className="text-slate-300 hover:text-white transition-colors">
                  Our Story &amp; History
                </Link>
              </li>
              <li>
                <Link to="/music" className="text-slate-300 hover:text-white transition-colors">
                  Music Archive
                </Link>
              </li>
              <li>
                <Link to="/watch" className="text-slate-300 hover:text-white transition-colors">
                  Watch GTCH Videos
                </Link>
              </li>
              <li>
                <Link to="/programmes" className="text-slate-300 hover:text-white transition-colors">
                  Programmes &amp; Events
                </Link>
              </li>
              <li>
                <Link to="/gallery" className="text-slate-300 hover:text-white transition-colors">
                  Photo Gallery
                </Link>
              </li>
              <li>
                <Link to="/news" className="text-slate-300 hover:text-white transition-colors">
                  News &amp; Articles
                </Link>
              </li>
            </ul>
          </div>

          {/* Programmes */}
          <div className="md:col-span-2 space-y-3">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 font-sans">
              Initiatives
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  to="/register"
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  Register for Programmes
                </Link>
              </li>
              <li>
                <Link
                  to="/programmes/national-guitar-training"
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  National Guitar Training
                </Link>
              </li>
              <li>
                <Link
                  to="/programmes/new-song-challenge"
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  New Song Challenge
                </Link>
              </li>
              <li>
                <Link
                  to="/programmes/retreats"
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  Ministry Retreats
                </Link>
              </li>
              <li>
                <Link to="/testimonies" className="text-slate-300 hover:text-white transition-colors">
                  Testimonies
                </Link>
              </li>
              <li>
                <Link to="/connect" className="text-slate-300 hover:text-white transition-colors">
                  Connect
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Platforms */}
          <div className="md:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 font-sans">
              Official Channels
            </h2>
            <ul className="space-y-2.5 text-sm">
              {socialLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 text-slate-300 hover:text-[#E879F9] transition-colors"
                  >
                    <SocialBrandIcon platform={link.platform} className="w-4 h-4 shrink-0" />
                    <span>{link.platform}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            &copy; {new Date().getFullYear()} MFM Guitar Choir — Mountain of Fire and Miracles Ministries. All rights reserved.
          </p>
          <div className="flex items-center gap-5">
            <Link to="/programmes#guidelines" className="hover:text-white transition-colors">
              Ministry Guidelines
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Staff &amp; Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
