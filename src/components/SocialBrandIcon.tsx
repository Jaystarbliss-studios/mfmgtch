import React from 'react';

interface SocialBrandIconProps {
  platform: string;
  className?: string;
}

/**
 * Authentic, real-world SVG brand marks for verified MFM Guitar Choir
 * social media and music streaming destinations.
 */
export const SocialBrandIcon: React.FC<SocialBrandIconProps> = ({
  platform,
  className = 'w-5 h-5',
}) => {
  const key = platform.trim().toLowerCase();

  if (key.includes('youtube')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <path
          d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
          fill="#FF0000"
        />
        <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('instagram')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <defs>
          <radialGradient id="ig-brand-grad" cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="5%" stopColor="#fdf497" />
            <stop offset="45%" stopColor="#fd5949" />
            <stop offset="60%" stopColor="#d6249f" />
            <stop offset="90%" stopColor="#285AEB" />
          </radialGradient>
        </defs>
        <rect x="1" y="1" width="22" height="22" rx="6" fill="url(#ig-brand-grad)" />
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          rx="3.8"
          stroke="#FFFFFF"
          strokeWidth="1.7"
        />
        <circle cx="12" cy="12" r="3.1" stroke="#FFFFFF" strokeWidth="1.7" />
        <circle cx="16.2" cy="7.8" r="1.05" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('facebook')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <circle cx="12" cy="12" r="11.5" fill="#1877F2" />
        <path
          d="M15.8 15.2l.52-3.4h-3.26V9.6c0-.93.45-1.84 1.92-1.84h1.48V4.87s-1.35-.23-2.64-.23c-2.69 0-4.45 1.63-4.45 4.58v2.58H6.4v3.4h2.97v8.22a11.8 11.8 0 0 0 3.69 0V15.2h2.74z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('spotify')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <circle cx="12" cy="12" r="11.5" fill="#1DB954" />
        <path
          d="M17.28 10.67c-3.1-1.84-8.21-2.01-11.17-1.11a.92.92 0 1 1-.54-1.76c3.4-1.03 9.05-.83 12.63 1.29a.92.92 0 0 1-.92 1.58zm-.11 2.79a.77.77 0 0 1-1.06.25c-2.58-1.59-6.51-2.05-9.56-1.12a.77.77 0 1 1-.45-1.47c3.49-1.06 7.82-.55 10.82 1.29.36.22.47.69.25 1.05zm-1.18 2.68a.62.62 0 0 1-.85.2c-2.25-1.38-5.08-1.69-8.41-.92a.61.61 0 1 1-.27-1.2c3.65-.83 6.78-.47 9.33 1.08.29.17.38.55.2.84z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('apple')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <defs>
          <linearGradient id="apple-music-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FA57C1" />
            <stop offset="50%" stopColor="#FA233B" />
            <stop offset="100%" stopColor="#FB5C74" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="22" height="22" rx="5.5" fill="url(#apple-music-grad)" />
        <path
          d="M16.95 5.45l-6.6 1.33a.82.82 0 0 0-.66.8v7.63c0 .44-.08.69-.29.85-.2.16-.51.23-.9.31-.68.14-1.12.24-1.48.46a1.97 1.97 0 0 0-.96 1.72c0 1.13.94 1.92 2.2 1.92.95 0 1.74-.47 2.13-1.24.18-.35.25-.74.25-1.42V10.6l5.68-1.14v4.49c0 .44-.08.68-.29.85-.2.15-.51.23-.9.31-.68.14-1.12.24-1.48.45a1.97 1.97 0 0 0-.96 1.72c0 1.14.94 1.92 2.2 1.92.95 0 1.74-.47 2.13-1.24.18-.35.25-.75.25-1.42V6.23a.78.78 0 0 0-.92-.78h-.3z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('audiomack')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <rect x="1" y="1" width="22" height="22" rx="5" fill="#FFA200" />
        <path
          d="M4.2 14.5v-1.9h1.2v1.9H4.2zm2.1 1.4v-4.7h1.3v4.7H6.3zm2.3 1.6V9.2l1.4-2.1v10.4H8.6zm2.5-1.9V6.5h1.5v9.1h-1.5zm2.6 1.9V7.1l1.4 2.1v8.3h-1.4zm2.4-1.6v-4.7h1.3v4.7h-1.3zm2.2-1.4v-1.9h1.2v1.9h-1.2z"
          fill="#111111"
        />
      </svg>
    );
  }

  if (key.includes('soundcloud')) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        aria-hidden="true"
        fill="none"
      >
        <rect x="1" y="1" width="22" height="22" rx="5" fill="#FF5500" />
        <path
          d="M11.6 8.3c-.3 0-.55.14-.55.44v6.76c0 .28.22.5.5.5h5.85a2.6 2.6 0 0 0 .25-5.19 3.9 3.9 0 0 0-3.85-3.36c-.85 0-1.62.34-2.2.85zM9.6 9.3c-.28 0-.5.22-.5.5v5.7a.5.5 0 0 0 1 0V9.8c0-.28-.22-.5-.5-.5zm-1.9 1.1c-.28 0-.5.22-.5.5v4.6a.5.5 0 0 0 1 0v-4.6c0-.28-.22-.5-.5-.5zm-1.9 1.3c-.28 0-.5.22-.5.5v3.3a.5.5 0 0 0 1 0v-3.3c0-.28-.22-.5-.5-.5zm-1.8 1.4c-.25 0-.45.2-.45.45v2c0 .25.2.45.45.45s.45-.2.45-.45v-2c0-.25-.2-.45-.45-.45z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('tiktok')) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
        <rect x="1" y="1" width="22" height="22" rx="5.5" fill="#010101" />
        <path
          d="M16.6 8.1a3.9 3.9 0 0 1-2.3-3.5h-2.4v9.6a2.1 2.1 0 1 1-1.5-2V9.8a4.5 4.5 0 1 0 3.9 4.4V9.5a6.2 6.2 0 0 0 3.6 1.2V8.3c-.5 0-.9-.1-1.3-.2z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  // Fallback globe/link glyph for any custom admin-added platform
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
};
