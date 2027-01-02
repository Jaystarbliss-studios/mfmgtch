import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function resolveBuildSiteUrl(): string {
  const raw =
    process.env.URL ||
    process.env.DEPLOY_PRIME_URL ||
    process.env.SITE_URL ||
    process.env.APP_URL ||
    '';
  return raw.replace(/\/+$/, '');
}

function injectAbsoluteMetaUrls(): Plugin {
  return {
    name: 'inject-absolute-meta-urls',
    transformIndexHtml(html) {
      const siteUrl = resolveBuildSiteUrl();
      // During dev server, server.ts replaces __SITE_URL__ per-request with the live origin.
      // During production build (including Netlify), replace with the live Netlify URL if present,
      // or leave __SITE_URL__ for the Netlify Edge Function / Express server to fill with the exact host.
      if (!siteUrl) return html;
      return html.replace(/__SITE_URL__/g, siteUrl);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), injectAbsoluteMetaUrls()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
