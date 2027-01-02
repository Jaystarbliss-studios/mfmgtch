import type { GlobalReachEntry } from '../types/platform';

/** Verified provisional geographic coordinates for MFM International Headquarters, Onike, Yaba, Lagos, Nigeria */
export const GTCH_HQ_COORDINATES = {
  latitude: 6.5244,
  longitude: 3.3792,
  country: 'Nigeria',
  city: 'Lagos (International Headquarters — 13 Olasimbo Street, Onike, Yaba)',
} as const;

export function isValidLatitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90;
}

export function isValidLongitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180;
}

/**
 * Returns true only when an entry has verified real-world latitude and longitude.
 * Never interprets legacy mapX/mapY percentages as geographic coordinates.
 */
export function hasValidCoordinates<
  T extends Pick<GlobalReachEntry, 'latitude' | 'longitude'>
>(entry: T): entry is T & { latitude: number; longitude: number } {
  return isValidLatitude(entry.latitude) && isValidLongitude(entry.longitude);
}

export function isHeadquartersEntry(entry: GlobalReachEntry): boolean {
  if (entry.id === 'reach-nigeria-hq') return true;
  const country = entry.country.trim().toLowerCase();
  const city = (entry.city || '').toLowerCase();
  return (
    country === 'nigeria' &&
    entry.presenceType === 'branch' &&
    (city.includes('headquarters') || city.includes('lagos'))
  );
}

export function formatCoordinates(latitude: number, longitude: number): string {
  const latDir = latitude >= 0 ? 'N' : 'S';
  const lngDir = longitude >= 0 ? 'E' : 'W';
  return `${Math.abs(latitude).toFixed(2)}° ${latDir}, ${Math.abs(longitude).toFixed(2)}° ${lngDir}`;
}

export function sanitizeEvidenceUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

