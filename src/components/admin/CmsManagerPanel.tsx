import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  fetchAdminCollection,
  fetchAuditLogs,
  fetchMediaAssets,
  makeSafeDocId,
  removeDocument,
  saveDocument,
  seedVerifiedArchiveToFirestore,
} from '../../lib/contentService';
import { uploadImageViaSignedEndpoint } from '../../lib/cloudinary';
import {
  formatCoordinates,
  hasValidCoordinates,
  isValidLatitude,
  isValidLongitude,
  sanitizeEvidenceUrl,
} from '../../lib/geoUtils';
import { usePlatform } from '../../context/PlatformContext';
import type {
  AuditLog,
  BlogCategory,
  BlogPost,
  BlogStatus,
  ContentStatus,
  CoordinatePrecision,
  EventItem,
  GalleryItem,
  GlobalReachEntry,
  GlobalReachPresenceType,
  Guideline,
  LeadershipProfile,
  MediaAsset,
  Milestone,
  MusicRelease,
  MusicTrack,
  ProgrammeItem,
  ReleaseType,
  SiteSettings,
  SocialLink,
  Testimony,
  VerificationStatus,
  VideoItem,
} from '../../types/platform';

export type CmsSection =
  | 'overview'
  | 'settings'
  | 'leadership'
  | 'milestones'
  | 'globalReach'
  | 'music'
  | 'videos'
  | 'events'
  | 'blog'
  | 'gallery'
  | 'testimonies'
  | 'guidelines'
  | 'social'
  | 'media'
  | 'audit';

interface CmsManagerPanelProps {
  section: CmsSection;
  isSuperAdmin: boolean;
}

const VIDEO_CATEGORIES = [
  'Featured Performances',
  'Live Ministration',
  'Concerts',
  'New Song Challenge',
  'National Guitar Training',
  'Retreats',
  'Anniversary Celebrations',
  'Music Videos',
  'Instrumental Performances',
  'Documentaries',
  'Behind the Scenes',
  'International Activities',
];

export const CmsManagerPanel: React.FC<CmsManagerPanelProps> = ({ section, isSuperAdmin }) => {
  const { settings, refreshContent, user, staffSessionToken } = usePlatform();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Admin collection state
  const [records, setRecords] = useState<any[]>([]);
  const [tracksList, setTracksList] = useState<MusicTrack[]>([]);
  const [programmesList, setProgrammesList] = useState<ProgrammeItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(settings);

  // Live broadcast manual override + auto detection status
  const [liveOverrideUrl, setLiveOverrideUrl] = useState(settings.liveOverrideUrl || '');
  const [liveOverrideTitle, setLiveOverrideTitle] = useState(settings.liveOverrideTitle || '');
  const [autoLiveCheck, setAutoLiveCheck] = useState<{
    checking: boolean;
    isLive: boolean;
    title?: string;
    videoId?: string;
    source?: string;
    checkedAt?: string;
  }>({ checking: false, isLive: false });

  // Generic item editors
  const [leaderForm, setLeaderForm] = useState<Partial<LeadershipProfile>>({
    name: '',
    roleTitle: '',
    department: 'MFM Music Ministry Department',
    bio: '',
    photoUrl: '/images/dr-joseph-olubukola.webp',
    displayOrder: 1,
    status: 'published',
  });

  const [milestoneForm, setMilestoneForm] = useState<Partial<Milestone>>({
    year: new Date().getFullYear(),
    dateLabel: '',
    title: '',
    summary: '',
    category: 'development',
    sourceAttribution: '',
    imageUrl: '',
    status: 'published',
  });

  const [reachForm, setReachForm] = useState<Partial<GlobalReachEntry>>({
    country: '',
    isoCode: '',
    city: '',
    presenceType: 'performance',
    yearLabel: '',
    summary: '',
    verificationNote: '',
    sourceAttribution: '',
    evidenceUrl: '',
    coordinatePrecision: 'country',
    verificationStatus: 'verified',
    status: 'published',
  });
  const [reachLatInput, setReachLatInput] = useState('');
  const [reachLngInput, setReachLngInput] = useState('');

  const [releaseForm, setReleaseForm] = useState<Partial<MusicRelease>>({
    title: '',
    releaseType: 'Single',
    year: new Date().getFullYear(),
    yearLabel: String(new Date().getFullYear()),
    description: '',
    artworkUrl: '/images/gtch-choir-ensemble.webp',
    spotifyUrl: '',
    appleMusicUrl: '',
    audiomackUrl: '',
    soundcloudUrl: '',
    youtubeUrl: '',
    featured: false,
    status: 'published',
  });

  const [trackForm, setTrackForm] = useState<Partial<MusicTrack>>({
    releaseId: '',
    title: '',
    album: '',
    year: new Date().getFullYear(),
    yearLabel: String(new Date().getFullYear()),
    trackNumber: 1,
    trackType: 'Single',
    features: '',
    description: '',
    spotifyUrl: '',
    appleMusicUrl: '',
    youtubeUrl: '',
    status: 'published',
  });

  const [videoForm, setVideoForm] = useState<Partial<VideoItem>>({
    youtubeUrl: '',
    title: '',
    description: '',
    category: 'Featured Performances',
    programme: '',
    round: '',
    year: new Date().getFullYear(),
    originChannel: 'MFM Guitar Choir',
    isExternalMfmChannel: false,
    featured: false,
    status: 'published',
  });

  const [eventForm, setEventForm] = useState<Partial<EventItem>>({
    title: '',
    programmeSlug: '',
    category: 'Special Programme',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    venue: 'MFM International Headquarters, Lagos',
    description: '',
    posterUrl: '',
    registrationUrl: '',
    youtubeUrl: '',
    eventState: 'upcoming',
    status: 'published',
  });

  const [blogForm, setBlogForm] = useState<Partial<BlogPost>>({
    title: '',
    category: 'announcements',
    excerpt: '',
    content: '',
    imageUrl: '/images/gtch-choir-ensemble.webp',
    authorName: 'MFM Guitar Choir Editorial',
    publishDate: new Date().toISOString().slice(0, 10),
    status: 'published',
  });

  const [galleryForm, setGalleryForm] = useState<Partial<GalleryItem>>({
    title: '',
    caption: '',
    imageUrl: '',
    year: new Date().getFullYear(),
    dateTaken: new Date().toISOString().slice(0, 10),
    eventTitle: '',
    programme: 'Live Ministration',
    category: 'Live Ministration',
    status: 'published',
  });

  const [testimonyForm, setTestimonyForm] = useState<Partial<Testimony>>({
    authorName: '',
    roleOrRegion: '',
    title: '',
    body: '',
    dateLabel: new Date().toISOString().slice(0, 10),
    consentConfirmed: false,
    status: 'draft',
  });

  const [guidelineForm, setGuidelineForm] = useState<Partial<Guideline>>({
    ruleType: 'do',
    title: '',
    detail: '',
    displayOrder: 1,
    status: 'published',
  });

  const [socialForm, setSocialForm] = useState<Partial<SocialLink>>({
    platform: '',
    handle: '',
    url: '',
    category: 'social',
    displayOrder: 1,
    status: 'published',
  });

  const [uploadFolder, setUploadFolder] = useState('mfmgtch/public');
  const [uploadAccess, setUploadAccess] = useState<'public' | 'authenticated'>('public');

  useEffect(() => {
    setSettingsForm(settings);
    setLiveOverrideUrl(settings.liveOverrideUrl || '');
    setLiveOverrideTitle(settings.liveOverrideTitle || '');
  }, [settings]);

  const checkAutoLiveStatus = async (forceRefresh = false) => {
    setAutoLiveCheck((prev) => ({ ...prev, checking: true }));
    try {
      const channelId = settings.youtubeChannelId || 'UCfzWfVg-545uhAlmGNMFmQQ';
      const url = new URL('/api/youtube-videos', window.location.origin);
      url.searchParams.set('mode', 'live');
      url.searchParams.set('channelId', channelId);
      if (forceRefresh) url.searchParams.set('refresh', '1');
      const res = await fetch(url.toString());
      if (res.ok) {
        const data = await res.json();
        setAutoLiveCheck({
          checking: false,
          isLive: Boolean(data?.isLive),
          title: data?.broadcast?.title,
          videoId: data?.broadcast?.videoId,
          source: data?.source,
          checkedAt: data?.checkedAt,
        });
        return;
      }
    } catch {
      // Ignore probe failure
    }
    setAutoLiveCheck((prev) => ({ ...prev, checking: false }));
  };

  const saveLiveOverride = async (
    nextActive: boolean,
    nextUrl: string,
    nextTitle: string,
    summary: string
  ) => {
    if (nextActive) {
      const ytId = extractYouTubeVideoId(nextUrl.trim());
      if (!ytId) {
        showMessage('error', 'Enter a valid YouTube Live URL or 11-character video ID.');
        return;
      }
      nextUrl = `https://www.youtube.com/watch?v=${ytId}`;
    }
    setBusy(true);
    try {
      const { id: _id, ...rest } = settings;
      await saveDocument(
        'siteSettings',
        'main',
        {
          ...rest,
          liveOverrideActive: nextActive,
          liveOverrideUrl: nextUrl.trim(),
          liveOverrideTitle: nextTitle.trim(),
          liveOverrideUpdatedAt: new Date().toISOString(),
          liveOverrideUpdatedBy: user?.email?.toLowerCase() || 'staff',
          updatedAt: new Date().toISOString(),
        },
        summary
      );
      await refreshContent();
      showMessage('success', summary);
    } catch (err) {
      showMessage('error', err instanceof Error ? err.message : 'Unable to update live broadcast.');
    } finally {
      setBusy(false);
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  const loadSectionData = async () => {
    setBusy(true);
    try {
      switch (section) {
        case 'leadership':
          setRecords(await fetchAdminCollection<LeadershipProfile>('leadership'));
          break;
        case 'milestones':
          setRecords(await fetchAdminCollection<Milestone>('milestones'));
          break;
        case 'globalReach':
          setRecords(await fetchAdminCollection<GlobalReachEntry>('globalReach'));
          break;
        case 'music':
          setRecords(await fetchAdminCollection<MusicRelease>('releases'));
          setTracksList(await fetchAdminCollection<MusicTrack>('tracks', 150));
          break;
        case 'videos':
          setRecords(await fetchAdminCollection<VideoItem>('videos'));
          void checkAutoLiveStatus(false);
          break;
        case 'events':
          setRecords(await fetchAdminCollection<EventItem>('events'));
          setProgrammesList(await fetchAdminCollection<ProgrammeItem>('programmes'));
          break;
        case 'blog':
          setRecords(await fetchAdminCollection<BlogPost>('blogPosts'));
          break;
        case 'gallery':
          setRecords(await fetchAdminCollection<GalleryItem>('galleryItems'));
          break;
        case 'testimonies':
          setRecords(await fetchAdminCollection<Testimony>('testimonies'));
          break;
        case 'guidelines':
          setRecords(await fetchAdminCollection<Guideline>('guidelines'));
          break;
        case 'social':
          setRecords(await fetchAdminCollection<SocialLink>('socialLinks'));
          break;
        case 'media':
          setMediaAssets(await fetchMediaAssets());
          break;
        case 'audit':
        case 'overview':
          setAuditLogs(await fetchAuditLogs());
          break;
        default:
          break;
      }
    } catch (err) {
      showMessage('error', err instanceof Error ? err.message : 'Unable to load records.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadSectionData();
  }, [section]);

  const handleSeedArchive = async () => {
    setBusy(true);
    try {
      const count = await seedVerifiedArchiveToFirestore();
      await refreshContent();
      await loadSectionData();
      showMessage('success', `Successfully migrated ${count} verified GTCH records into Firestore.`);
    } catch (err) {
      showMessage('error', err instanceof Error ? err.message : 'Migration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (col: string, id: string, label: string) => {
    setBusy(true);
    try {
      await removeDocument(col, id, `Deleted ${label} (${id})`);
      setConfirmDeleteKey(null);
      await loadSectionData();
      await refreshContent();
      showMessage('success', `${label} removed.`);
    } catch (err) {
      showMessage('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloudinaryUpload = async (
    file: File | undefined,
    onUrlReady: (url: string, publicId: string) => void,
    folder = 'mfmgtch/public',
    accessMode: 'public' | 'authenticated' = 'public'
  ) => {
    if (!file) return;
    setBusy(true);
    try {
      const result = await uploadImageViaSignedEndpoint(
        file,
        folder,
        accessMode,
        staffSessionToken
      );
      const assetId = makeSafeDocId('media');
      await saveDocument(
        'mediaAssets',
        assetId,
        {
          title: file.name.slice(0, 180),
          publicId: result.publicId,
          secureUrl: result.secureUrl,
          folder: result.folder,
          accessMode: result.accessMode,
          uploadedBy: user?.email?.toLowerCase() || 'admin',
          createdAt: new Date().toISOString(),
        },
        `Uploaded Cloudinary asset ${file.name}`
      );
      onUrlReady(result.secureUrl, result.publicId);
      showMessage('success', `Uploaded ${file.name} securely via Cloudinary.`);
      if (section === 'media') await loadSectionData();
    } catch (err) {
      showMessage('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const renderDeleteButton = (col: string, id: string, label: string) => {
    const key = `${col}:${id}`;
    if (confirmDeleteKey === key) {
      return (
        <span className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleDelete(col, id, label)}
            className="px-2.5 py-1 bg-red-600 text-white text-xs font-semibold cursor-pointer"
          >
            Confirm
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteKey(null)}
            className="px-2 py-1 border border-[#0A1628]/20 text-xs text-slate-600 cursor-pointer"
          >
            Cancel
          </button>
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setConfirmDeleteKey(key)}
        aria-label={`Delete ${label}`}
        className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    );
  };

  const inputClass =
    'w-full px-3 py-2 bg-white border border-[#0A1628]/15 text-sm text-[#0A1628] focus:border-[#D946EF] focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-[#0A1628] mb-1';

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 text-sm border flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#0A1628]/10 p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Platform Content &amp; Firestore Migration
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              Your public website displays the verified MFM Guitar Choir repository archive by
              default and switches seamlessly to live Firestore documents as soon as records exist.
              Use the button below once to seed all 52 verified songs, releases, milestones,
              leadership, programmes, gallery photographs, and guidelines into Firestore.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSeedArchive}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#1a2847] disabled:opacity-50 cursor-pointer"
                >
                  <Database className="w-4 h-4 text-[#E879F9]" />
                  <span>{busy ? 'Syncing Archive...' : 'Seed Verified Archive to Firestore'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await refreshContent();
                  await loadSectionData();
                  showMessage('success', 'Public content cache refreshed.');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#0A1628]/15 text-sm font-medium text-[#0A1628] hover:border-[#D946EF] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh Live Cache</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#0A1628]/10 p-6">
            <h3 className="font-display text-lg font-semibold text-[#0A1628] mb-4">
              Recent Administrative Activity
            </h3>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500">No Firestore mutations recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#0A1628]/8 text-sm">
                {auditLogs.slice(0, 8).map((log) => (
                  <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <span className="font-semibold text-[#0A1628]">{log.summary}</span>
                      <span className="text-xs text-slate-500 ml-2">
                        {log.collection} · {log.actorEmail}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-xs text-slate-400">
                      {log.timestamp.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SITE SETTINGS */}
      {section === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const { id: _id, ...rest } = settingsForm;
              await saveDocument(
                'siteSettings',
                'main',
                { ...rest, updatedAt: new Date().toISOString() },
                'Updated website settings & announcement banner'
              );
              await refreshContent();
              showMessage('success', 'Site settings saved to Firestore.');
            } catch (err) {
              showMessage('error', err instanceof Error ? err.message : 'Save failed.');
            } finally {
              setBusy(false);
            }
          }}
          className="bg-white border border-[#0A1628]/10 p-6 space-y-5"
        >
          <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
            Website Settings &amp; Homepage Content
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Site Name</label>
              <input
                className={inputClass}
                value={settingsForm.siteName}
                onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Tagline</label>
              <input
                className={inputClass}
                value={settingsForm.tagline}
                onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                required
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Primary Hero Headline</label>
              <input
                className={inputClass}
                value={settingsForm.heroHeadline || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, heroHeadline: e.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Primary Hero Introduction</label>
              <textarea
                rows={2}
                className={inputClass}
                value={settingsForm.heroSubheadline || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, heroSubheadline: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelClass}>Contact Email</label>
              <input
                type="email"
                className={inputClass}
                value={settingsForm.contactEmail || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Verified YouTube Channel ID</label>
              <input
                className={inputClass}
                value={settingsForm.youtubeChannelId || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, youtubeChannelId: e.target.value })
                }
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Headquarters Address</label>
              <input
                className={inputClass}
                value={settingsForm.headquartersAddress || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, headquartersAddress: e.target.value })
                }
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#0A1628]/10 space-y-4">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-[#0A1628]">
              <input
                type="checkbox"
                checked={Boolean(settingsForm.announcementActive)}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, announcementActive: e.target.checked })
                }
              />
              <span>Show Homepage Announcement Strip</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Announcement Title</label>
                <input
                  className={inputClass}
                  value={settingsForm.announcementTitle || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, announcementTitle: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Announcement Link URL</label>
                <input
                  type="url"
                  className={inputClass}
                  value={settingsForm.announcementUrl || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, announcementUrl: e.target.value })
                  }
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Announcement Details</label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={settingsForm.announcementBody || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, announcementBody: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] cursor-pointer"
          >
            Save Website Settings
          </button>
        </form>
      )}

      {/* LEADERSHIP */}
      {section === 'leadership' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = leaderForm.id || makeSafeDocId('leader');
                await saveDocument(
                  'leadership',
                  id,
                  {
                    name: leaderForm.name,
                    roleTitle: leaderForm.roleTitle,
                    department: leaderForm.department || '',
                    bio: leaderForm.bio,
                    photoUrl: leaderForm.photoUrl || '',
                    displayOrder: Number(leaderForm.displayOrder) || 1,
                    status: (leaderForm.status as ContentStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved leadership profile: ${leaderForm.name}`
                );
                setLeaderForm({
                  name: '',
                  roleTitle: '',
                  department: 'MFM Music Ministry Department',
                  bio: '',
                  photoUrl: '',
                  displayOrder: records.length + 1,
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Leadership profile saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Add / Update Leadership Profile
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Full Name *</label>
                <input
                  required
                  className={inputClass}
                  value={leaderForm.name || ''}
                  onChange={(e) => setLeaderForm({ ...leaderForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Official Role / Title *</label>
                <input
                  required
                  className={inputClass}
                  value={leaderForm.roleTitle || ''}
                  onChange={(e) => setLeaderForm({ ...leaderForm, roleTitle: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Department</label>
                <input
                  className={inputClass}
                  value={leaderForm.department || ''}
                  onChange={(e) => setLeaderForm({ ...leaderForm, department: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Photo URL (or Cloudinary Upload)</label>
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    value={leaderForm.photoUrl || ''}
                    onChange={(e) => setLeaderForm({ ...leaderForm, photoUrl: e.target.value })}
                  />
                  <label className="px-3 py-2 bg-[#0A1628] text-white text-xs font-medium cursor-pointer flex items-center shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleCloudinaryUpload(
                          e.target.files?.[0],
                          (url) => setLeaderForm((f) => ({ ...f, photoUrl: url })),
                          'mfmgtch/leadership'
                        )
                      }
                    />
                  </label>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Biography *</label>
                <textarea
                  required
                  rows={3}
                  className={inputClass}
                  value={leaderForm.bio || ''}
                  onChange={(e) => setLeaderForm({ ...leaderForm, bio: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Save Profile
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((item: LeadershipProfile) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{item.name}</div>
                  <div className="text-xs text-slate-500">
                    {item.roleTitle} · {item.status}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setLeaderForm(item)}
                    className="text-xs font-semibold text-[#0A1628] hover:text-[#D946EF] cursor-pointer"
                  >
                    Edit
                  </button>
                  {renderDeleteButton('leadership', item.id, item.name)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MILESTONES */}
      {section === 'milestones' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = milestoneForm.id || makeSafeDocId('milestone');
                await saveDocument(
                  'milestones',
                  id,
                  {
                    year: Number(milestoneForm.year),
                    dateLabel: milestoneForm.dateLabel || String(milestoneForm.year),
                    title: milestoneForm.title,
                    summary: milestoneForm.summary,
                    category: milestoneForm.category || 'development',
                    sourceAttribution: milestoneForm.sourceAttribution || '',
                    imageUrl: milestoneForm.imageUrl || '',
                    status: (milestoneForm.status as ContentStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved milestone ${milestoneForm.year}: ${milestoneForm.title}`
                );
                setMilestoneForm({
                  year: new Date().getFullYear(),
                  dateLabel: '',
                  title: '',
                  summary: '',
                  category: 'development',
                  sourceAttribution: '',
                  imageUrl: '',
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Historical milestone saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Add / Edit Historical Milestone
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Year *</label>
                <input
                  type="number"
                  required
                  className={inputClass}
                  value={milestoneForm.year || ''}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, year: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className={labelClass}>Date Label</label>
                <input
                  className={inputClass}
                  placeholder="September 3, 2006"
                  value={milestoneForm.dateLabel || ''}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, dateLabel: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Category</label>
                <select
                  className={inputClass}
                  value={milestoneForm.category || 'development'}
                  onChange={(e) =>
                    setMilestoneForm({
                      ...milestoneForm,
                      category: e.target.value as Milestone['category'],
                    })
                  }
                >
                  <option value="founding">Founding</option>
                  <option value="anniversary">Anniversary</option>
                  <option value="award">Award</option>
                  <option value="programme">Programme</option>
                  <option value="international">International</option>
                  <option value="development">Development</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Milestone Title *</label>
                <input
                  required
                  className={inputClass}
                  value={milestoneForm.title || ''}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Source Attribution</label>
                <input
                  className={inputClass}
                  value={milestoneForm.sourceAttribution || ''}
                  onChange={(e) =>
                    setMilestoneForm({ ...milestoneForm, sourceAttribution: e.target.value })
                  }
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Summary *</label>
                <textarea
                  required
                  rows={3}
                  className={inputClass}
                  value={milestoneForm.summary || ''}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, summary: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Milestone
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((m: Milestone) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">
                    <span className="font-mono-tabular mr-2">{m.year}</span>
                    {m.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    {m.category} · {m.status}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMilestoneForm(m)}
                    className="text-xs font-semibold text-[#0A1628] hover:text-[#D946EF] cursor-pointer"
                  >
                    Edit
                  </button>
                  {renderDeleteButton('milestones', m.id, m.title)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GLOBAL REACH */}
      {section === 'globalReach' && (() => {
        const verifiedList = (records as GlobalReachEntry[]).filter(
          (item) => item.verificationStatus !== 'pending_verification'
        );
        const pendingList = (records as GlobalReachEntry[]).filter(
          (item) => item.verificationStatus === 'pending_verification'
        );

        const resetReachForm = () => {
          setReachForm({
            country: '',
            isoCode: '',
            city: '',
            presenceType: 'performance',
            yearLabel: '',
            summary: '',
            verificationNote: '',
            sourceAttribution: '',
            evidenceUrl: '',
            coordinatePrecision: 'country',
            verificationStatus: 'verified',
            status: 'published',
          });
          setReachLatInput('');
          setReachLngInput('');
        };

        const populateReachForEdit = (item: GlobalReachEntry) => {
          setReachForm({
            id: item.id,
            country: item.country,
            isoCode: item.isoCode || '',
            city: item.city || '',
            presenceType: item.presenceType,
            yearLabel: item.yearLabel || '',
            summary: item.summary,
            verificationNote: item.verificationNote || '',
            sourceAttribution: item.sourceAttribution || '',
            evidenceUrl: item.evidenceUrl || '',
            coordinatePrecision: item.coordinatePrecision || (item.city ? 'city' : 'country'),
            verificationStatus: item.verificationStatus || 'verified',
            status: item.status,
          });
          setReachLatInput(
            typeof item.latitude === 'number' && Number.isFinite(item.latitude)
              ? String(item.latitude)
              : ''
          );
          setReachLngInput(
            typeof item.longitude === 'number' && Number.isFinite(item.longitude)
              ? String(item.longitude)
              : ''
          );
          setFeedback(null);
        };

        const renderReachRow = (item: GlobalReachEntry) => {
          const mapped = hasValidCoordinates(item);
          const hasLegacyOnly =
            !mapped && (typeof item.mapX === 'number' || typeof item.mapY === 'number');
          const missingVerification =
            !(item.verificationNote || '').trim() && !(item.sourceAttribution || '').trim();
          const isPending = item.verificationStatus === 'pending_verification';

          return (
            <div
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-semibold text-sm text-[#0A1628]">{item.country}</span>
                  {item.isoCode && (
                    <span className="text-[11px] font-mono text-slate-400">{item.isoCode}</span>
                  )}
                  {item.city && <span className="text-xs text-slate-600">{item.city}</span>}
                  <span className="text-[11px] font-mono uppercase tracking-wide text-slate-400">
                    {item.status}
                  </span>
                  {isPending && (
                    <span className="text-[11px] font-semibold text-amber-700">
                      Pending Verification
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    {item.presenceType === 'branch'
                      ? 'Regional Branch / HQ'
                      : item.presenceType === 'performance'
                        ? 'Ministration & Performance Destination'
                        : item.presenceType === 'training_venue'
                          ? 'Training / Retreat Venue'
                          : 'Outreach / Partnership'}
                  </span>
                  {item.coordinatePrecision && (
                    <span className="text-slate-400 capitalize">
                      {item.coordinatePrecision}-level
                    </span>
                  )}
                  {mapped ? (
                    <span className="font-mono text-[11px] text-slate-600">
                      {formatCoordinates(item.latitude, item.longitude)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {hasLegacyOnly
                          ? 'Legacy mapX/mapY only — add latitude & longitude'
                          : isPending
                            ? 'Held unmapped until activity is verified'
                            : 'Missing coordinates — unmapped on public map'}
                      </span>
                    </span>
                  )}
                </div>
                {missingVerification && (
                  <div className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>Add a verification note or source attribution for archival audit.</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => populateReachForEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0A1628]/15 text-xs font-semibold text-[#0A1628] hover:bg-slate-50 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                {renderDeleteButton('globalReach', item.id, item.country)}
              </div>
            </div>
          );
        };

        return (
          <div className="space-y-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setFeedback(null);

                const country = (reachForm.country || '').trim();
                const summary = (reachForm.summary || '').trim();
                if (!country || !summary) {
                  showMessage('error', 'Country and summary are required.');
                  return;
                }

                const verificationStatus: VerificationStatus =
                  reachForm.verificationStatus || 'verified';
                const status: ContentStatus = (reachForm.status as ContentStatus) || 'published';
                if (verificationStatus === 'pending_verification' && status === 'published') {
                  showMessage(
                    'error',
                    'Pending Verification records must remain Draft or Archived until confirmed.'
                  );
                  return;
                }

                const isoCode = (reachForm.isoCode || '').trim().toUpperCase();
                if (isoCode && !/^[A-Z]{2,3}$/.test(isoCode)) {
                  showMessage('error', 'ISO Country Code must be 2 or 3 letters (e.g. NG, ZA, BJ).');
                  return;
                }

                const latText = reachLatInput.trim();
                const lngText = reachLngInput.trim();
                const hasEitherCoord = latText !== '' || lngText !== '';
                let parsedLat: number | undefined;
                let parsedLng: number | undefined;

                if (hasEitherCoord) {
                  if (latText === '' || lngText === '') {
                    showMessage(
                      'error',
                      'Enter both latitude and longitude, or leave both blank to save as unmapped.'
                    );
                    return;
                  }
                  const latNum = Number(latText);
                  const lngNum = Number(lngText);
                  if (!isValidLatitude(latNum)) {
                    showMessage('error', 'Latitude must be a valid number between -90 and 90.');
                    return;
                  }
                  if (!isValidLongitude(lngNum)) {
                    showMessage('error', 'Longitude must be a valid number between -180 and 180.');
                    return;
                  }
                  parsedLat = latNum;
                  parsedLng = lngNum;
                }

                const rawEvidenceUrl = (reachForm.evidenceUrl || '').trim();
                const safeEvidenceUrl = sanitizeEvidenceUrl(rawEvidenceUrl);
                if (rawEvidenceUrl && !safeEvidenceUrl) {
                  showMessage('error', 'Evidence URL must be a valid http:// or https:// web link.');
                  return;
                }

                setBusy(true);
                try {
                  const id = reachForm.id || makeSafeDocId('reach');
                  const payload: Record<string, unknown> = {
                    country,
                    isoCode,
                    city: (reachForm.city || '').trim(),
                    presenceType: reachForm.presenceType || 'performance',
                    yearLabel: (reachForm.yearLabel || '').trim(),
                    summary,
                    verificationNote: (reachForm.verificationNote || '').trim(),
                    sourceAttribution: (reachForm.sourceAttribution || '').trim(),
                    evidenceUrl: safeEvidenceUrl,
                    coordinatePrecision:
                      (reachForm.coordinatePrecision as CoordinatePrecision) || 'country',
                    verificationStatus,
                    status,
                    updatedAt: new Date().toISOString(),
                  };

                  if (parsedLat !== undefined && parsedLng !== undefined) {
                    payload.latitude = parsedLat;
                    payload.longitude = parsedLng;
                  }

                  await saveDocument(
                    'globalReach',
                    id,
                    payload,
                    `${reachForm.id ? 'Updated' : 'Saved'} global reach record: ${country} (${reachForm.presenceType || 'performance'})`
                  );

                  resetReachForm();
                  await loadSectionData();
                  await refreshContent();
                  showMessage(
                    'success',
                    reachForm.id ? 'Global reach entry updated.' : 'Global reach entry saved.'
                  );
                } catch (err) {
                  showMessage('error', err instanceof Error ? err.message : 'Save failed.');
                } finally {
                  setBusy(false);
                }
              }}
              className="bg-white border border-[#0A1628]/10 p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                    {reachForm.id
                      ? `Edit Location: ${reachForm.country || reachForm.id}`
                      : 'Verified Ministry Footprint Locations'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Record verified venue, city-level, or country-level locations with source evidence. Keep unconfirmed transit/outreach references in Pending Verification (Draft).
                  </p>
                </div>
                {reachForm.id && (
                  <button
                    type="button"
                    onClick={resetReachForm}
                    className="px-3 py-1.5 border border-[#0A1628]/15 text-xs font-semibold text-[#0A1628] hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Country *</label>
                  <input
                    required
                    maxLength={100}
                    placeholder="e.g. Nigeria, Benin Republic, South Africa"
                    className={inputClass}
                    value={reachForm.country || ''}
                    onChange={(e) => setReachForm({ ...reachForm, country: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>ISO Code (2-letter)</label>
                  <input
                    maxLength={3}
                    placeholder="e.g. NG, BJ, ZA, TT"
                    className={inputClass}
                    value={reachForm.isoCode || ''}
                    onChange={(e) =>
                      setReachForm({ ...reachForm, isoCode: e.target.value.toUpperCase() })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>City / Facility (Leave blank if country-level)</label>
                  <input
                    maxLength={140}
                    placeholder="e.g. Cotonou or Lagos (International HQ)"
                    className={inputClass}
                    value={reachForm.city || ''}
                    onChange={(e) => setReachForm({ ...reachForm, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Classification *</label>
                  <select
                    className={inputClass}
                    value={reachForm.presenceType || 'performance'}
                    onChange={(e) =>
                      setReachForm({
                        ...reachForm,
                        presenceType: e.target.value as GlobalReachPresenceType,
                      })
                    }
                  >
                    <option value="branch">Verified GTCH Regional Branch / HQ</option>
                    <option value="performance">Ministrations & Performance Destination</option>
                    <option value="outreach">International Outreach / Partnership</option>
                    <option value="training_venue">Training / Retreat Venue</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Coordinate Precision</label>
                  <select
                    className={inputClass}
                    value={reachForm.coordinatePrecision || 'country'}
                    onChange={(e) =>
                      setReachForm({
                        ...reachForm,
                        coordinatePrecision: e.target.value as CoordinatePrecision,
                      })
                    }
                  >
                    <option value="venue">Verified Venue Coordinates</option>
                    <option value="city">City-Level Coordinates</option>
                    <option value="country">Country-Level Representative Point</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Verification Status</label>
                  <select
                    className={inputClass}
                    value={reachForm.verificationStatus || 'verified'}
                    onChange={(e) => {
                      const nextVer = e.target.value as VerificationStatus;
                      setReachForm({
                        ...reachForm,
                        verificationStatus: nextVer,
                        status: nextVer === 'pending_verification' ? 'draft' : reachForm.status,
                      });
                    }}
                  >
                    <option value="verified">Verified</option>
                    <option value="pending_verification">Pending Verification (Internal)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Latitude (-90 to 90)</label>
                  <input
                    type="number"
                    step="any"
                    min={-90}
                    max={90}
                    placeholder="e.g. 6.5244"
                    className={inputClass}
                    value={reachLatInput}
                    onChange={(e) => setReachLatInput(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Longitude (-180 to 180)</label>
                  <input
                    type="number"
                    step="any"
                    min={-180}
                    max={180}
                    placeholder="e.g. 3.3792"
                    className={inputClass}
                    value={reachLngInput}
                    onChange={(e) => setReachLngInput(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Publication Status *</label>
                  <select
                    className={inputClass}
                    value={reachForm.status || 'published'}
                    onChange={(e) =>
                      setReachForm({
                        ...reachForm,
                        status: e.target.value as ContentStatus,
                      })
                    }
                  >
                    <option value="published">Published (Visible publicly)</option>
                    <option value="draft">Draft (Internal only)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className={labelClass}>Activity Period / Date Note</label>
                  <input
                    maxLength={140}
                    placeholder="e.g. 2006 – Present or Historical ministry activity — exact year and venue not specified"
                    className={inputClass}
                    value={reachForm.yearLabel || ''}
                    onChange={(e) => setReachForm({ ...reachForm, yearLabel: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Verification Note</label>
                  <input
                    maxLength={400}
                    placeholder="How this location was confirmed or whether it is country-level"
                    className={inputClass}
                    value={reachForm.verificationNote || ''}
                    onChange={(e) => setReachForm({ ...reachForm, verificationNote: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Source Attribution</label>
                  <input
                    maxLength={240}
                    placeholder="e.g. New Telegraph / The Guardian (May 2026)"
                    className={inputClass}
                    value={reachForm.sourceAttribution || ''}
                    onChange={(e) => setReachForm({ ...reachForm, sourceAttribution: e.target.value })}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className={labelClass}>Evidence URL (Optional)</label>
                  <input
                    type="url"
                    maxLength={500}
                    placeholder="https://..."
                    className={inputClass}
                    value={reachForm.evidenceUrl || ''}
                    onChange={(e) => setReachForm({ ...reachForm, evidenceUrl: e.target.value })}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className={labelClass}>Summary *</label>
                  <textarea
                    required
                    maxLength={1000}
                    rows={2}
                    className={inputClass}
                    value={reachForm.summary || ''}
                    onChange={(e) => setReachForm({ ...reachForm, summary: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#C026D3] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {reachForm.id ? 'Update Location' : 'Save Location'}
                </button>
                <span className="text-xs text-slate-500">
                  Lagos HQ reference: 6.5244, 3.3792 (Onike, Yaba — separate from Prayer City, Magboro)
                </span>
              </div>
            </form>

            {/* Verified / Active Records */}
            <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
              <div className="px-4 py-3 bg-slate-50 flex items-center justify-between text-xs font-semibold text-[#0A1628]">
                <span>Verified & Active Locations ({verifiedList.length})</span>
                <span className="text-slate-500 font-normal">
                  Published entries appear on the public world map
                </span>
              </div>
              {verifiedList.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">
                  No verified global reach records stored in Firestore yet. Use &ldquo;Seed Verified Archive&rdquo; or add a record above.
                </div>
              ) : (
                verifiedList.map(renderReachRow)
              )}
            </div>

            {/* Internal Pending Verification Queue */}
            <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
              <div className="px-4 py-3 bg-amber-50/70 flex items-center justify-between text-xs font-semibold text-amber-900">
                <span>Pending Verification Queue ({pendingList.length})</span>
                <span className="text-amber-800 font-normal">
                  Internal review only — excluded from the public verified map
                </span>
              </div>
              {pendingList.length === 0 ? (
                <div className="p-5 text-xs text-slate-500">
                  No pending verification references currently queued.
                </div>
              ) : (
                pendingList.map(renderReachRow)
              )}
            </div>
          </div>
        );
      })()}

      {/* MUSIC DISCOGRAPHY */}
      {section === 'music' && (
        <div className="space-y-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = releaseForm.id || makeSafeDocId('rel');
                await saveDocument(
                  'releases',
                  id,
                  {
                    title: releaseForm.title,
                    releaseType: (releaseForm.releaseType as ReleaseType) || 'Single',
                    year: Number(releaseForm.year) || new Date().getFullYear(),
                    yearLabel: releaseForm.yearLabel || String(releaseForm.year),
                    description: releaseForm.description || '',
                    artworkUrl: releaseForm.artworkUrl || '',
                    spotifyUrl: releaseForm.spotifyUrl || '',
                    appleMusicUrl: releaseForm.appleMusicUrl || '',
                    audiomackUrl: releaseForm.audiomackUrl || '',
                    soundcloudUrl: releaseForm.soundcloudUrl || '',
                    youtubeUrl: releaseForm.youtubeUrl || '',
                    featured: Boolean(releaseForm.featured),
                    status: (releaseForm.status as ContentStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved music release: ${releaseForm.title}`
                );
                setReleaseForm({
                  title: '',
                  releaseType: 'Single',
                  year: new Date().getFullYear(),
                  yearLabel: String(new Date().getFullYear()),
                  description: '',
                  artworkUrl: '/images/gtch-choir-ensemble.webp',
                  featured: false,
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Music release saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Add / Edit Music Release (Album, EP, or Single)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Release Title *</label>
                <input
                  required
                  className={inputClass}
                  value={releaseForm.title || ''}
                  onChange={(e) => setReleaseForm({ ...releaseForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Format *</label>
                <select
                  className={inputClass}
                  value={releaseForm.releaseType || 'Single'}
                  onChange={(e) =>
                    setReleaseForm({ ...releaseForm, releaseType: e.target.value as ReleaseType })
                  }
                >
                  <option value="Album">Album</option>
                  <option value="EP">EP</option>
                  <option value="Single">Single</option>
                  <option value="Live Release">Live Release</option>
                  <option value="Instrumental">Instrumental</option>
                  <option value="Feature Track">Feature Track</option>
                  <option value="Medley">Medley</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Release Year *</label>
                <input
                  type="number"
                  required
                  className={inputClass}
                  value={releaseForm.year || new Date().getFullYear()}
                  onChange={(e) =>
                    setReleaseForm({
                      ...releaseForm,
                      year: Number(e.target.value),
                      yearLabel: e.target.value,
                    })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Spotify URL</label>
                <input
                  type="url"
                  className={inputClass}
                  value={releaseForm.spotifyUrl || ''}
                  onChange={(e) => setReleaseForm({ ...releaseForm, spotifyUrl: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Apple Music URL</label>
                <input
                  type="url"
                  className={inputClass}
                  value={releaseForm.appleMusicUrl || ''}
                  onChange={(e) =>
                    setReleaseForm({ ...releaseForm, appleMusicUrl: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Artwork URL</label>
                <input
                  className={inputClass}
                  value={releaseForm.artworkUrl || ''}
                  onChange={(e) => setReleaseForm({ ...releaseForm, artworkUrl: e.target.value })}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Description</label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={releaseForm.description || ''}
                  onChange={(e) => setReleaseForm({ ...releaseForm, description: e.target.value })}
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0A1628]">
              <input
                type="checkbox"
                checked={Boolean(releaseForm.featured)}
                onChange={(e) => setReleaseForm({ ...releaseForm, featured: e.target.checked })}
              />
              <span>Feature on Homepage</span>
            </label>
            <div>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
              >
                Save Release
              </button>
            </div>
          </form>

          {/* Add Track Form */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = trackForm.id || makeSafeDocId('trk');
                await saveDocument(
                  'tracks',
                  id,
                  {
                    releaseId: trackForm.releaseId || '',
                    title: trackForm.title,
                    album: trackForm.album || '',
                    year: Number(trackForm.year) || new Date().getFullYear(),
                    yearLabel: trackForm.yearLabel || String(trackForm.year),
                    trackNumber: Number(trackForm.trackNumber) || 1,
                    trackType: trackForm.trackType || 'Single',
                    features: trackForm.features || '',
                    description: trackForm.description || '',
                    platforms: ['Spotify', 'Apple Music'],
                    spotifyUrl: trackForm.spotifyUrl || '',
                    appleMusicUrl: trackForm.appleMusicUrl || '',
                    youtubeUrl: trackForm.youtubeUrl || '',
                    status: 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved track: ${trackForm.title}`
                );
                setTrackForm({
                  releaseId: '',
                  title: '',
                  album: '',
                  year: new Date().getFullYear(),
                  yearLabel: String(new Date().getFullYear()),
                  trackNumber: 1,
                  trackType: 'Single',
                  features: '',
                  description: '',
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Track saved to discography.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h3 className="font-display text-xl font-semibold text-[#0A1628]">
              Add Track to Archive
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Song Title *</label>
                <input
                  required
                  className={inputClass}
                  value={trackForm.title || ''}
                  onChange={(e) => setTrackForm({ ...trackForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Parent Release</label>
                <select
                  className={inputClass}
                  value={trackForm.releaseId || ''}
                  onChange={(e) => setTrackForm({ ...trackForm, releaseId: e.target.value })}
                >
                  <option value="">Select release...</option>
                  {records.map((r: MusicRelease) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.yearLabel || r.year})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Featured Collaborator(s)</label>
                <input
                  className={inputClass}
                  value={trackForm.features || ''}
                  onChange={(e) => setTrackForm({ ...trackForm, features: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer"
            >
              Add Track
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Firestore Releases ({records.length}) · Tracks ({tracksList.length})
            </div>
            <div className="divide-y divide-[#0A1628]/8">
              {records.map((r: MusicRelease) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-sm text-[#0A1628]">{r.title}</div>
                    <div className="text-xs text-slate-500">
                      {r.yearLabel || r.year} · {r.releaseType} · {r.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setReleaseForm(r)}
                      className="text-xs font-semibold text-[#0A1628] hover:text-[#D946EF] cursor-pointer"
                    >
                      Edit
                    </button>
                    {renderDeleteButton('releases', r.id, r.title)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* YOUTUBE VIDEOS & LIVE BROADCASTS */}
      {section === 'videos' && (
        <div className="space-y-6">
          {/* Live Broadcast Control (Auto Detection + Manual Override) */}
          <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Radio className="w-5 h-5 text-[#D946EF] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                    Live Broadcast Control
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Automatic YouTube Live detection runs on the verified channel. Use manual
                    override below if needed.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={autoLiveCheck.checking || busy}
                onClick={() => checkAutoLiveStatus(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0A1628]/15 text-xs font-semibold text-[#0A1628] hover:border-[#D946EF] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${autoLiveCheck.checking ? 'animate-spin' : ''}`}
                />
                <span>Check YouTube Live</span>
              </button>
            </div>

            {/* Active Source Readout */}
            <div className="p-4 bg-[#F8FAFC] border border-[#0A1628]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="text-slate-500">Active Watch Page Status</div>
                {autoLiveCheck.isLive ? (
                  <div className="font-semibold text-[#0A1628] flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-red-600" />
                    <span>
                      LIVE (Automatic YouTube Detection) — {autoLiveCheck.title || autoLiveCheck.videoId}
                    </span>
                  </div>
                ) : settings.liveOverrideActive && settings.liveOverrideUrl ? (
                  <div className="font-semibold text-[#0A1628] flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full bg-[#D946EF]" />
                    <span>
                      LIVE (Manual Admin Override) —{' '}
                      {settings.liveOverrideTitle || settings.liveOverrideUrl}
                    </span>
                  </div>
                ) : (
                  <div className="font-semibold text-slate-700">
                    Offline — Watch page displays &ldquo;We&apos;re not live at the moment.&rdquo;
                  </div>
                )}
              </div>
              {autoLiveCheck.checkedAt && (
                <div className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                  Checked {autoLiveCheck.checkedAt.slice(11, 19)} UTC
                </div>
              )}
            </div>

            {/* Manual Override Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Verified YouTube Live URL or Video ID</label>
                <input
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={inputClass}
                  value={liveOverrideUrl}
                  onChange={(e) => setLiveOverrideUrl(e.target.value)}
                />
              </div>
              <div>
                <label className={labelClass}>Live Broadcast Title</label>
                <input
                  placeholder="e.g., MFM Guitar Choir Annual Concert — Live"
                  className={inputClass}
                  value={liveOverrideTitle}
                  onChange={(e) => setLiveOverrideTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy || !liveOverrideUrl.trim()}
                onClick={() =>
                  saveLiveOverride(
                    true,
                    liveOverrideUrl,
                    liveOverrideTitle,
                    'Activated manual live broadcast override.'
                  )
                }
                className="px-4 py-2 bg-[#D946EF] text-white text-xs font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] disabled:opacity-50 cursor-pointer"
              >
                {settings.liveOverrideActive ? 'Update Manual Live' : 'Activate Manual Live'}
              </button>
              {settings.liveOverrideActive && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    saveLiveOverride(
                      false,
                      liveOverrideUrl,
                      liveOverrideTitle,
                      'Deactivated manual live broadcast override.'
                    )
                  }
                  className="px-4 py-2 bg-[#0A1628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Deactivate Live
                </button>
              )}
              {(settings.liveOverrideActive || settings.liveOverrideUrl || settings.liveOverrideTitle) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setLiveOverrideUrl('');
                    setLiveOverrideTitle('');
                    void saveLiveOverride(false, '', '', 'Cleared ended live broadcast override.');
                  }}
                  className="px-4 py-2 border border-[#0A1628]/15 text-xs font-semibold text-slate-700 hover:border-red-500 hover:text-red-700 disabled:opacity-50 cursor-pointer"
                >
                  Clear Ended Broadcast
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ytId = extractYouTubeVideoId(videoForm.youtubeUrl || '');
              if (!ytId) {
                showMessage('error', 'Please enter a valid YouTube video URL or 11-character video ID.');
                return;
              }
              setBusy(true);
              try {
                const id = videoForm.id || makeSafeDocId('vid');
                await saveDocument(
                  'videos',
                  id,
                  {
                    youtubeId: ytId,
                    youtubeUrl: `https://www.youtube.com/watch?v=${ytId}`,
                    title: videoForm.title,
                    description: videoForm.description || '',
                    category: videoForm.category || 'Featured Performances',
                    programme: videoForm.programme || '',
                    round: videoForm.round || '',
                    year: Number(videoForm.year) || new Date().getFullYear(),
                    originChannel: videoForm.originChannel || 'MFM Guitar Choir',
                    isExternalMfmChannel: Boolean(videoForm.isExternalMfmChannel),
                    thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
                    featured: Boolean(videoForm.featured),
                    status: (videoForm.status as ContentStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Curated YouTube video: ${videoForm.title} (${ytId})`
                );
                setVideoForm({
                  youtubeUrl: '',
                  title: '',
                  description: '',
                  category: 'Featured Performances',
                  programme: '',
                  round: '',
                  year: new Date().getFullYear(),
                  originChannel: 'MFM Guitar Choir',
                  isExternalMfmChannel: false,
                  featured: false,
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'YouTube video saved to Watch GTCH library.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Curate Verified YouTube Video
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>YouTube URL or Video ID *</label>
                <input
                  required
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={inputClass}
                  value={videoForm.youtubeUrl || ''}
                  onChange={(e) => setVideoForm({ ...videoForm, youtubeUrl: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Video Title *</label>
                <input
                  required
                  className={inputClass}
                  value={videoForm.title || ''}
                  onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Category *</label>
                <select
                  className={inputClass}
                  value={videoForm.category || 'Featured Performances'}
                  onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })}
                >
                  {VIDEO_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Year *</label>
                <input
                  type="number"
                  required
                  className={inputClass}
                  value={videoForm.year || new Date().getFullYear()}
                  onChange={(e) => setVideoForm({ ...videoForm, year: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className={labelClass}>Programme / Round (e.g., New Song Challenge · Finals)</label>
                <input
                  className={inputClass}
                  value={videoForm.round || ''}
                  onChange={(e) => setVideoForm({ ...videoForm, round: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Originating YouTube Channel *</label>
                <input
                  required
                  className={inputClass}
                  value={videoForm.originChannel || 'MFM Guitar Choir'}
                  onChange={(e) => setVideoForm({ ...videoForm, originChannel: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Description</label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={videoForm.description || ''}
                  onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-6 text-xs font-medium text-[#0A1628]">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(videoForm.featured)}
                  onChange={(e) => setVideoForm({ ...videoForm, featured: e.target.checked })}
                />
                <span>Feature on Homepage &amp; Watch Stage</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(videoForm.isExternalMfmChannel)}
                  onChange={(e) =>
                    setVideoForm({ ...videoForm, isExternalMfmChannel: e.target.checked })
                  }
                />
                <span>Published by wider MFM Ministries Channel</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Video
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((v: VideoItem) => (
              <div key={v.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{v.title}</div>
                  <div className="text-xs text-slate-500">
                    {v.year} · {v.category} · {v.originChannel}
                  </div>
                </div>
                {renderDeleteButton('videos', v.id, v.title)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EVENTS & PROGRAMMES */}
      {section === 'events' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = eventForm.id || makeSafeDocId('evt');
                await saveDocument(
                  'events',
                  id,
                  {
                    title: eventForm.title,
                    programmeSlug: eventForm.programmeSlug || '',
                    category: eventForm.category || 'Special Programme',
                    startDate: eventForm.startDate,
                    endDate: eventForm.endDate || eventForm.startDate,
                    venue: eventForm.venue,
                    description: eventForm.description,
                    posterUrl: eventForm.posterUrl || '',
                    registrationUrl: eventForm.registrationUrl || '',
                    youtubeUrl: eventForm.youtubeUrl || '',
                    eventState: eventForm.eventState || 'upcoming',
                    status: (eventForm.status as ContentStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved event: ${eventForm.title}`
                );
                setEventForm({
                  title: '',
                  programmeSlug: '',
                  category: 'Special Programme',
                  startDate: new Date().toISOString().slice(0, 10),
                  endDate: '',
                  venue: 'MFM International Headquarters, Lagos',
                  description: '',
                  eventState: 'upcoming',
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Event saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Create / Edit Event
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className={labelClass}>Event Title *</label>
                <input
                  required
                  className={inputClass}
                  value={eventForm.title || ''}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Linked Programme</label>
                <select
                  className={inputClass}
                  value={eventForm.programmeSlug || ''}
                  onChange={(e) => setEventForm({ ...eventForm, programmeSlug: e.target.value })}
                >
                  <option value="">General Event</option>
                  {programmesList.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Start Date *</label>
                <input
                  type="date"
                  required
                  className={inputClass}
                  value={eventForm.startDate || ''}
                  onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>End Date</label>
                <input
                  type="date"
                  className={inputClass}
                  value={eventForm.endDate || ''}
                  onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Venue *</label>
                <input
                  required
                  className={inputClass}
                  value={eventForm.venue || ''}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Description *</label>
                <textarea
                  required
                  rows={2}
                  className={inputClass}
                  value={eventForm.description || ''}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Event
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((evt: EventItem) => (
              <div key={evt.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{evt.title}</div>
                  <div className="text-xs text-slate-500">
                    {evt.startDate} · {evt.venue} · {evt.status}
                  </div>
                </div>
                {renderDeleteButton('events', evt.id, evt.title)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BLOG & NEWS */}
      {section === 'blog' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = blogForm.id || makeSafeDocId('post');
                await saveDocument(
                  'blogPosts',
                  id,
                  {
                    slug: (blogForm.title || id)
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .slice(0, 120),
                    title: blogForm.title,
                    category: (blogForm.category as BlogCategory) || 'announcements',
                    excerpt: blogForm.excerpt,
                    content: blogForm.content,
                    imageUrl: blogForm.imageUrl || '',
                    authorName: blogForm.authorName || 'MFM Guitar Choir Editorial',
                    publishDate: blogForm.publishDate || new Date().toISOString().slice(0, 10),
                    status: (blogForm.status as BlogStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved blog post: ${blogForm.title} (${blogForm.status})`
                );
                setBlogForm({
                  title: '',
                  category: 'announcements',
                  excerpt: '',
                  content: '',
                  imageUrl: '/images/gtch-choir-ensemble.webp',
                  authorName: 'MFM Guitar Choir Editorial',
                  publishDate: new Date().toISOString().slice(0, 10),
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Article saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Write / Edit Article
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className={labelClass}>Article Title *</label>
                <input
                  required
                  className={inputClass}
                  value={blogForm.title || ''}
                  onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Category</label>
                <select
                  className={inputClass}
                  value={blogForm.category || 'announcements'}
                  onChange={(e) =>
                    setBlogForm({ ...blogForm, category: e.target.value as BlogCategory })
                  }
                >
                  <option value="announcements">Announcements</option>
                  <option value="events">Events</option>
                  <option value="music">Music Releases</option>
                  <option value="worship">Worship &amp; Prayer</option>
                  <option value="testimonies">Testimonies</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Publish Date *</label>
                <input
                  type="date"
                  required
                  className={inputClass}
                  value={blogForm.publishDate || ''}
                  onChange={(e) => setBlogForm({ ...blogForm, publishDate: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Publishing Status</label>
                <select
                  className={inputClass}
                  value={blogForm.status || 'published'}
                  onChange={(e) =>
                    setBlogForm({ ...blogForm, status: e.target.value as BlogStatus })
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Featured Image URL</label>
                <input
                  className={inputClass}
                  value={blogForm.imageUrl || ''}
                  onChange={(e) => setBlogForm({ ...blogForm, imageUrl: e.target.value })}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Excerpt *</label>
                <textarea
                  required
                  rows={2}
                  className={inputClass}
                  value={blogForm.excerpt || ''}
                  onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Full Content *</label>
                <textarea
                  required
                  rows={5}
                  className={inputClass}
                  value={blogForm.content || ''}
                  onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Article
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((p: BlogPost) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{p.title}</div>
                  <div className="text-xs text-slate-500">
                    {p.category} · {p.publishDate} · {p.status}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setBlogForm(p)}
                    className="text-xs font-semibold text-[#0A1628] hover:text-[#D946EF] cursor-pointer"
                  >
                    Edit
                  </button>
                  {renderDeleteButton('blogPosts', p.id, p.title)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GALLERY */}
      {section === 'gallery' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = galleryForm.id || makeSafeDocId('gal');
                await saveDocument(
                  'galleryItems',
                  id,
                  {
                    title: galleryForm.title,
                    caption: galleryForm.caption || '',
                    imageUrl: galleryForm.imageUrl,
                    cloudinaryPublicId: galleryForm.cloudinaryPublicId || '',
                    year: Number(galleryForm.year) || new Date().getFullYear(),
                    dateTaken: galleryForm.dateTaken || '',
                    eventTitle: galleryForm.eventTitle || '',
                    programme: galleryForm.programme || '',
                    category: galleryForm.category || 'Live Ministration',
                    status: (galleryForm.status as ContentStatus) || 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved gallery photo: ${galleryForm.title}`
                );
                setGalleryForm({
                  title: '',
                  caption: '',
                  imageUrl: '',
                  year: new Date().getFullYear(),
                  category: 'Live Ministration',
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Gallery photograph saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Add Gallery Photograph
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Photo Title *</label>
                <input
                  required
                  className={inputClass}
                  value={galleryForm.title || ''}
                  onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Image URL or Signed Cloudinary Upload *</label>
                <div className="flex gap-2">
                  <input
                    required
                    className={inputClass}
                    value={galleryForm.imageUrl || ''}
                    onChange={(e) => setGalleryForm({ ...galleryForm, imageUrl: e.target.value })}
                  />
                  <label className="px-3 py-2 bg-[#0A1628] text-white text-xs font-medium cursor-pointer flex items-center shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleCloudinaryUpload(
                          e.target.files?.[0],
                          (url, publicId) =>
                            setGalleryForm((f) => ({
                              ...f,
                              imageUrl: url,
                              cloudinaryPublicId: publicId,
                            })),
                          'mfmgtch/gallery'
                        )
                      }
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className={labelClass}>Year *</label>
                <input
                  type="number"
                  required
                  className={inputClass}
                  value={galleryForm.year || new Date().getFullYear()}
                  onChange={(e) => setGalleryForm({ ...galleryForm, year: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className={labelClass}>Category *</label>
                <input
                  required
                  className={inputClass}
                  value={galleryForm.category || ''}
                  onChange={(e) => setGalleryForm({ ...galleryForm, category: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Event / Service</label>
                <input
                  className={inputClass}
                  value={galleryForm.eventTitle || ''}
                  onChange={(e) => setGalleryForm({ ...galleryForm, eventTitle: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Caption</label>
                <input
                  className={inputClass}
                  value={galleryForm.caption || ''}
                  onChange={(e) => setGalleryForm({ ...galleryForm, caption: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Add Photograph
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((g: GalleryItem) => (
              <div key={g.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{g.title}</div>
                  <div className="text-xs text-slate-500">
                    {g.year} · {g.category}
                  </div>
                </div>
                {renderDeleteButton('galleryItems', g.id, g.title)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TESTIMONIES */}
      {section === 'testimonies' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (testimonyForm.status === 'published' && !testimonyForm.consentConfirmed) {
                showMessage('error', 'Explicit contributor consent must be confirmed before publishing.');
                return;
              }
              setBusy(true);
              try {
                const id = testimonyForm.id || makeSafeDocId('testimony');
                await saveDocument(
                  'testimonies',
                  id,
                  {
                    authorName: testimonyForm.authorName,
                    roleOrRegion: testimonyForm.roleOrRegion || '',
                    title: testimonyForm.title,
                    body: testimonyForm.body,
                    dateLabel: testimonyForm.dateLabel || new Date().toISOString().slice(0, 10),
                    consentConfirmed: Boolean(testimonyForm.consentConfirmed),
                    status: (testimonyForm.status as ContentStatus) || 'draft',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved testimony: ${testimonyForm.title}`
                );
                setTestimonyForm({
                  authorName: '',
                  roleOrRegion: '',
                  title: '',
                  body: '',
                  consentConfirmed: false,
                  status: 'draft',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Testimony saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Record Approved Testimony
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Contributor Name *</label>
                <input
                  required
                  className={inputClass}
                  value={testimonyForm.authorName || ''}
                  onChange={(e) => setTestimonyForm({ ...testimonyForm, authorName: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Region or Ministry Role</label>
                <input
                  className={inputClass}
                  value={testimonyForm.roleOrRegion || ''}
                  onChange={(e) =>
                    setTestimonyForm({ ...testimonyForm, roleOrRegion: e.target.value })
                  }
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Testimony Title *</label>
                <input
                  required
                  className={inputClass}
                  value={testimonyForm.title || ''}
                  onChange={(e) => setTestimonyForm({ ...testimonyForm, title: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Testimony Body *</label>
                <textarea
                  required
                  rows={4}
                  className={inputClass}
                  value={testimonyForm.body || ''}
                  onChange={(e) => setTestimonyForm({ ...testimonyForm, body: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Publication Status</label>
                <select
                  className={inputClass}
                  value={testimonyForm.status || 'draft'}
                  onChange={(e) =>
                    setTestimonyForm({ ...testimonyForm, status: e.target.value as ContentStatus })
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A1628]">
                  <input
                    type="checkbox"
                    checked={Boolean(testimonyForm.consentConfirmed)}
                    onChange={(e) =>
                      setTestimonyForm({ ...testimonyForm, consentConfirmed: e.target.checked })
                    }
                  />
                  <span>Contributor consent verified for publication</span>
                </label>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Testimony
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((t: Testimony) => (
              <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{t.title}</div>
                  <div className="text-xs text-slate-500">
                    {t.authorName} · {t.status} · Consent: {t.consentConfirmed ? 'Yes' : 'No'}
                  </div>
                </div>
                {renderDeleteButton('testimonies', t.id, t.title)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GUIDELINES */}
      {section === 'guidelines' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = guidelineForm.id || makeSafeDocId('guide');
                await saveDocument(
                  'guidelines',
                  id,
                  {
                    ruleType: guidelineForm.ruleType || 'do',
                    title: guidelineForm.title,
                    detail: guidelineForm.detail,
                    displayOrder: Number(guidelineForm.displayOrder) || 1,
                    status: 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved guideline: ${guidelineForm.title}`
                );
                setGuidelineForm({
                  ruleType: 'do',
                  title: '',
                  detail: '',
                  displayOrder: records.length + 1,
                  status: 'published',
                });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Guideline saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              GTCH Guidelines (Do&rsquo;s &amp; Don&rsquo;ts)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Type</label>
                <select
                  className={inputClass}
                  value={guidelineForm.ruleType || 'do'}
                  onChange={(e) =>
                    setGuidelineForm({
                      ...guidelineForm,
                      ruleType: e.target.value as 'do' | 'dont',
                    })
                  }
                >
                  <option value="do">Do (Approved Practice)</option>
                  <option value="dont">Don&rsquo;t (Restriction)</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Heading *</label>
                <input
                  required
                  className={inputClass}
                  value={guidelineForm.title || ''}
                  onChange={(e) => setGuidelineForm({ ...guidelineForm, title: e.target.value })}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Details *</label>
                <textarea
                  required
                  rows={2}
                  className={inputClass}
                  value={guidelineForm.detail || ''}
                  onChange={(e) => setGuidelineForm({ ...guidelineForm, detail: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Guideline
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((g: Guideline) => (
              <div key={g.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">
                    [{g.ruleType === 'do' ? 'DO' : "DON'T"}] {g.title}
                  </div>
                  <div className="text-xs text-slate-500">{g.detail}</div>
                </div>
                {renderDeleteButton('guidelines', g.id, g.title)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SOCIAL LINKS */}
      {section === 'social' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const id = socialForm.id || makeSafeDocId('soc');
                await saveDocument(
                  'socialLinks',
                  id,
                  {
                    platform: socialForm.platform,
                    handle: socialForm.handle || '',
                    url: socialForm.url,
                    category: socialForm.category || 'social',
                    displayOrder: Number(socialForm.displayOrder) || 1,
                    status: 'published',
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved social link: ${socialForm.platform}`
                );
                setSocialForm({ platform: '', handle: '', url: '', category: 'social', displayOrder: 1 });
                await loadSectionData();
                await refreshContent();
                showMessage('success', 'Official platform link saved.');
              } catch (err) {
                showMessage('error', err instanceof Error ? err.message : 'Save failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Official Social &amp; Streaming Links
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Platform *</label>
                <input
                  required
                  className={inputClass}
                  value={socialForm.platform || ''}
                  onChange={(e) => setSocialForm({ ...socialForm, platform: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Handle</label>
                <input
                  className={inputClass}
                  value={socialForm.handle || ''}
                  onChange={(e) => setSocialForm({ ...socialForm, handle: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Category</label>
                <select
                  className={inputClass}
                  value={socialForm.category || 'social'}
                  onChange={(e) =>
                    setSocialForm({
                      ...socialForm,
                      category: e.target.value as 'social' | 'streaming',
                    })
                  }
                >
                  <option value="social">Social Media</option>
                  <option value="streaming">Music Streaming</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Verified URL *</label>
                <input
                  type="url"
                  required
                  className={inputClass}
                  value={socialForm.url || ''}
                  onChange={(e) => setSocialForm({ ...socialForm, url: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Save Link
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {records.map((s: SocialLink) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">{s.platform}</div>
                  <div className="text-xs text-slate-500">{s.url}</div>
                </div>
                {renderDeleteButton('socialLinks', s.id, s.platform)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEDIA ASSETS (CLOUDINARY SIGNED UPLOAD) */}
      {section === 'media' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#0A1628]/10 p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Cloudinary Signed Media Management
            </h2>
            <p className="text-sm text-slate-600">
              Uploads request a server-signed signature from <code>/api/cloudinary-sign</code> (or
              Netlify Function) so the Cloudinary API secret never enters the browser. Participant
              passport photographs must always use <strong>Authenticated</strong> delivery.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className={labelClass}>Target Folder</label>
                <input
                  className={inputClass}
                  value={uploadFolder}
                  onChange={(e) => setUploadFolder(e.target.value)}
                />
              </div>
              <div>
                <label className={labelClass}>Access Mode</label>
                <select
                  className={inputClass}
                  value={uploadAccess}
                  onChange={(e) =>
                    setUploadAccess(e.target.value as 'public' | 'authenticated')
                  }
                >
                  <option value="public">Public Website Media</option>
                  <option value="authenticated">Authenticated Private Media</option>
                </select>
              </div>
              <div>
                <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0A1628] text-white text-sm font-semibold cursor-pointer hover:bg-[#1a2847]">
                  <Upload className="w-4 h-4 text-[#E879F9]" />
                  <span>Select Image to Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleCloudinaryUpload(
                        e.target.files?.[0],
                        () => {},
                        uploadFolder,
                        uploadAccess
                      )
                    }
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {mediaAssets.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">No Cloudinary assets uploaded yet.</div>
            ) : (
              mediaAssets.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#0A1628] truncate">{a.title}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {a.accessMode} · {a.folder || 'root'} · {a.secureUrl}
                    </div>
                  </div>
                  {isSuperAdmin && renderDeleteButton('mediaAssets', a.id, a.title)}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {section === 'audit' && (
        <div className="bg-white border border-[#0A1628]/10 p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
            Immutable Administrative Audit Trail
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500">No audit entries recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#0A1628]/12 text-xs text-slate-500">
                    <th className="py-2 pr-4">Timestamp</th>
                    <th className="py-2 pr-4">Actor</th>
                    <th className="py-2 pr-4">Collection</th>
                    <th className="py-2">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0A1628]/8">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 font-mono-tabular text-xs text-slate-500 whitespace-nowrap">
                        {log.timestamp.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#0A1628]">{log.actorEmail}</td>
                      <td className="py-2.5 pr-4 text-xs font-mono-tabular text-slate-600">
                        {log.collection}
                      </td>
                      <td className="py-2.5 text-xs text-slate-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
