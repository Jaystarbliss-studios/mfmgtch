import React, { useMemo, useState } from 'react';
import { geoContains, geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { ExternalLink, MapPin } from 'lucide-react';
import type { CoordinatePrecision, GlobalReachEntry, GlobalReachPresenceType } from '../types/platform';
import {
  formatCoordinates,
  GTCH_HQ_COORDINATES,
  hasValidCoordinates,
  isHeadquartersEntry,
  sanitizeEvidenceUrl,
} from '../lib/geoUtils';

interface GlobalReachMapProps {
  entries: GlobalReachEntry[];
}

type FilterKey = 'all' | GlobalReachPresenceType;

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 490;
const ANTARCTICA_ISO_NUMERIC = '010';

const PRESENCE_LABELS: Record<GlobalReachPresenceType, string> = {
  branch: 'Verified Regional Branch / HQ',
  performance: 'Ministrations & Performance Destinations',
  outreach: 'Verified Outreach & Partnerships',
  training_venue: 'Training / Retreat Venue',
};

const PRESENCE_SHORT_LABELS: Record<GlobalReachPresenceType, string> = {
  branch: 'Branch / HQ',
  performance: 'Ministration',
  outreach: 'Outreach',
  training_venue: 'Training Venue',
};

const PRECISION_LABELS: Record<CoordinatePrecision, string> = {
  venue: 'Verified venue coordinates',
  city: 'City-level coordinates',
  country: 'Country-level representative point (Natural Earth)',
};

interface WorldMapGeometry {
  countries: Feature<Geometry, { name?: string }>[];
  graticulePath: string;
  projection: ReturnType<typeof geoNaturalEarth1>;
  pathGenerator: ReturnType<typeof geoPath>;
}

function buildWorldMapGeometry(): WorldMapGeometry {
  const topology = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const decoded = feature(
    topology,
    topology.objects.countries
  ) as unknown as FeatureCollection<Geometry, { name?: string }>;

  const inhabitedFeatures = decoded.features.filter(
    (item) => String(item.id ?? '') !== ANTARCTICA_ISO_NUMERIC
  );

  const inhabitedCollection: FeatureCollection<Geometry, { name?: string }> = {
    type: 'FeatureCollection',
    features: inhabitedFeatures,
  };

  const projection = geoNaturalEarth1().fitExtent(
    [
      [14, 16],
      [MAP_WIDTH - 14, MAP_HEIGHT - 16],
    ],
    inhabitedCollection
  );

  const pathGenerator = geoPath(projection);
  const graticulePath = pathGenerator(geoGraticule10()) || '';

  return {
    countries: inhabitedFeatures,
    graticulePath,
    projection,
    pathGenerator,
  };
}

const WORLD_GEOMETRY = buildWorldMapGeometry();

function buildGeodesicArcPath(
  from: [number, number],
  to: [number, number],
  projection: ReturnType<typeof geoNaturalEarth1>
): string {
  const interpolator = geoInterpolate(from, to);
  const steps = 42;
  const commands: string[] = [];

  for (let i = 0; i <= steps; i += 1) {
    const point = projection(interpolator(i / steps));
    if (!point) continue;
    const [x, y] = point;
    commands.push(`${commands.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return commands.join(' ');
}

function inferPrecision(entry: GlobalReachEntry): CoordinatePrecision {
  if (entry.coordinatePrecision) return entry.coordinatePrecision;
  if (isHeadquartersEntry(entry)) return 'venue';
  return entry.city && entry.city.trim().length > 0 ? 'city' : 'country';
}

export const GlobalReachMap: React.FC<GlobalReachMapProps> = ({ entries }) => {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Strictly display only published, verified records on the public map
  const publishedEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          entry.status === 'published' && entry.verificationStatus !== 'pending_verification'
      ),
    [entries]
  );

  const counts = useMemo(
    () => ({
      all: publishedEntries.length,
      branch: publishedEntries.filter((e) => e.presenceType === 'branch').length,
      performance: publishedEntries.filter((e) => e.presenceType === 'performance').length,
      outreach: publishedEntries.filter((e) => e.presenceType === 'outreach').length,
      training_venue: publishedEntries.filter((e) => e.presenceType === 'training_venue').length,
    }),
    [publishedEntries]
  );

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return publishedEntries;
    return publishedEntries.filter((entry) => entry.presenceType === filter);
  }, [publishedEntries, filter]);

  const mappedEntries = useMemo(
    () =>
      filteredEntries
        .filter(hasValidCoordinates)
        .map((entry) => {
          const projected = WORLD_GEOMETRY.projection([entry.longitude, entry.latitude]);
          if (!projected) return null;
          return {
            entry,
            x: projected[0],
            y: projected[1],
            isHq: isHeadquartersEntry(entry),
            precision: inferPrecision(entry),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    [filteredEntries]
  );

  const unmappedEntries = useMemo(
    () => filteredEntries.filter((entry) => !hasValidCoordinates(entry)),
    [filteredEntries]
  );

  const selectedEntry = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    return (
      filteredEntries.find((entry) => entry.id === selectedId) ||
      mappedEntries[0]?.entry ||
      filteredEntries[0]
    );
  }, [filteredEntries, mappedEntries, selectedId]);

  // Identify HQ origin for geodesic arcs only when mapped international locations exist
  const hqOrigin = useMemo<[number, number]>(() => {
    const hqRecord = publishedEntries.find(
      (entry) => isHeadquartersEntry(entry) && hasValidCoordinates(entry)
    );
    if (hqRecord && hasValidCoordinates(hqRecord)) {
      return [hqRecord.longitude, hqRecord.latitude];
    }
    return [GTCH_HQ_COORDINATES.longitude, GTCH_HQ_COORDINATES.latitude];
  }, [publishedEntries]);

  const geodesicArcs = useMemo(() => {
    return mappedEntries
      .filter((item) => !item.isHq && item.entry.presenceType !== 'training_venue')
      .map((item) => ({
        id: item.entry.id,
        path: buildGeodesicArcPath(
          hqOrigin,
          [item.entry.longitude, item.entry.latitude],
          WORLD_GEOMETRY.projection
        ),
      }))
      .filter((arc) => arc.path.length > 0);
  }, [mappedEntries, hqOrigin]);

  // Match country polygons containing documented mapped points (enables both highlighting and polygon click)
  const countryLookup = useMemo(() => {
    const countryIdToEntryId = new Map<string, string>();
    let selectedCountryId: string | null = null;

    for (const item of mappedEntries) {
      const point: [number, number] = [item.entry.longitude, item.entry.latitude];
      const match = WORLD_GEOMETRY.countries.find((country) => geoContains(country, point));
      if (match?.id !== undefined) {
        const key = String(match.id);
        if (!countryIdToEntryId.has(key) || item.isHq) {
          countryIdToEntryId.set(key, item.entry.id);
        }
        if (selectedEntry?.id === item.entry.id) {
          selectedCountryId = key;
        }
      }
    }

    return { countryIdToEntryId, selectedCountryId };
  }, [mappedEntries, selectedEntry]);

  const hasInternationalRecords = useMemo(
    () =>
      publishedEntries.some(
        (entry) => !isHeadquartersEntry(entry) && entry.presenceType !== 'training_venue'
      ),
    [publishedEntries]
  );

  const hoveredItem = useMemo(
    () => (hoveredId ? mappedEntries.find((item) => item.entry.id === hoveredId) || null : null),
    [hoveredId, mappedEntries]
  );

  const selectedEvidenceUrl = selectedEntry ? sanitizeEvidenceUrl(selectedEntry.evidenceUrl) : '';
  const selectedPrecision = selectedEntry ? inferPrecision(selectedEntry) : 'country';

  const filterTabs = useMemo(() => {
    const base: Array<{ id: FilterKey; label: string; count: number }> = [
      { id: 'all', label: 'All Locations', count: counts.all },
      { id: 'branch', label: 'Regional Branches & HQ', count: counts.branch },
      {
        id: 'performance',
        label: 'Ministrations & Performance Destinations',
        count: counts.performance,
      },
      { id: 'outreach', label: 'Outreach & Partnerships', count: counts.outreach },
    ];
    if (counts.training_venue > 0) {
      base.push({
        id: 'training_venue',
        label: 'Training / Retreat Venues',
        count: counts.training_venue,
      });
    }
    return base;
  }, [counts]);

  if (publishedEntries.length === 0) {
    return (
      <div className="bg-[#111f38] border border-white/10 p-8 text-sm text-slate-300">
        No verified ministry footprint records are published yet. Authorised administrators can add
        confirmed ministry locations and coordinates in the Admin CMS.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Restrained Editorial Footprint Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pb-6 border-b border-white/12">
        <div>
          <div className="font-display text-2xl sm:text-3xl font-semibold text-white font-mono-tabular">
            {counts.all}
          </div>
          <div className="text-xs text-slate-400 mt-1">Documented footprint locations</div>
        </div>
        <div>
          <div className="font-display text-2xl sm:text-3xl font-semibold text-white font-mono-tabular">
            {counts.branch}
          </div>
          <div className="text-xs text-slate-400 mt-1">Regional Branches & HQ</div>
        </div>
        <div>
          <div className="font-display text-2xl sm:text-3xl font-semibold text-[#E879F9] font-mono-tabular">
            {counts.performance}
          </div>
          <div className="text-xs text-slate-400 mt-1">Ministrations & Performance Destinations</div>
        </div>
        <div>
          <div className="font-display text-2xl sm:text-3xl font-semibold text-white font-mono-tabular">
            {counts.outreach}
          </div>
          <div className="text-xs text-slate-400 mt-1">Verified Outreach & Partnerships</div>
        </div>
      </div>

      {/* Classification Filter Bar + Distinct Marker Legend */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-white/12">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Filter verified ministry footprint"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border ${
                  active
                    ? 'bg-[#D946EF] border-[#D946EF] text-white'
                    : 'bg-[#1a2847] border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`ml-2 font-mono text-[11px] ${active ? 'text-white/90' : 'text-slate-400'}`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Distinct Shape Legend (Venue/City vs Country-level) */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D946EF] ring-2 ring-[#D946EF]/35 inline-block" />
            <span>HQ / Branch</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#E879F9] rotate-45 inline-block" />
            <span>City Ministration</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 border-2 border-[#E879F9] bg-[#0E1A30] rotate-45 inline-block" />
            <span>Country-Level Ministration</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#F8FAFC] bg-[#0E1A30] inline-block" />
            <span>Outreach</span>
          </span>
        </div>
      </div>

      {/* Map Canvas + Archival Record Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Natural Earth World Map */}
        <div className="lg:col-span-8 bg-[#0E1A30] border border-white/10 flex flex-col justify-between overflow-hidden">
          <div className="relative p-2 sm:p-4">
            <svg
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Geographically accurate world map displaying verified MFM Guitar Choir locations"
            >
              <defs>
                <radialGradient id="gtch-hq-halo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#D946EF" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#D946EF" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Subtle Geodesic Graticule */}
              <path
                d={WORLD_GEOMETRY.graticulePath}
                fill="none"
                stroke="rgba(248, 250, 252, 0.05)"
                strokeWidth="0.7"
              />

              {/* Real Natural Earth 1:110m Country Outlines */}
              <g>
                {WORLD_GEOMETRY.countries.map((country, idx) => {
                  const idKey = country.id !== undefined ? String(country.id) : `c-${idx}`;
                  const linkedEntryId = countryLookup.countryIdToEntryId.get(idKey);
                  const isSelectedCountry = countryLookup.selectedCountryId === idKey;
                  const isActiveCountry = Boolean(linkedEntryId);
                  const d = WORLD_GEOMETRY.pathGenerator(country);
                  if (!d) return null;

                  return (
                    <path
                      key={idKey}
                      d={d}
                      onClick={linkedEntryId ? () => setSelectedId(linkedEntryId) : undefined}
                      className={linkedEntryId ? 'cursor-pointer transition-colors' : undefined}
                      fill={
                        isSelectedCountry
                          ? '#2B4573'
                          : isActiveCountry
                            ? '#233960'
                            : '#172742'
                      }
                      stroke={
                        isSelectedCountry
                          ? 'rgba(232, 121, 249, 0.6)'
                          : isActiveCountry
                            ? 'rgba(232, 121, 249, 0.28)'
                            : 'rgba(248, 250, 252, 0.14)'
                      }
                      strokeWidth={isSelectedCountry ? 1 : isActiveCountry ? 0.75 : 0.55}
                    />
                  );
                })}
              </g>

              {/* Documented Ministry Connections from Lagos HQ (illustrative great-circle arcs, not flight paths) */}
              {geodesicArcs.length > 0 && (
                <g fill="none" strokeLinecap="round">
                  {geodesicArcs.map((arc) => {
                    const emphasized = selectedEntry?.id === arc.id || hoveredId === arc.id;
                    return (
                      <path
                        key={`arc-${arc.id}`}
                        d={arc.path}
                        stroke={emphasized ? '#E879F9' : '#D946EF'}
                        strokeOpacity={emphasized ? 0.85 : 0.34}
                        strokeWidth={emphasized ? 1.8 : 1.05}
                        strokeDasharray={emphasized ? undefined : '3 4'}
                      />
                    );
                  })}
                </g>
              )}

              {/* Documented Location Markers */}
              {mappedEntries.map(({ entry, x, y, isHq, precision }) => {
                const isSelected = selectedEntry?.id === entry.id;
                const isHovered = hoveredId === entry.id;
                const active = isSelected || isHovered;
                const labelOnLeft = x > MAP_WIDTH * 0.76;

                return (
                  <g
                    key={entry.id}
                    transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                    onClick={() => setSelectedId(entry.id)}
                    onMouseEnter={() => setHoveredId(entry.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === entry.id ? null : prev))}
                    onFocus={() => setHoveredId(entry.id)}
                    onBlur={() => setHoveredId((prev) => (prev === entry.id ? null : prev))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(entry.id);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${entry.country}${entry.city ? `, ${entry.city}` : ''} — ${PRESENCE_LABELS[entry.presenceType]} (${precision}-level)`}
                    aria-pressed={isSelected}
                    className="cursor-pointer outline-none"
                  >
                    {/* Generous accessible hit target */}
                    <circle r="13" fill="transparent" />

                    {/* HQ Soft Halo */}
                    {isHq && <circle r={active ? 22 : 17} fill="url(#gtch-hq-halo)" />}

                    {/* Selection focus ring */}
                    {active && (
                      <circle
                        r={isHq ? 12.5 : 10.5}
                        fill="none"
                        stroke={entry.presenceType === 'outreach' ? '#F8FAFC' : '#E879F9'}
                        strokeOpacity="0.78"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Distinct Marker Geometry by Classification & Precision */}
                    {entry.presenceType === 'branch' && (
                      <>
                        <circle
                          r={isHq ? 6 : 5}
                          fill="#D946EF"
                          stroke="#0A1628"
                          strokeWidth="1.8"
                        />
                        {isHq && <circle r="2" fill="#F8FAFC" />}
                      </>
                    )}

                    {entry.presenceType === 'performance' &&
                      (precision === 'country' ? (
                        <rect
                          x="-4.3"
                          y="-4.3"
                          width="8.6"
                          height="8.6"
                          transform="rotate(45)"
                          fill="#0E1A30"
                          stroke="#E879F9"
                          strokeWidth="2"
                        />
                      ) : (
                        <rect
                          x="-4.5"
                          y="-4.5"
                          width="9"
                          height="9"
                          transform="rotate(45)"
                          fill="#E879F9"
                          stroke="#0A1628"
                          strokeWidth="1.5"
                        />
                      ))}

                    {entry.presenceType === 'outreach' && (
                      <circle
                        r="4.8"
                        fill="#0E1A30"
                        stroke="#F8FAFC"
                        strokeWidth="2.1"
                      />
                    )}

                    {entry.presenceType === 'training_venue' && (
                      <rect
                        x="-4.5"
                        y="-4.5"
                        width="9"
                        height="9"
                        fill="#F8FAFC"
                        stroke="#0A1628"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Crisp Label for HQ or Currently Selected Marker */}
                    {(isHq || isSelected) && (
                      <text
                        x={labelOnLeft ? -12 : 12}
                        y={isHq ? -10 : 4}
                        textAnchor={labelOnLeft ? 'end' : 'start'}
                        fill="#F8FAFC"
                        fontSize="11"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight={isSelected ? '600' : '500'}
                        paintOrder="stroke"
                        stroke="#0E1A30"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                      >
                        {isHq
                          ? 'Lagos, Nigeria (HQ)'
                          : entry.city
                            ? `${entry.city}, ${entry.country}`
                            : entry.country}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Hover / Focus Tooltip inside SVG bounds */}
              {hoveredItem &&
                (() => {
                  const boxWidth = 236;
                  const boxHeight = 56;
                  const rawX = hoveredItem.x + 15;
                  const tx =
                    rawX + boxWidth > MAP_WIDTH - 10
                      ? Math.max(10, hoveredItem.x - boxWidth - 15)
                      : rawX;
                  const ty =
                    hoveredItem.y - boxHeight - 10 < 10
                      ? Math.min(MAP_HEIGHT - boxHeight - 10, hoveredItem.y + 15)
                      : hoveredItem.y - boxHeight - 10;

                  const subline =
                    hoveredItem.precision === 'country'
                      ? 'Country-level representative point'
                      : hoveredItem.entry.city
                        ? hoveredItem.entry.city.slice(0, 36) +
                          (hoveredItem.entry.city.length > 36 ? '…' : '')
                        : PRESENCE_SHORT_LABELS[hoveredItem.entry.presenceType];

                  return (
                    <g
                      transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`}
                      className="pointer-events-none"
                    >
                      <rect
                        width={boxWidth}
                        height={boxHeight}
                        fill="#0A1628"
                        fillOpacity="0.96"
                        stroke="rgba(232, 121, 249, 0.5)"
                        strokeWidth="1"
                      />
                      <text
                        x="11"
                        y="21"
                        fill="#F8FAFC"
                        fontSize="11.5"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight="600"
                      >
                        {hoveredItem.entry.country}
                        {hoveredItem.entry.isoCode ? ` (${hoveredItem.entry.isoCode})` : ''}
                      </text>
                      <text
                        x="11"
                        y="39"
                        fill="#CBD5E1"
                        fontSize="10"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {subline}
                      </text>
                    </g>
                  );
                })()}
            </svg>
          </div>

          {/* Map Footer Strip */}
          <div className="px-4 sm:px-5 py-3 border-t border-white/10 bg-[#0A1628]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {!hasInternationalRecords
                ? 'International Headquarters in Lagos is currently the primary documented location. Verified international branches, ministrations, and outreach records appear automatically as confirmed.'
                : `Arcs illustrate documented ministry connections from Lagos HQ rather than travel routes.${
                    unmappedEntries.length > 0
                      ? ` ${unmappedEntries.length} additional record awaiting coordinates.`
                      : ''
                  }`}
            </span>
            <span className="font-mono text-[11px] text-slate-500 shrink-0">
              Natural Earth 1:110m
            </span>
          </div>
        </div>

        {/* Selected Location Archival Record + Location Selector */}
        <div className="lg:col-span-4 bg-[#1a2847] border border-white/10 p-6 flex flex-col justify-between gap-6">
          {selectedEntry ? (
            <div className="space-y-4">
              <div className="text-xs font-medium text-[#E879F9]">
                {PRESENCE_LABELS[selectedEntry.presenceType]}
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-2xl font-semibold text-white">
                    {selectedEntry.country}
                  </h3>
                  {selectedEntry.isoCode && (
                    <span className="font-mono text-xs text-slate-400">
                      {selectedEntry.isoCode}
                    </span>
                  )}
                </div>
                {selectedEntry.city ? (
                  <p className="text-sm text-slate-300 mt-1">{selectedEntry.city}</p>
                ) : selectedPrecision === 'country' ? (
                  <p className="text-xs text-slate-300 mt-1">
                    Country-level location; specific city not identified in the available source.
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5 text-xs text-slate-400">
                {selectedEntry.yearLabel && (
                  <div className="leading-relaxed">
                    <span className="text-slate-300 font-medium">Activity Period:</span>{' '}
                    {selectedEntry.yearLabel}
                  </div>
                )}
                {hasValidCoordinates(selectedEntry) ? (
                  <div className="space-y-0.5 pt-1">
                    <div className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-[#E879F9] shrink-0" />
                      <span>
                        {formatCoordinates(selectedEntry.latitude, selectedEntry.longitude)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 pl-5">
                      {PRECISION_LABELS[selectedPrecision]}
                    </div>
                  </div>
                ) : (
                  <div className="font-mono text-slate-400">
                    Map Coordinates: Not yet mapped
                  </div>
                )}
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">{selectedEntry.summary}</p>

              {(selectedEntry.verificationNote ||
                selectedEntry.sourceAttribution ||
                selectedEvidenceUrl) && (
                <div className="pt-4 border-t border-white/10 space-y-2 text-xs text-slate-400">
                  {selectedEntry.verificationNote && (
                    <div>
                      <span className="text-slate-300 font-medium">Verification:</span>{' '}
                      {selectedEntry.verificationNote}
                    </div>
                  )}
                  {selectedEntry.sourceAttribution && (
                    <div>
                      <span className="text-slate-300 font-medium">Source:</span>{' '}
                      {selectedEntry.sourceAttribution}
                    </div>
                  )}
                  {selectedEvidenceUrl && (
                    <a
                      href={selectedEvidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#E879F9] hover:text-white transition-colors font-medium pt-0.5"
                    >
                      <span>View documented record</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-slate-300 leading-relaxed">
              No verified locations are currently published under this classification. Authorised
              administrators can publish confirmed records through the Admin CMS once activity
              and source evidence are verified.
            </div>
          )}

          {/* Selectable Documented Locations List */}
          {filteredEntries.length > 0 && (
            <div className="pt-4 border-t border-white/10 space-y-1.5">
              <div className="text-xs text-slate-400 mb-2">
                Documented Locations ({filteredEntries.length})
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                {filteredEntries.map((entry) => {
                  const active = selectedEntry?.id === entry.id;
                  const mapped = hasValidCoordinates(entry);
                  const precision = inferPrecision(entry);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                      className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 border ${
                        active
                          ? 'bg-[#0A1628] border-[#D946EF]/60 text-white font-semibold'
                          : 'bg-transparent border-transparent text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate">
                        {entry.country}
                        {entry.city ? ` · ${entry.city.split('(')[0].trim()}` : ''}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {!mapped
                          ? 'Not yet mapped'
                          : precision === 'country'
                            ? 'Country-level'
                            : precision === 'city'
                              ? 'City-level'
                              : PRESENCE_SHORT_LABELS[entry.presenceType]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
