import React, { useMemo, useState } from 'react';
import type { GlobalReachEntry } from '../types/platform';

interface GlobalReachMapProps {
  entries: GlobalReachEntry[];
}

const PRESENCE_LABELS: Record<GlobalReachEntry['presenceType'], string> = {
  branch: 'Verified Regional Branch / HQ',
  performance: 'Verified Performance Destination',
  outreach: 'International Outreach & Partnership',
};

const PRESENCE_COLOR: Record<GlobalReachEntry['presenceType'], string> = {
  branch: '#D946EF',
  performance: '#38BDF8',
  outreach: '#E2E8F0',
};

export const GlobalReachMap: React.FC<GlobalReachMapProps> = ({ entries }) => {
  const [filter, setFilter] = useState<'all' | GlobalReachEntry['presenceType']>('all');
  const [selectedId, setSelectedId] = useState<string>(entries[0]?.id || '');

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((e) => e.presenceType === filter);
  }, [entries, filter]);

  const selected =
    filtered.find((e) => e.id === selectedId) || filtered[0] || entries[0] || null;

  return (
    <div className="space-y-8">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/12">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter global presence">
          {(
            [
              { id: 'all', label: 'All Verified Locations' },
              { id: 'branch', label: 'Regional Branches & HQ' },
              { id: 'performance', label: 'Performances' },
              { id: 'outreach', label: 'Outreach & Partnerships' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#D946EF] text-white'
                  : 'bg-[#1a2847] text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
          {(['branch', 'performance', 'outreach'] as const).map((type) => (
            <span key={type} className="inline-flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: PRESENCE_COLOR[type] }}
              />
              <span>{PRESENCE_LABELS[type]}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Map + Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-8 bg-[#111f38] border border-white/10 p-4 sm:p-6 relative overflow-hidden">
          <svg
            viewBox="0 0 1000 500"
            className="w-full h-auto"
            role="img"
            aria-label="Interactive world map of verified MFM Guitar Choir international reach"
          >
            {/* Subtle Latitude/Longitude Archival Grid */}
            {[100, 200, 300, 400].map((y) => (
              <line
                key={`lat-${y}`}
                x1="0"
                y1={y}
                x2="1000"
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
            ))}
            {[200, 400, 600, 800].map((x) => (
              <line
                key={`lon-${x}`}
                x1={x}
                y1="0"
                x2={x}
                y2="500"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
            ))}

            {/* Clean Geometric Continental Silhouettes */}
            <g fill="#1f3257" stroke="rgba(255,255,255,0.12)" strokeWidth="1">
              {/* North America */}
              <path d="M90,95 L235,85 L295,120 L270,185 L220,225 L195,255 L165,245 L145,205 L100,165 Z" />
              {/* South America */}
              <path d="M235,270 L300,285 L340,340 L315,415 L275,465 L250,435 L235,365 L220,310 Z" />
              {/* Europe */}
              <path d="M445,85 L545,75 L575,125 L540,165 L475,175 L440,145 Z" />
              {/* Africa */}
              <path d="M445,190 L545,185 L595,245 L580,320 L535,410 L495,405 L475,330 L435,260 Z" />
              {/* Asia */}
              <path d="M565,80 L760,85 L855,140 L840,220 L765,255 L685,250 L620,220 L575,165 Z" />
              {/* Oceania */}
              <path d="M775,320 L875,325 L895,395 L830,425 L765,385 Z" />
            </g>

            {/* Interactive Verified Pins */}
            {filtered.map((entry) => {
              const cx = ((entry.mapX ?? 50.5) / 100) * 1000;
              const cy = ((entry.mapY ?? 53.5) / 100) * 500;
              const isSelected = selected?.id === entry.id;
              const color = PRESENCE_COLOR[entry.presenceType];
              return (
                <g
                  key={entry.id}
                  onClick={() => setSelectedId(entry.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${entry.country} — ${PRESENCE_LABELS[entry.presenceType]}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(entry.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r="18"
                      fill="none"
                      stroke={color}
                      strokeOpacity="0.45"
                      strokeWidth="2"
                    />
                  )}
                  <circle cx={cx} cy={cy} r={isSelected ? '8' : '6'} fill={color} />
                  <text
                    x={cx + 12}
                    y={cy + 4}
                    fill="#FFFFFF"
                    fontSize="12"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontWeight={isSelected ? '600' : '400'}
                  >
                    {entry.country}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Country Archival Record */}
        <div className="lg:col-span-4 bg-[#1a2847] border border-white/10 p-6 flex flex-col justify-between">
          {selected ? (
            <div className="space-y-4">
              <div className="text-xs font-medium text-[#E879F9]">
                {PRESENCE_LABELS[selected.presenceType]}
              </div>
              <div>
                <h3 className="font-display text-2xl font-semibold text-white">
                  {selected.country}
                </h3>
                {selected.city && (
                  <p className="text-sm text-slate-300 mt-1">{selected.city}</p>
                )}
              </div>
              {selected.yearLabel && (
                <div className="font-mono-tabular text-xs text-slate-400">
                  Record Period: {selected.yearLabel}
                </div>
              )}
              <p className="text-sm text-slate-200 leading-relaxed">{selected.summary}</p>
              {selected.verificationNote && (
                <div className="pt-4 border-t border-white/10 text-xs text-slate-400">
                  Verification: {selected.verificationNote}
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-slate-300">
              No verified entries recorded in this category yet. Authorised administrators can add
              verified international performances, branches, or outreach partnerships in the Admin CMS.
            </div>
          )}

          {/* Location Selector List */}
          {filtered.length > 1 && (
            <div className="mt-6 pt-4 border-t border-white/10 space-y-1.5">
              <div className="text-xs text-slate-400 mb-2">Verified Locations ({filtered.length})</div>
              {filtered.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    selected?.id === entry.id
                      ? 'bg-[#0A1628] text-white font-semibold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <span>{entry.country}</span>
                  <span className="text-slate-400 capitalize">{entry.presenceType}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
