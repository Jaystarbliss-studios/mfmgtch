import React, { useState } from 'react';
import { getOptimizedImageUrl } from '../lib/cloudinary';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  width?: number;
  loading?: 'lazy' | 'eager';
  fallbackTitle?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  width = 1200,
  loading = 'lazy',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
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
      src={getOptimizedImageUrl(src, width)}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      className={`transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-90'} ${className}`}
    />
  );
};
