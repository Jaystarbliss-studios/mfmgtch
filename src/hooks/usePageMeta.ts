import { useEffect } from 'react';

interface PageMetaOptions {
  title: string;
  description: string;
  noIndex?: boolean;
}

export function usePageMeta({ title, description, noIndex = false }: PageMetaOptions) {
  useEffect(() => {
    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = value;
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    if (noIndex) {
      setMeta('name', 'robots', 'noindex, nofollow');
    } else {
      const robotsEl = document.querySelector('meta[name="robots"]');
      if (robotsEl) robotsEl.remove();
    }

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const previewImageUrl = `${window.location.origin}/og-logo.png`;
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:image', previewImageUrl);
    setMeta('property', 'og:image:secure_url', previewImageUrl);
    setMeta('name', 'twitter:image', previewImageUrl);
  }, [title, description, noIndex]);
}
