import React, { useEffect, useState } from 'react';
import { getOptimizedImageUrl } from '../lib/cloudinary';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  width?: number;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  fallbackTitle?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  width = 1200,
  loading = 'lazy',
  fetchPriority,
  fallbackTitle,
}) => {
  const primarySrc = src ? getOptimizedImageUrl(src, width) : '';
  const [activeSrc, setActiveSrc] = useState(primarySrc);
  const [failed, setFailed] = useState(false);

  // Reset source & error state whenever the target src changes
  useEffect(() => {
    setActiveSrc(primarySrc);
    setFailed(false);
  }, [primarySrc]);

  const handleError = () => {
    // Graceful fallback from local .webp to matching progressive .jpg before showing placeholder
    if (activeSrc.startsWith('/images/') && activeSrc.endsWith('.webp')) {
      setActiveSrc(activeSrc.replace(/\.webp$/, '.jpg'));
      return;
    }
    // Fallback from YouTube maxresdefault (1280x720) to hqdefault (480x360) if a video lacks maxres
    if (activeSrc.includes('i.ytimg.com/vi/') && activeSrc.endsWith('/maxresdefault.jpg')) {
      setActiveSrc(activeSrc.replace('/maxresdefault.jpg', '/hqdefault.jpg'));
      return;
    }
    setFailed(true);
  };

  if (!activeSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#0A1628] text-center p-6 ${className}`}
      >
        <img
          src="/images/logo.png"
          alt="MFM Guitar Choir"
          loading="lazy"
          decoding="async"
          className="w-12 h-12 rounded-full object-cover mb-3 opacity-80"
        />
        <span className="font-display text-sm text-white/90 max-w-[20ch]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
    />
  );
};
