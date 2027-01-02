export type ContentStatus = 'draft' | 'published' | 'archived';
export type BlogStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export type StaffRoleType =
  | 'super_admin'
  | 'leadership'
  | 'central_management'
  | 'regional_leader'
  | 'group_leader'
  | 'registration_officer'
  | 'hostel_officer';

export type StaffActivationStatus = 'pending' | 'active' | 'revoked' | 'disabled';
export type StaffAccessCodeStatus = 'none' | 'issued' | 'activated' | 'expired' | 'revoked';

export interface SiteSettings {
  id: string;
  siteName: string;
  tagline: string;
  heroHeadline?: string;
  heroSubheadline?: string;
  contactEmail?: string;
  headquartersAddress?: string;
  youtubeChannelId?: string;
  announcementActive?: boolean;
  announcementTitle?: string;
  announcementBody?: string;
  announcementUrl?: string;
  liveOverrideActive?: boolean;
  liveOverrideUrl?: string;
  liveOverrideTitle?: string;
  liveOverrideUpdatedAt?: string;
  liveOverrideUpdatedBy?: string;
  updatedAt: string;
}

export interface LeadershipProfile {
  id: string;
  name: string;
  roleTitle: string;
  department?: string;
  bio: string;
  photoUrl?: string;
  cloudinaryPublicId?: string;
  displayOrder?: number;
  status: ContentStatus;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  year: number;
  dateLabel?: string;
  title: string;
  summary: string;
  category: 'founding' | 'anniversary' | 'award' | 'programme' | 'international' | 'development';
  sourceAttribution?: string;
  imageUrl?: string;
  status: ContentStatus;
  updatedAt: string;
}

export type GlobalReachPresenceType = 'performance' | 'branch' | 'outreach' | 'training_venue';
export type CoordinatePrecision = 'venue' | 'city' | 'country';
export type VerificationStatus = 'verified' | 'pending_verification' | 'archived';

export interface GlobalReachEntry {
  id: string;
  country: string;
  isoCode?: string;
  city?: string;
  presenceType: GlobalReachPresenceType;
  yearLabel?: string;
  summary: string;
  verificationNote?: string;
  sourceAttribution?: string;
  evidenceUrl?: string;
  coordinatePrecision?: CoordinatePrecision;
  verificationStatus?: VerificationStatus;
  latitude?: number;
  longitude?: number;
  /** @deprecated Legacy schematic percentages retained only for backward compatibility */
  mapX?: number;
  /** @deprecated Legacy schematic percentages retained only for backward compatibility */
  mapY?: number;
  status: ContentStatus;
  updatedAt: string;
}

export type ReleaseType =
  | 'Album'
  | 'EP'
  | 'Single'
  | 'Live Release'
  | 'Instrumental'
  | 'Feature Track'
  | 'Medley';

export interface MusicRelease {
  id: string;
  title: string;
  releaseType: ReleaseType;
  year: number;
  yearLabel?: string;
  description?: string;
  artworkUrl?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  audiomackUrl?: string;
  soundcloudUrl?: string;
  youtubeUrl?: string;
  displayOrder?: number;
  featured?: boolean;
  status: ContentStatus;
  updatedAt: string;
}

export interface MusicTrack {
  id: string;
  releaseId?: string;
  title: string;
  album?: string;
  year?: number;
  yearLabel: string;
  trackNumber?: number;
  trackType: string;
  features?: string;
  description?: string;
  artworkUrl?: string;
  platforms?: string[];
  spotifyUrl?: string;
  appleMusicUrl?: string;
  audiomackUrl?: string;
  soundcloudUrl?: string;
  youtubeUrl?: string;
  status: ContentStatus;
  updatedAt: string;
}

export interface VideoItem {
  id: string;
  youtubeId?: string;
  youtubeUrl?: string;
  title: string;
  description?: string;
  category: string;
  programme?: string;
  round?: string;
  year: number;
  originChannel: string;
  isExternalMfmChannel?: boolean;
  thumbnailUrl?: string;
  featured?: boolean;
  status: ContentStatus;
  updatedAt: string;
}

export type EventState = 'upcoming' | 'ongoing' | 'completed' | 'archived';

export interface EventItem {
  id: string;
  title: string;
  programmeSlug?: string;
  category?: string;
  startDate: string;
  endDate?: string;
  venue: string;
  description: string;
  posterUrl?: string;
  registrationUrl?: string;
  youtubeUrl?: string;
  eventState?: EventState;
  status: ContentStatus;
  updatedAt: string;
}

export interface ProgrammeItem {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  cadence?: string;
  overview: string;
  highlights?: string[];
  imageUrl?: string;
  status: ContentStatus;
  updatedAt: string;
}

export type BlogCategory = 'testimonies' | 'events' | 'music' | 'worship' | 'announcements';

export interface BlogPost {
  id: string;
  slug?: string;
  title: string;
  category: BlogCategory;
  excerpt: string;
  content: string;
  imageUrl?: string;
  authorName?: string;
  publishDate: string;
  status: BlogStatus;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption?: string;
  imageUrl: string;
  cloudinaryPublicId?: string;
  year: number;
  dateTaken?: string;
  eventTitle?: string;
  programme?: string;
  category: string;
  status: ContentStatus;
  updatedAt: string;
}

export interface Testimony {
  id: string;
  authorName: string;
  roleOrRegion?: string;
  title: string;
  body: string;
  dateLabel?: string;
  consentConfirmed: boolean;
  status: ContentStatus;
  updatedAt: string;
}

export interface Guideline {
  id: string;
  ruleType: 'do' | 'dont';
  title: string;
  detail: string;
  displayOrder?: number;
  status: ContentStatus;
  updatedAt: string;
}

export interface SocialLink {
  id: string;
  platform: string;
  handle?: string;
  url: string;
  category: 'social' | 'streaming';
  displayOrder?: number;
  status: ContentStatus;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  title: string;
  publicId?: string;
  secureUrl: string;
  folder?: string;
  accessMode: 'public' | 'authenticated';
  uploadedBy?: string;
  createdAt: string;
}

export interface StaffRole {
  id: string;
  accountId?: string;
  email: string;
  displayName?: string;
  role: StaffRoleType;
  roles?: StaffRoleType[];
  assignedRegion?: string;
  assignedGroup?: string;
  active: boolean;
  activationStatus?: StaffActivationStatus;
  accessCodeStatus?: StaffAccessCodeStatus;
  accessCodeExpiresAt?: string;
  accessCodeIssuedAt?: string;
  lastActivityAt?: string;
  updatedAt: string;
}

export type ParticipantCategory =
  | 'Junior'
  | 'Teen'
  | 'Youth'
  | 'Adult'
  | 'Leader'
  | 'Instrumentalist';

export interface ParticipantProfile {
  id: string;
  profileId: string;
  fullName: string;
  category: ParticipantCategory;
  ageBandOrDob?: string;
  regionNumber: string;
  groupAssignment?: string;
  hostelAssignment?: string;
  passportPhotoUrl?: string;
  passportCloudinaryPublicId?: string;
  guardianConsentRecorded?: boolean;
  active: boolean;
  createdByEmail?: string;
  updatedAt: string;
}

export type RegistrationReviewStatus =
  | 'draft'
  | 'submitted'
  | 'correction_requested'
  | 'approved'
  | 'rejected';

export interface EventRegistration {
  id: string;
  participantId: string;
  participantName?: string;
  eventId: string;
  eventTitle?: string;
  regionNumber: string;
  groupAssignment?: string;
  hostelAssignment?: string;
  reviewStatus: RegistrationReviewStatus;
  reviewNotes?: string;
  submittedByEmail?: string;
  reviewedByEmail?: string;
  updatedAt: string;
}

export interface AttendanceLog {
  id: string;
  participantId: string;
  participantName?: string;
  eventId: string;
  regionNumber?: string;
  groupAssignment?: string;
  checkInType: 'central_checkin' | 'hostel_access' | 'group_attendance' | 'regional_attendance';
  verificationMethod: 'dev_biometric_adapter' | 'vendor_sdk_adapter' | 'manual_id_fallback';
  verificationResult: 'verified' | 'flagged' | 'denied';
  station: string;
  operatorEmail: string;
  recordedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  collection: string;
  documentId?: string;
  actorEmail: string;
  summary: string;
  timestamp: string;
}
