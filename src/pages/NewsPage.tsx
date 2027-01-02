import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { SafeImage } from '../components/SafeImage';
import { usePageMeta } from '../hooks/usePageMeta';
import type { BlogCategory } from '../types/platform';

const CATEGORY_LABELS: Record<'all' | BlogCategory, string> = {
  all: 'All Articles',
  announcements: 'Announcements',
  events: 'Events',
  music: 'Music Releases',
  worship: 'Worship & Prayer',
  testimonies: 'Testimonies',
};

export const NewsPage: React.FC = () => {
  const { blogPosts } = usePlatform();
  const [category, setCategory] = useState<'all' | BlogCategory>('all');

  usePageMeta({
    title: 'News & Articles | MFM Guitar Choir',
    description:
      'Official stories, ministry updates, event reflections, worship notes, and announcements from MFM Guitar Choir.',
  });

  const filtered = useMemo(() => {
    if (category === 'all') return blogPosts;
    return blogPosts.filter((p) => p.category === category);
  }, [blogPosts, category]);

  const leadPost = filtered[0] || null;
  const secondaryPosts = filtered.slice(1);

  return (
    <div className="pt-16 sm:pt-18">
      <section className="bg-[#0A1628] text-white py-18 lg:py-22 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9] mb-3">
            Editorial &amp; Ministry Updates
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white">
            News &amp; Articles
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-2xl">
            Dispatches, anniversary notes, music announcements, and testimonies from MFM Guitar
            Choir.
          </p>
        </div>
      </section>

      {/* Category Filter Bar */}
      <section className="bg-[#F8FAFC] border-b border-[#0A1628]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_LABELS) as Array<'all' | BlogCategory>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-[#0A1628] text-white'
                  : 'bg-white border border-[#0A1628]/10 text-slate-600 hover:text-[#0A1628]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </section>

      {/* Editorial Publication Layout */}
      <section className="bg-[#FFFFFF] py-14 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {!leadPost ? (
            <div className="py-16 text-center bg-[#F8FAFC] border border-[#0A1628]/10">
              <p className="font-display text-xl font-semibold text-[#0A1628]">
                No articles in this category yet
              </p>
              <p className="text-sm text-slate-600 mt-2">
                Check back soon or explore another category.
              </p>
            </div>
          ) : (
            <div className="space-y-14">
              {/* Tier 1: Lead Story */}
              <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pb-14 border-b border-[#0A1628]/12">
                <div className="lg:col-span-7">
                  <Link to={`/news/${leadPost.id}`} className="block overflow-hidden bg-[#0A1628]">
                    <SafeImage
                      src={leadPost.imageUrl}
                      alt={leadPost.title}
                      className="w-full aspect-[16/10] object-cover hover:scale-103 transition-transform duration-500"
                    />
                  </Link>
                </div>
                <div className="lg:col-span-5 space-y-4">
                  <div className="text-xs font-mono-tabular text-slate-500">
                    {CATEGORY_LABELS[leadPost.category]} · {leadPost.publishDate}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0A1628] leading-tight">
                    <Link
                      to={`/news/${leadPost.id}`}
                      className="hover:text-[#D946EF] transition-colors"
                    >
                      {leadPost.title}
                    </Link>
                  </h2>
                  <p className="text-base text-slate-600 leading-relaxed">{leadPost.excerpt}</p>
                  <div className="pt-2">
                    <Link
                      to={`/news/${leadPost.id}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#0A1628] hover:text-[#D946EF] transition-colors"
                    >
                      <span>Read full article</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </article>

              {/* Tier 2: Clean Editorial Archive List */}
              {secondaryPosts.length > 0 && (
                <div className="divide-y divide-[#0A1628]/10">
                  {secondaryPosts.map((post) => (
                    <article
                      key={post.id}
                      className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                    >
                      <div className="md:col-span-3">
                        <Link to={`/news/${post.id}`} className="block overflow-hidden bg-[#0A1628]">
                          <SafeImage
                            src={post.imageUrl}
                            alt={post.title}
                            className="w-full aspect-[16/10] object-cover"
                            width={480}
                          />
                        </Link>
                      </div>
                      <div className="md:col-span-9 space-y-2">
                        <div className="text-xs font-mono-tabular text-slate-500">
                          {CATEGORY_LABELS[post.category]} · {post.publishDate}
                          {post.authorName ? ` · ${post.authorName}` : ''}
                        </div>
                        <h3 className="font-display text-2xl font-semibold text-[#0A1628]">
                          <Link
                            to={`/news/${post.id}`}
                            className="hover:text-[#D946EF] transition-colors"
                          >
                            {post.title}
                          </Link>
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                          {post.excerpt}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export const NewsArticlePage: React.FC = () => {
  const { postId } = useParams<{ postId: string }>();
  const { blogPosts } = usePlatform();
  const post = blogPosts.find((p) => p.id === postId || p.slug === postId);

  usePageMeta({
    title: post ? `${post.title} | MFM Guitar Choir` : 'Article | MFM Guitar Choir',
    description: post?.excerpt || 'MFM Guitar Choir editorial publication.',
  });

  if (!post) {
    return (
      <div className="pt-28 pb-20 max-w-3xl mx-auto px-4 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#0A1628]">Article not found</h1>
        <Link
          to="/news"
          className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 bg-[#0A1628] text-white text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Return to News &amp; Articles
        </Link>
      </div>
    );
  }

  const paragraphs = post.content.split(/\n+/).filter((p) => p.trim().length > 0);

  return (
    <article className="pt-16 sm:pt-18 bg-[#FFFFFF]">
      <header className="bg-[#0A1628] text-white py-16 lg:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <Link
            to="/news"
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#E879F9]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to News &amp; Articles
          </Link>
          <div className="text-xs font-mono-tabular text-[#E879F9]">
            {CATEGORY_LABELS[post.category]} · {post.publishDate}
            {post.authorName ? ` · ${post.authorName}` : ''}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-white leading-tight">
            {post.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-300 leading-relaxed">{post.excerpt}</p>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
        {post.imageUrl && (
          <SafeImage
            src={post.imageUrl}
            alt={post.title}
            className="w-full aspect-[16/9] object-cover bg-[#0A1628]"
          />
        )}
        <div className="editorial-prose space-y-6 text-base sm:text-lg text-slate-700 mx-auto">
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </div>
    </article>
  );
};
