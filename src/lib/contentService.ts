import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  startAfter,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, BOOTSTRAP_SUPER_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';
import {
  VERIFIED_BLOG_POSTS,
  VERIFIED_EVENTS,
  VERIFIED_GALLERY,
  VERIFIED_GLOBAL_REACH,
  VERIFIED_GUIDELINES,
  VERIFIED_LEADERSHIP,
  VERIFIED_MILESTONES,
  VERIFIED_PROGRAMMES,
  VERIFIED_RELEASES,
  VERIFIED_SITE_SETTINGS,
  VERIFIED_SOCIAL_LINKS,
  VERIFIED_TESTIMONIES,
  VERIFIED_TRACKS,
  VERIFIED_VIDEOS,
} from '../data/verifiedSeed';
import type {
  AttendanceLog,
  AuditLog,
  BlogPost,
  EventItem,
  EventRegistration,
  EventState,
  GalleryItem,
  GlobalReachEntry,
  Guideline,
  LeadershipProfile,
  MediaAsset,
  Milestone,
  MusicRelease,
  MusicTrack,
  ParticipantProfile,
  ProgrammeItem,
  SiteSettings,
  SocialLink,
  StaffRole,
  StaffRoleType,
  Testimony,
  VideoItem,
} from '../types/platform';

export function resolveEventState(evt: EventItem, now = new Date()): EventState {
  if (evt.eventState === 'archived' || evt.status === 'archived') return 'archived';
  const start = new Date(`${evt.startDate}T00:00:00`);
  const end = new Date(`${(evt.endDate || evt.startDate)}T23:59:59`);
  if (Number.isNaN(start.getTime())) return evt.eventState || 'archived';
  if (now > end) return 'completed';
  if (now >= start && now <= end) return 'ongoing';
  return 'upcoming';
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function sanitizeSafeUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/images/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

async function fetchPublicCollection<T extends { id: string }>(
  colName: string,
  fallback: T[],
  maxItems = 100,
  includeAllForAdmin = false
): Promise<T[]> {
  try {
    const colRef = collection(db, colName);
    const q = includeAllForAdmin
      ? query(colRef, limit(maxItems))
      : query(colRef, where('status', '==', 'published'), limit(maxItems));
    const snap = await getDocs(q);
    if (snap.empty) {
      return fallback;
    }
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
  } catch (err) {
    // Graceful Spark-plan / offline fallback to verified archive
    console.warn(`Using verified archive fallback for ${colName}:`, err);
    return fallback;
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'main'));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<SiteSettings, 'id'>) };
    }
    return VERIFIED_SITE_SETTINGS;
  } catch {
    return VERIFIED_SITE_SETTINGS;
  }
}

export async function fetchPublicContentBundle() {
  const [
    settings,
    leadership,
    milestones,
    globalReach,
    releases,
    tracks,
    videos,
    events,
    programmes,
    blogPosts,
    galleryItems,
    testimonies,
    guidelines,
    socialLinks,
  ] = await Promise.all([
    fetchSiteSettings(),
    fetchPublicCollection<LeadershipProfile>('leadership', VERIFIED_LEADERSHIP, 20),
    fetchPublicCollection<Milestone>('milestones', VERIFIED_MILESTONES, 50),
    fetchPublicCollection<GlobalReachEntry>('globalReach', VERIFIED_GLOBAL_REACH, 50),
    fetchPublicCollection<MusicRelease>('releases', VERIFIED_RELEASES, 60),
    fetchPublicCollection<MusicTrack>('tracks', VERIFIED_TRACKS, 200),
    fetchPublicCollection<VideoItem>('videos', VERIFIED_VIDEOS, 100),
    fetchPublicCollection<EventItem>('events', VERIFIED_EVENTS, 50),
    fetchPublicCollection<ProgrammeItem>('programmes', VERIFIED_PROGRAMMES, 30),
    fetchPublicCollection<BlogPost>('blogPosts', VERIFIED_BLOG_POSTS, 50),
    fetchPublicCollection<GalleryItem>('galleryItems', VERIFIED_GALLERY, 80),
    fetchPublicCollection<Testimony>('testimonies', VERIFIED_TESTIMONIES, 40),
    fetchPublicCollection<Guideline>('guidelines', VERIFIED_GUIDELINES, 40),
    fetchPublicCollection<SocialLink>('socialLinks', VERIFIED_SOCIAL_LINKS, 20),
  ]);

  return {
    settings,
    leadership: [...leadership].sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)),
    milestones: [...milestones].sort((a, b) => a.year - b.year),
    globalReach,
    releases: [...releases].sort((a, b) => b.year - a.year || (a.displayOrder ?? 99) - (b.displayOrder ?? 99)),
    tracks: [...tracks].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || (a.trackNumber ?? 99) - (b.trackNumber ?? 99)),
    videos: [...videos].sort((a, b) => b.year - a.year),
    events: [...events].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    programmes,
    blogPosts: [...blogPosts].sort((a, b) => b.publishDate.localeCompare(a.publishDate)),
    galleryItems: [...galleryItems].sort((a, b) => b.year - a.year),
    testimonies,
    guidelines: [...guidelines].sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)),
    socialLinks: [...socialLinks].sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)),
  };
}

export async function fetchAdminCollection<T extends { id: string }>(
  colName: string,
  maxItems = 100
): Promise<T[]> {
  try {
    const q = query(collection(db, colName), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export const STAFF_ROLE_CATALOG: Array<{
  id: StaffRoleType;
  label: string;
  scopeSummary: string;
}> = [
  { id: 'super_admin', label: 'Super Administrator', scopeSummary: 'Full platform, CMS, RBAC, and account control' },
  { id: 'leadership', label: 'MFM GTCH Leadership', scopeSummary: 'CMS, central verification, and full attendance oversight' },
  { id: 'central_management', label: 'Central GTCH Management', scopeSummary: 'CMS, regional reviews, and central check-in' },
  { id: 'regional_leader', label: 'Regional Leader', scopeSummary: 'Assigned region participants, registrations, and regional roll' },
  { id: 'group_leader', label: 'GTCH Facilitator / Group Leader', scopeSummary: 'Assigned group attendance and member history' },
  { id: 'registration_officer', label: 'Registration Officer', scopeSummary: 'Prayer City on-site arrival check-in' },
  { id: 'hostel_officer', label: 'Hostel Access Officer', scopeSummary: 'Single-profile hostel clearance lookup' },
];

export function getStaffRoleLabel(role: StaffRoleType): string {
  return STAFF_ROLE_CATALOG.find((item) => item.id === role)?.label || role;
}

export function getEffectiveRoles(staff?: StaffRole | null): StaffRoleType[] {
  if (!staff) return [];
  const merged: StaffRoleType[] = [];
  if (Array.isArray(staff.roles)) {
    for (const r of staff.roles) {
      if (r && !merged.includes(r)) merged.push(r);
    }
  }
  if (staff.role && !merged.includes(staff.role)) {
    merged.unshift(staff.role);
  }
  return merged;
}

export function hasStaffRole(staff: StaffRole | null | undefined, role: StaffRoleType): boolean {
  return getEffectiveRoles(staff).includes(role);
}

export function hasAnyStaffRole(
  staff: StaffRole | null | undefined,
  allowed: StaffRoleType[]
): boolean {
  const active = getEffectiveRoles(staff);
  return allowed.some((r) => active.includes(r));
}

export function isSuperAdminStaff(staff?: StaffRole | null): boolean {
  return hasStaffRole(staff, 'super_admin');
}

export function isCentralOrLeadershipStaff(staff?: StaffRole | null): boolean {
  return hasAnyStaffRole(staff, ['super_admin', 'leadership', 'central_management']);
}

export async function resolveCurrentStaffRole(email: string): Promise<StaffRole | null> {
  const normalized = email.trim().toLowerCase();
  if (normalized === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
    return {
      id: normalized,
      accountId: 'GTCH-STF-ADMIN',
      email: normalized,
      displayName: auth.currentUser?.displayName || 'Super Administrator',
      role: 'super_admin',
      roles: ['super_admin'],
      active: true,
      activationStatus: 'active',
      accessCodeStatus: 'none',
      lastActivityAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const snap = await getDoc(doc(db, 'staffRoles', normalized));
    if (!snap.exists()) return null;
    const data = snap.data() as Omit<StaffRole, 'id'>;
    if (!data.active) return null;
    const roles = getEffectiveRoles({ id: snap.id, ...data });
    return {
      id: snap.id,
      ...data,
      role: roles[0] || data.role,
      roles,
    };
  } catch {
    return null;
  }
}

export async function writeAuditLog(entry: {
  action: string;
  collection: string;
  documentId?: string;
  summary: string;
}): Promise<void> {
  const actorEmail = auth.currentUser?.email?.toLowerCase();
  if (!actorEmail) return;
  const id = makeSafeDocId('audit');
  const payload: Omit<AuditLog, 'id'> = {
    action: entry.action.slice(0, 120),
    collection: entry.collection.slice(0, 80),
    ...(entry.documentId ? { documentId: entry.documentId.slice(0, 128) } : {}),
    actorEmail: actorEmail.slice(0, 160),
    summary: entry.summary.slice(0, 500),
    timestamp: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'auditLogs', id), payload);
  } catch (error) {
    console.warn('Audit log write skipped:', error);
  }
}

export async function saveDocument<T extends Record<string, unknown>>(
  colName: string,
  docId: string,
  data: T,
  auditSummary: string
): Promise<void> {
  const cleanId = docId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const cleanedData: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) cleanedData[k] = v;
  }
  try {
    await setDoc(doc(db, colName, cleanId), cleanedData);
    await writeAuditLog({
      action: 'upsert',
      collection: colName,
      documentId: cleanId,
      summary: auditSummary,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${colName}/${cleanId}`);
  }
}

export async function removeDocument(
  colName: string,
  docId: string,
  auditSummary: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, colName, docId));
    await writeAuditLog({
      action: 'delete',
      collection: colName,
      documentId: docId,
      summary: auditSummary,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${colName}/${docId}`);
  }
}

// Guarded explicit user-triggered seeding for Super Admins (never runs automatically on mount)
export async function seedVerifiedArchiveToFirestore(): Promise<number> {
  let count = 0;
  const batches: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

  const stripId = <T extends { id: string }>(item: T) => {
    const { id, ...rest } = item;
    return { id, data: rest as Record<string, unknown> };
  };

  batches.push({ col: 'siteSettings', ...stripId(VERIFIED_SITE_SETTINGS) });
  VERIFIED_LEADERSHIP.forEach((x) => batches.push({ col: 'leadership', ...stripId(x) }));
  VERIFIED_MILESTONES.forEach((x) => batches.push({ col: 'milestones', ...stripId(x) }));
  VERIFIED_GLOBAL_REACH.forEach((x) => batches.push({ col: 'globalReach', ...stripId(x) }));
  VERIFIED_RELEASES.forEach((x) => batches.push({ col: 'releases', ...stripId(x) }));
  VERIFIED_TRACKS.forEach((x) => batches.push({ col: 'tracks', ...stripId(x) }));
  VERIFIED_VIDEOS.forEach((x) => batches.push({ col: 'videos', ...stripId(x) }));
  VERIFIED_EVENTS.forEach((x) => batches.push({ col: 'events', ...stripId(x) }));
  VERIFIED_PROGRAMMES.forEach((x) => batches.push({ col: 'programmes', ...stripId(x) }));
  VERIFIED_BLOG_POSTS.forEach((x) => batches.push({ col: 'blogPosts', ...stripId(x) }));
  VERIFIED_GALLERY.forEach((x) => batches.push({ col: 'galleryItems', ...stripId(x) }));
  VERIFIED_GUIDELINES.forEach((x) => batches.push({ col: 'guidelines', ...stripId(x) }));
  VERIFIED_SOCIAL_LINKS.forEach((x) => batches.push({ col: 'socialLinks', ...stripId(x) }));

  // Commit in chunks of 400 (well under Firestore 500-op batch limit)
  for (let i = 0; i < batches.length; i += 400) {
    const batch = writeBatch(db);
    const slice = batches.slice(i, i + 400);
    for (const item of slice) {
      batch.set(doc(db, item.col, item.id), item.data);
      count += 1;
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
    }
  }

  await writeAuditLog({
    action: 'seed_archive',
    collection: 'multiple',
    summary: `Migrated ${count} verified GTCH archive documents into Firestore`,
  });

  return count;
}

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchParticipantByProfileId(
  profileId: string
): Promise<ParticipantProfile | null> {
  const cleanId = profileId.trim().toUpperCase();
  if (!cleanId) return null;
  try {
    const snap = await getDoc(doc(db, 'participants', cleanId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<ParticipantProfile, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `participants/${cleanId}`);
  }
}

export async function fetchScopedParticipantsPage(
  role: StaffRole,
  options?: {
    regionFilter?: string;
    pageSize?: number;
    cursor?: QueryDocumentSnapshot<DocumentData> | null;
  }
): Promise<PaginatedResult<ParticipantProfile>> {
  const pageSize = options?.pageSize ?? 25;
  try {
    const colRef = collection(db, 'participants');
    const constraints: QueryConstraint[] = [];
    const central = isCentralOrLeadershipStaff(role);
    const regOfficer = hasStaffRole(role, 'registration_officer');
    const regional = hasStaffRole(role, 'regional_leader');
    const group = hasStaffRole(role, 'group_leader');

    if (!central && !regOfficer && regional && role.assignedRegion) {
      constraints.push(where('regionNumber', '==', role.assignedRegion));
    } else if (!central && !regOfficer && !regional && group && role.assignedGroup) {
      constraints.push(where('groupAssignment', '==', role.assignedGroup));
    } else if (options?.regionFilter && options.regionFilter !== 'all') {
      constraints.push(where('regionNumber', '==', options.regionFilter));
    }
    if (options?.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(colRef, ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ParticipantProfile, 'id'>) })),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'participants');
  }
}

export async function fetchScopedParticipants(
  role: StaffRole
): Promise<ParticipantProfile[]> {
  const page = await fetchScopedParticipantsPage(role, { pageSize: 50 });
  return page.items;
}

export async function fetchScopedRegistrations(
  role: StaffRole,
  options?: { eventId?: string; regionFilter?: string; maxItems?: number }
): Promise<EventRegistration[]> {
  try {
    const colRef = collection(db, 'eventRegistrations');
    const constraints: QueryConstraint[] = [];
    const central = isCentralOrLeadershipStaff(role);
    const regOfficer = hasStaffRole(role, 'registration_officer');
    const regional = hasStaffRole(role, 'regional_leader');
    const group = hasStaffRole(role, 'group_leader');

    if (!central && !regOfficer && regional && role.assignedRegion) {
      constraints.push(where('regionNumber', '==', role.assignedRegion));
    } else if (!central && !regOfficer && !regional && group && role.assignedGroup) {
      constraints.push(where('groupAssignment', '==', role.assignedGroup));
    } else if (options?.regionFilter && options.regionFilter !== 'all') {
      constraints.push(where('regionNumber', '==', options.regionFilter));
    }
    if (options?.eventId && options.eventId !== 'all') {
      constraints.push(where('eventId', '==', options.eventId));
    }
    constraints.push(limit(options?.maxItems ?? 100));

    const snap = await getDocs(query(colRef, ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventRegistration, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'eventRegistrations');
  }
}

export async function fetchScopedAttendanceLogs(
  role: StaffRole,
  options?: { eventId?: string; regionFilter?: string; maxItems?: number }
): Promise<AttendanceLog[]> {
  try {
    const colRef = collection(db, 'attendanceLogs');
    const constraints: QueryConstraint[] = [];
    const central = isCentralOrLeadershipStaff(role);
    const regOrHostel = hasAnyStaffRole(role, ['registration_officer', 'hostel_officer']);
    const regional = hasStaffRole(role, 'regional_leader');
    const group = hasStaffRole(role, 'group_leader');

    if (!central && !regOrHostel && regional && role.assignedRegion) {
      constraints.push(where('regionNumber', '==', role.assignedRegion));
    } else if (!central && !regOrHostel && !regional && group && role.assignedGroup) {
      constraints.push(where('groupAssignment', '==', role.assignedGroup));
    } else if (options?.regionFilter && options.regionFilter !== 'all') {
      constraints.push(where('regionNumber', '==', options.regionFilter));
    }
    if (options?.eventId && options.eventId !== 'all') {
      constraints.push(where('eventId', '==', options.eventId));
    }
    constraints.push(limit(options?.maxItems ?? 120));

    const snap = await getDocs(query(colRef, ...constraints));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceLog, 'id'>) }))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendanceLogs');
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  const logs = await fetchAdminCollection<AuditLog>('auditLogs', 80);
  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function fetchMediaAssets(): Promise<MediaAsset[]> {
  const items = await fetchAdminCollection<MediaAsset>('mediaAssets', 80);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchStaffRoles(): Promise<StaffRole[]> {
  const list = await fetchAdminCollection<StaffRole>('staffRoles', 80);
  return list.map((item) => ({
    ...item,
    roles: getEffectiveRoles(item),
  }));
}

export interface HashedStaffCredentialRecord {
  id: string;
  accountId: string;
  email: string;
  codeSalt: string;
  codeHash: string;
  oneTimeActivation: boolean;
  activated: boolean;
  revoked: boolean;
  expiresAt: string;
  issuedAt: string;
  issuedBy?: string;
}

export async function fetchStaffCredentials(): Promise<HashedStaffCredentialRecord[]> {
  return fetchAdminCollection<HashedStaffCredentialRecord>('staffCredentials', 80);
}

export function roleCanManageCms(roleOrStaff?: StaffRole | StaffRoleType | null): boolean {
  if (!roleOrStaff) return false;
  if (typeof roleOrStaff === 'string') {
    return (
      roleOrStaff === 'super_admin' ||
      roleOrStaff === 'leadership' ||
      roleOrStaff === 'central_management'
    );
  }
  return isCentralOrLeadershipStaff(roleOrStaff);
}
