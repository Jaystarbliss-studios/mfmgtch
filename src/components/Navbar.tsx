import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface NavDropdownItem {
  label: string;
  to: string;
}

interface NavGroup {
  label: string;
  to: string;
  children?: NavDropdownItem[];
}

const NAV_GROUPS: NavGroup[] = [
  { label: 'Home', to: '/' },
  {
    label: 'About',
    to: '/about',
    children: [
      { label: 'Our Story', to: '/about' },
      { label: 'History & Milestones', to: '/about#milestones' },
      { label: 'Leadership', to: '/about#leadership' },
      { label: 'Global Reach', to: '/about#global-reach' },
    ],
  },
  {
    label: 'Music',
    to: '/music',
    children: [
      { label: 'Full Discography', to: '/music' },
      { label: 'Albums', to: '/music?filter=Album' },
      { label: 'Singles & EPs', to: '/music?filter=Single' },
      { label: 'Archive & Collaborations', to: '/music?filter=collaborations' },
    ],
  },
  {
    label: 'Watch',
    to: '/watch',
    children: [
      { label: 'Video Library', to: '/watch' },
      { label: 'New Song Challenge', to: '/programmes/new-song-challenge' },
      { label: 'Concerts & Anniversaries', to: '/watch?category=Annual+Concerts+%26+Anniversaries' },
    ],
  },
  {
    label: 'Programmes',
    to: '/programmes',
    children: [
      { label: 'Register', to: '/register' },
      { label: 'Events & Calendar', to: '/programmes' },
      { label: 'National Guitar Training', to: '/programmes/national-guitar-training' },
      { label: 'New Song Challenge', to: '/programmes/new-song-challenge' },
      { label: 'Retreats & Activities', to: '/programmes/retreats' },
      { label: 'GTCH Guidelines', to: '/programmes#guidelines' },
    ],
  },
  {
    label: 'News & Media',
    to: '/news',
    children: [
      { label: 'News & Articles', to: '/news' },
      { label: 'Photo Gallery', to: '/gallery' },
      { label: 'Testimonies', to: '/testimonies' },
    ],
  },
];

export const Navbar: React.FC = () => {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  const isHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
  }, [location.pathname, location.hash, location.search]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const solidBar = scrolled || !isHome || mobileOpen;

  const isGroupActive = (group: NavGroup) => {
    if (group.to === '/') return location.pathname === '/';
    if (group.label === 'News & Media') {
      return (
        location.pathname.startsWith('/news') ||
        location.pathname.startsWith('/gallery') ||
        location.pathname.startsWith('/testimonies')
      );
    }
    if (group.label === 'Programmes') {
      return (
        location.pathname.startsWith('/programmes') ||
        location.pathname.startsWith('/register')
      );
    }
    return location.pathname.startsWith(group.to);
  };

  return (
    <header
      ref={navRef}
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-200 ${
        solidBar
          ? 'bg-[#0A1628]/96 backdrop-blur-md border-b border-white/10'
          : 'bg-gradient-to-b from-[#0A1628]/85 to-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark */}
        <Link
          to="/"
          className="flex items-center gap-3 whitespace-nowrap shrink-0 group"
          aria-label="MFM Guitar Choir Home"
        >
          <img
            src="/images/logo.png"
            alt="MFM Guitar Choir Emblem"
            className="w-9 h-9 rounded-full object-cover bg-white p-0.5 shrink-0"
          />
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            MFM <span className="text-[#E879F9]">Guitar Choir</span>
          </span>
        </Link>

        {/* Zone 2: Clean grouped desktop navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6">
          {NAV_GROUPS.map((group) => {
            const active = isGroupActive(group);
            const hasChildren = Boolean(group.children?.length);
            const isOpen = openDropdown === group.label;

            if (!hasChildren) {
              return (
                <Link
                  key={group.label}
                  to={group.to}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                    active
                      ? 'text-white border-[#D946EF]'
                      : 'text-slate-200 border-transparent hover:text-white'
                  }`}
                >
                  {group.label}
                </Link>
              );
            }

            return (
              <div
                key={group.label}
                className="relative"
                onMouseEnter={() => setOpenDropdown(group.label)}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenDropdown(isOpen ? null : group.label)}
                  className={`inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-white border-[#D946EF]'
                      : 'text-slate-200 border-transparent hover:text-white'
                  }`}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#E879F9]' : 'text-slate-400'
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {isOpen && group.children && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 top-full pt-2 w-56"
                    >
                      <div className="bg-[#0A1628] border border-white/12 shadow-xl py-1.5">
                        {group.children.map((item) => (
                          <Link
                            key={item.to + item.label}
                            to={item.to}
                            className="block px-4 py-2.5 text-sm text-slate-200 hover:bg-[#1a2847] hover:text-white transition-colors"
                          >
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action + mobile menu button */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/connect"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#D946EF] hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors whitespace-nowrap shrink-0"
          >
            Connect
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="lg:hidden bg-[#0A1628] border-t border-white/10 max-h-[calc(100vh-4rem)] overflow-y-auto"
          >
            <nav aria-label="Mobile navigation" className="px-4 py-4 divide-y divide-white/10">
              {NAV_GROUPS.map((group) => {
                const expanded = mobileExpanded === group.label;
                if (!group.children) {
                  return (
                    <Link
                      key={group.label}
                      to={group.to}
                      className="flex items-center justify-between min-h-[46px] text-base font-medium text-white"
                    >
                      {group.label}
                    </Link>
                  );
                }
                return (
                  <div key={group.label} className="py-1">
                    <button
                      type="button"
                      onClick={() => setMobileExpanded(expanded ? null : group.label)}
                      className="w-full flex items-center justify-between min-h-[46px] text-base font-medium text-white cursor-pointer"
                    >
                      <span>{group.label}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform ${
                          expanded ? 'rotate-180 text-[#E879F9]' : ''
                        }`}
                      />
                    </button>
                    {expanded && (
                      <div className="pl-3 pb-2 space-y-1">
                        {group.children.map((item) => (
                          <Link
                            key={item.to + item.label}
                            to={item.to}
                            className="block py-2 text-sm text-slate-300 hover:text-white"
                          >
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="pt-4 flex flex-col gap-3">
                <Link
                  to="/connect"
                  className="w-full text-center py-3 bg-[#D946EF] text-white text-sm font-semibold"
                >
                  Connect With Us
                </Link>
                <Link
                  to="/admin"
                  className="w-full text-center py-2.5 border border-white/15 text-slate-300 text-sm"
                >
                  Staff &amp; Admin Portal
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
