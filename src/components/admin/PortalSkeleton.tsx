import React from 'react';

export const PortalFullSkeleton: React.FC = () => (
  <div className="min-h-screen bg-[#F8FAFC] animate-pulse" aria-busy="true" aria-label="Loading staff portal">
    <div className="bg-[#0A1628] border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-white/15" />
          <div className="space-y-2">
            <div className="h-5 w-52 bg-white/15" />
            <div className="h-3 w-72 bg-white/10" />
          </div>
        </div>
        <div className="h-9 w-24 bg-white/15" />
      </div>
    </div>

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <aside className="lg:col-span-3 bg-white border border-[#0A1628]/10 p-4 space-y-3">
        <div className="h-3 w-24 bg-slate-200 mb-3" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-8 w-full bg-slate-100" />
        ))}
      </aside>
      <section className="lg:col-span-9 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-[#0A1628]/10 p-4 space-y-2">
              <div className="h-3 w-20 bg-slate-200" />
              <div className="h-6 w-12 bg-slate-200" />
            </div>
          ))}
        </div>
        <div className="bg-white border border-[#0A1628]/10 p-6 space-y-4">
          <div className="h-6 w-56 bg-slate-200" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 bg-slate-100" />
            ))}
          </div>
        </div>
      </section>
    </div>
  </div>
);

export const PortalTableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div
    className="bg-white border border-[#0A1628]/10 p-5 space-y-3 animate-pulse"
    aria-busy="true"
    aria-label="Loading records"
  >
    <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#0A1628]/8">
      <div className="h-5 w-44 bg-slate-200" />
      <div className="h-7 w-24 bg-slate-100" />
    </div>
    {Array.from({ length: rows }).map((_, idx) => (
      <div
        key={idx}
        className="py-2.5 flex items-center justify-between gap-4 border-b border-[#0A1628]/6 last:border-b-0"
      >
        <div className="space-y-1.5 flex-1">
          <div className="h-4 w-48 bg-slate-200" />
          <div className="h-3 w-64 bg-slate-100" />
        </div>
        <div className="h-6 w-20 bg-slate-100 shrink-0" />
      </div>
    ))}
  </div>
);
