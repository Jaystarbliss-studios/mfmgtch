import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePlatform } from '../context/PlatformContext';
import { SafeImage } from '../components/SafeImage';
import { usePageMeta } from '../hooks/usePageMeta';

export const GalleryPage: React.FC = () => {
  const { galleryItems } = usePlatform();

  usePageMeta({
    title: 'Photographic Gallery | MFM Guitar Choir',
    description:
      'Explore genuine photographs from MFM Guitar Choir worship ministrations, concerts, youth training sessions, and ministry milestones.',
  });

  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedProgramme, setSelectedProgramme] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const years = useMemo(
    () => [
      'All',
      ...Array.from(new Set(galleryItems.map((g) => String(g.year)))).sort(
        (a, b) => Number(b) - Number(a)
      ),
    ],
    [galleryItems]
  );

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(galleryItems.map((g) => g.category).filter(Boolean)))],
    [galleryItems]
  );

  const programmes = useMemo(
    () => [
      'All',
      ...Array.from(new Set(galleryItems.map((g) => g.programme).filter((x): x is string => Boolean(x)))),
    ],
    [galleryItems]
  );

  const filtered = useMemo(() => {
    return galleryItems.filter((item) => {
      if (selectedYear !== 'All' && String(item.year) !== selectedYear) return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedProgramme !== 'All' && item.programme !== selectedProgramme) return false;
      return true;
    });
  }, [galleryItems, selectedYear, selectedCategory, selectedProgramme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + filtered.length) % filtered.length));
      }
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <div className="pt-16 sm:pt-18">
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-3">
            Visual Archive
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white">
            Photographic Gallery
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-2xl">
            Curated photography from MFM Guitar Choir ministrations, youth guitar training, and
            headquarters services.
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bg-[#F8FAFC] border-b border-[#0A1628]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#0A1628] text-white'
                    : 'bg-white border border-[#0A1628]/10 text-slate-600 hover:text-[#0A1628]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-slate-600">
              <span>Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-white border border-[#0A1628]/15 px-2.5 py-1.5 text-xs text-[#0A1628]"
              >
                {years.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>

            {programmes.length > 1 && (
              <label className="flex items-center gap-2 text-slate-600">
                <span>Programme:</span>
                <select
                  value={selectedProgramme}
                  onChange={(e) => setSelectedProgramme(e.target.value)}
                  className="bg-white border border-[#0A1628]/15 px-2.5 py-1.5 text-xs text-[#0A1628]"
                >
                  {programmes.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </section>

      {/* Asymmetric Editorial Photo Grid */}
      <section className="bg-[#FFFFFF] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {filtered.length === 0 ? (
            <div className="py-16 text-center bg-[#F8FAFC] border border-[#0A1628]/10">
              <p className="font-display text-xl font-semibold text-[#0A1628]">
                No photographs match these filters
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {filtered.map((item, idx) => {
                const wide = idx % 5 === 0 || idx % 5 === 3;
                return (
                  <figure
                    key={item.id}
                    className={`${wide ? 'md:col-span-7' : 'md:col-span-5'} group`}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="w-full text-left cursor-pointer block overflow-hidden bg-[#0A1628]"
                    >
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full aspect-[4/3] object-cover transition-transform duration-500 group-hover:scale-103"
                        width={1000}
                      />
                    </button>
                    <figcaption className="pt-3 flex items-start justify-between gap-4">
                      <div>
                        <div className="font-semibold text-sm text-[#0A1628]">{item.title}</div>
                        {item.caption && (
                          <p className="text-xs text-slate-500 mt-0.5">{item.caption}</p>
                        )}
                      </div>
                      <span className="font-mono-tabular text-xs text-slate-400 shrink-0">
                        {item.year}
                      </span>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Accessible Lightbox Modal */}
      <AnimatePresence>
        {activePhoto && lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label={activePhoto.title}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 bg-[#0A1628]/96 flex items-center justify-center p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full flex flex-col items-center"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close lightbox"
                className="absolute -top-12 right-0 w-10 h-10 bg-white/10 text-white hover:bg-[#D946EF] flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative w-full flex items-center justify-center">
                {filtered.length > 1 && (
                  <button
                    type="button"
                    aria-label="Previous photograph"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length)
                    }
                    className="absolute left-2 sm:left-4 z-10 w-11 h-11 bg-[#0A1628]/80 border border-white/20 text-white hover:bg-[#D946EF] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}

                <SafeImage
                  src={activePhoto.imageUrl}
                  alt={activePhoto.title}
                  className="max-h-[75vh] w-auto object-contain bg-[#0A1628]"
                  width={1600}
                />

                {filtered.length > 1 && (
                  <button
                    type="button"
                    aria-label="Next photograph"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % filtered.length)}
                    className="absolute right-2 sm:right-4 z-10 w-11 h-11 bg-[#0A1628]/80 border border-white/20 text-white hover:bg-[#D946EF] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="mt-5 text-center text-white max-w-2xl">
                <div className="text-xs font-mono-tabular text-[#E879F9]">
                  {activePhoto.year} · {activePhoto.category}
                  {activePhoto.eventTitle ? ` · ${activePhoto.eventTitle}` : ''}
                </div>
                <h2 className="font-display text-xl font-semibold mt-1">{activePhoto.title}</h2>
                {activePhoto.caption && (
                  <p className="text-sm text-slate-300 mt-1">{activePhoto.caption}</p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
