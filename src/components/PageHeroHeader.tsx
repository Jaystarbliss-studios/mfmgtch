import React from 'react';
import { SafeImage } from './SafeImage';

interface PageHeroHeaderProps {
  /** Plain primary portion of the H1 title (rendered in crisp white) */
  title: string;
  /** Optional accented trailing portion of the H1 title (rendered in GTCH magenta-violet) */
  accentTitle?: string;
  /** Concise subtitle rendered directly beneath the H1 */
  subtitle?: string;
  /** Related high-resolution GTCH photograph URL for the atmospheric backdrop */
  backgroundImage: string;
  /** Accessible description for the backdrop image (decorative by default) */
  backgroundAlt?: string;
  /** CSS object-position class for optimal framing of the focal subject */
  imagePosition?: string;
  /** Optional top breadcrumb / back link above the title */
  topSlot?: React.ReactNode;
  /** Optional action buttons or metadata row below the subtitle */
  actions?: React.ReactNode;
  /** Optional right-hand column content (e.g. streaming links, play trigger, or description) */
  rightSlot?: React.ReactNode;
  /** Optional bottom toolbar or controls rendered inside the same header band */
  bottomSlot?: React.ReactNode;
  /** Layout density variant */
  compact?: boolean;
  /** Constrain inner content width (defaults to max-w-7xl) */
  maxWidthClass?: string;
}

/**
 * Shared atmospheric editorial page header used across MFM Guitar Choir public sections.
 * Pairs a related GTCH photograph with a directional navy-violet contrast scrim so
 * foreground typography stays crisp while keeping every section visually alive.
 */
export const PageHeroHeader: React.FC<PageHeroHeaderProps> = ({
  title,
  accentTitle,
  subtitle,
  backgroundImage,
  backgroundAlt = '',
  imagePosition = 'object-center',
  topSlot,
  actions,
  rightSlot,
  bottomSlot,
  compact = false,
  maxWidthClass = 'max-w-7xl',
}) => {
  return (
    <section className="relative overflow-hidden bg-[#0A1628] text-white border-b border-white/10">
      {/* Atmospheric Related Background Photograph */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
        <SafeImage
          src={backgroundImage}
          alt={backgroundAlt}
          loading="eager"
          fetchPriority="high"
          width={1600}
          className={`w-full h-full object-cover ${imagePosition} opacity-45 scale-[1.02]`}
        />
        {/* Left-to-right high-contrast navy scrim so text stays crystal clear while photo shines on right */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A1628] via-[#0A1628]/88 to-[#0A1628]/45" />
        {/* Subtle vertical depth + GTCH magenta-violet atmospheric glow */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1628] via-transparent to-[#0A1628]/55" />
        <div
          className="absolute -right-24 -top-24 w-[480px] h-[480px] rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(217,70,239,0.55) 0%, rgba(124,58,237,0.22) 45%, transparent 72%)',
          }}
        />
      </div>

      {/* Foreground Content */}
      <div
        className={`relative z-10 ${maxWidthClass} mx-auto px-4 sm:px-6 lg:px-8 ${
          bottomSlot
            ? 'pt-10 pb-6 sm:pt-14 sm:pb-8 lg:pt-18 lg:pb-10'
            : compact
            ? 'py-14 lg:py-18'
            : 'py-18 lg:py-24'
        }`}
      >
        {topSlot && <div className="mb-5">{topSlot}</div>}

        <div
          className={
            rightSlot
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center'
              : 'max-w-3xl'
          }
        >
          <div className={rightSlot ? 'lg:col-span-7 space-y-3.5' : 'space-y-3.5'}>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.35rem] font-semibold leading-[1.08] tracking-tight text-white">
              {title}
              {accentTitle ? (
                <>
                  {' '}
                  <span className="text-[#E879F9]">{accentTitle}</span>
                </>
              ) : null}
            </h1>

            {subtitle && (
              <p className="text-sm sm:text-base text-slate-200/90 max-w-2xl leading-relaxed">
                {subtitle}
              </p>
            )}

            {actions && <div className="pt-1.5">{actions}</div>}
          </div>

          {rightSlot && <div className="lg:col-span-5">{rightSlot}</div>}
        </div>

        {bottomSlot && <div className="mt-6 sm:mt-8 lg:mt-10">{bottomSlot}</div>}
      </div>
    </section>
  );
};
