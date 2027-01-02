import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlatformProvider } from './context/PlatformContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { MusicPage } from './pages/MusicPage';
import { WatchPage } from './pages/WatchPage';
import { ProgrammesPage } from './pages/ProgrammesPage';
import { ProgrammeDetailPage } from './pages/ProgrammeDetailPage';
import { RegisterPage } from './pages/RegisterPage';
import { NewsPage, NewsArticlePage } from './pages/NewsPage';
import { GalleryPage } from './pages/GalleryPage';
import { TestimoniesPage } from './pages/TestimoniesPage';
import { ConnectPage } from './pages/ConnectPage';
import { LoginPage } from './pages/LoginPage';
import { AdminPage } from './pages/AdminPage';
import { usePageMeta } from './hooks/usePageMeta';

const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
};

const NotFoundPage: React.FC = () => {
  usePageMeta({
    title: 'Page Not Found',
    description: 'The requested page could not be found on the MFM Guitar Choir official website.',
    noIndex: true,
  });

  return (
    <section className="bg-[var(--gray-light)] min-h-[75vh] pt-36 pb-24 flex items-center">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--pink)] mb-3">
          404 · Archive Entry Unavailable
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[var(--navy)] mb-5">
          We could not find that page.
        </h1>
        <p className="text-slate-600 text-base leading-relaxed mb-8 max-w-xl">
          The route you requested may have moved during the MFM Guitar Choir platform migration, or the address may contain a typo.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[var(--navy)] text-white text-sm font-semibold hover:bg-[var(--navy-light)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return Home
          </Link>
          <Link
            to="/music"
            className="px-5 py-3 border border-slate-300 bg-white text-[var(--navy)] text-sm font-semibold hover:border-[var(--navy)] transition-colors"
          >
            Explore Music Archive
          </Link>
          <Link
            to="/watch"
            className="px-5 py-3 border border-slate-300 bg-white text-[var(--navy)] text-sm font-semibold hover:border-[var(--navy)] transition-colors"
          >
            Watch GTCH
          </Link>
        </div>
      </div>
    </section>
  );
};

const AppShell: React.FC = () => {
  const location = useLocation();
  const isPortalRoute =
    location.pathname.startsWith('/admin') || location.pathname.startsWith('/login');

  return (
    <div className="min-h-screen flex flex-col bg-white text-[var(--navy)]">
      {!isPortalRoute && <Navbar />}
      <main id="main-content" className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/music" element={<MusicPage />} />
          <Route path="/watch" element={<WatchPage />} />
          <Route path="/programmes" element={<ProgrammesPage />} />
          <Route path="/programmes/:slug" element={<ProgrammeDetailPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:postId" element={<NewsArticlePage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/testimonies" element={<TestimoniesPage />} />
          <Route path="/connect" element={<ConnectPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/*" element={<LoginPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/*" element={<AdminPage />} />

          {/* Client-side fallback redirects for legacy static HTML routes */}
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="/blog.html" element={<Navigate to="/news" replace />} />
          <Route path="/gallery.html" element={<Navigate to="/gallery" replace />} />
          <Route path="/admin.html" element={<Navigate to="/login" replace />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!isPortalRoute && <Footer />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PlatformProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppShell />
          </BrowserRouter>
        </PlatformProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
};

export default App;
