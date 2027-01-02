import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  fetchScopedAttendanceLogs,
  fetchScopedParticipantsPage,
  fetchScopedRegistrations,
  fetchStaffRoles,
  getEffectiveRoles,
  getStaffRoleLabel,
  hasStaffRole,
  isCentralOrLeadershipStaff,
  isSuperAdminStaff,
  saveDocument,
} from '../../lib/contentService';
import { uploadImageViaSignedEndpoint } from '../../lib/cloudinary';
import { usePlatform } from '../../context/PlatformContext';
import { OperationsAndAttendanceViews } from './OperationsAndAttendanceViews';
import { PortalTableSkeleton } from './PortalSkeleton';
import type {
  AttendanceLog,
  EventRegistration,
  ParticipantCategory,
  ParticipantProfile,
  RegistrationReviewStatus,
  StaffRole,
} from '../../types/platform';

export type RegistrationSection =
  | 'participants'
  | 'registrations'
  | 'verification'
  | 'checkin'
  | 'hostel'
  | 'regionalAttendance'
  | 'groupAttendance'
  | 'reports'
  | 'governance'
  | 'staffRoles';

interface RegistrationModulePanelProps {
  section: RegistrationSection;
  staffRole: StaffRole;
}

function generateProfileId(): string {
  const year = new Date().getFullYear();
  const code = Math.random()
    .toString(36)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
    .padEnd(6, '0');
  return `GTCH-${year}-${code}`;
}

export const RegistrationModulePanel: React.FC<RegistrationModulePanelProps> = ({
  section,
  staffRole,
}) => {
  const { events, user, staffSessionToken } = usePlatform();
  const [busy, setBusy] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const effectiveRoles = useMemo(() => getEffectiveRoles(staffRole), [staffRole]);
  const isCentral = isCentralOrLeadershipStaff(staffRole);
  const isSuperAdmin = isSuperAdminStaff(staffRole);
  const isRegionalScopedOnly =
    !isCentral &&
    hasStaffRole(staffRole, 'regional_leader') &&
    Boolean(staffRole.assignedRegion);
  const isHostelOnly =
    !isCentral &&
    !hasStaffRole(staffRole, 'regional_leader') &&
    !hasStaffRole(staffRole, 'group_leader') &&
    !hasStaffRole(staffRole, 'registration_officer') &&
    hasStaffRole(staffRole, 'hostel_officer');

  // Scoped server-side filters + cursor pagination
  const [regionFilter, setRegionFilter] = useState<string>(
    isRegionalScopedOnly && staffRole.assignedRegion ? staffRole.assignedRegion : 'all'
  );
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [participants, setParticipants] = useState<ParticipantProfile[]>([]);
  const [participantsCursor, setParticipantsCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreParticipants, setHasMoreParticipants] = useState(false);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [staffRoles, setStaffRoles] = useState<StaffRole[]>([]);
  const [expandedProfileId, setExpandedProfileId] = useState<string | null>(null);

  // Participant profile form
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [participantForm, setParticipantForm] = useState<Partial<ParticipantProfile>>({
    profileId: generateProfileId(),
    fullName: '',
    category: 'Youth',
    ageBandOrDob: '',
    regionNumber: staffRole.assignedRegion || 'Region 1',
    groupAssignment: staffRole.assignedGroup || 'Group A',
    hostelAssignment: '',
    passportPhotoUrl: '',
    guardianConsentRecorded: false,
    active: true,
  });
  const [csvImportText, setCsvImportText] = useState('');

  // Event registration form
  const [regForm, setRegForm] = useState({
    participantId: '',
    eventId: events[0]?.id || 'retreat-2026',
    customEventId: '',
    hostelAssignment: '',
  });
  const [reviewNotesDraft, setReviewNotesDraft] = useState<Record<string, string>>({});

  const operatorEmail = user?.email?.toLowerCase() || staffRole.email;

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = async () => {
    setBusy(true);
    try {
      const effectiveRegion =
        isRegionalScopedOnly && staffRole.assignedRegion
          ? staffRole.assignedRegion
          : regionFilter;

      // Hostel-only officers use direct single-profile lookup rather than listing all participants
      const shouldListParticipants = !isHostelOnly;

      const [pageRes, regs, logs] = await Promise.all([
        shouldListParticipants
          ? fetchScopedParticipantsPage(staffRole, {
              regionFilter: effectiveRegion,
              pageSize: 25,
            })
          : Promise.resolve({ items: [], lastDoc: null, hasMore: false }),
        !isHostelOnly
          ? fetchScopedRegistrations(staffRole, {
              eventId: eventFilter,
              regionFilter: effectiveRegion,
            })
          : Promise.resolve([]),
        fetchScopedAttendanceLogs(staffRole, {
          eventId: eventFilter,
          regionFilter: effectiveRegion,
        }),
      ]);

      setParticipants(pageRes.items);
      setParticipantsCursor(pageRes.lastDoc);
      setHasMoreParticipants(pageRes.hasMore);
      setRegistrations(regs);
      setAttendanceLogs(logs);

      if (isSuperAdmin) {
        setStaffRoles(await fetchStaffRoles());
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load registration records.');
    } finally {
      setBusy(false);
      setHasLoadedOnce(true);
    }
  };

  const loadNextParticipantsPage = async () => {
    if (!hasMoreParticipants || !participantsCursor) return;
    setBusy(true);
    try {
      const next = await fetchScopedParticipantsPage(staffRole, {
        regionFilter,
        pageSize: 25,
        cursor: participantsCursor,
      });
      setParticipants((prev) => [...prev, ...next.items]);
      setParticipantsCursor(next.lastDoc);
      setHasMoreParticipants(next.hasMore);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load next page.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [section, staffRole.email, effectiveRoles.join(','), regionFilter, eventFilter]);

  const participantById = useMemo(() => {
    const map = new Map<string, ParticipantProfile>();
    for (const p of participants) map.set(p.profileId, p);
    return map;
  }, [participants]);

  // Duplicate identity guard (same name + same region while creating new profile)
  const potentialDuplicate = useMemo(() => {
    if (isEditingExisting) return null;
    const targetName = (participantForm.fullName || '').trim().toLowerCase();
    const targetRegion = (participantForm.regionNumber || '').trim().toLowerCase();
    if (targetName.length < 3) return null;
    return (
      participants.find(
        (p) =>
          p.fullName.trim().toLowerCase() === targetName &&
          p.regionNumber.trim().toLowerCase() === targetRegion
      ) || null
    );
  }, [isEditingExisting, participantForm.fullName, participantForm.regionNumber, participants]);

  // Regional completion monitor for Central Verification
  const regionalStats = useMemo(() => {
    const map = new Map<
      string,
      { region: string; total: number; approved: number; submitted: number; corrections: number }
    >();
    for (const r of registrations) {
      const entry = map.get(r.regionNumber) || {
        region: r.regionNumber,
        total: 0,
        approved: 0,
        submitted: 0,
        corrections: 0,
      };
      entry.total += 1;
      if (r.reviewStatus === 'approved') entry.approved += 1;
      if (r.reviewStatus === 'submitted') entry.submitted += 1;
      if (r.reviewStatus === 'correction_requested') entry.corrections += 1;
      map.set(r.regionNumber, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.region.localeCompare(b.region));
  }, [registrations]);

  const inputClass =
    'w-full px-3 py-2 bg-white border border-[#0A1628]/15 text-sm text-[#0A1628] focus:border-[#D946EF] focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-[#0A1628] mb-1';

  const resetParticipantForm = () => {
    setIsEditingExisting(false);
    setParticipantForm({
      profileId: generateProfileId(),
      fullName: '',
      category: 'Youth',
      ageBandOrDob: '',
      regionNumber: staffRole.assignedRegion || 'Region 1',
      groupAssignment: staffRole.assignedGroup || 'Group A',
      hostelAssignment: '',
      passportPhotoUrl: '',
      guardianConsentRecorded: false,
      active: true,
    });
  };

  const handleBulkCsvImport = async () => {
    const lines = csvImportText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    setBusy(true);
    let imported = 0;
    try {
      for (const line of lines.slice(0, 25)) {
        const [fullName, categoryRaw, regionRaw, groupRaw, ageBand] = line
          .split(',')
          .map((s) => s.trim());
        if (!fullName) continue;
        const validCategories: ParticipantCategory[] = [
          'Junior',
          'Teen',
          'Youth',
          'Adult',
          'Leader',
          'Instrumentalist',
        ];
        const category = validCategories.includes(categoryRaw as ParticipantCategory)
          ? (categoryRaw as ParticipantCategory)
          : 'Youth';
        const profileId = generateProfileId();
        const regionNumber =
          isRegionalScopedOnly && staffRole.assignedRegion
            ? staffRole.assignedRegion
            : regionRaw || 'Region 1';

        await saveDocument(
          'participants',
          profileId,
          {
            profileId,
            fullName: fullName.slice(0, 140),
            category,
            ageBandOrDob: (ageBand || '').slice(0, 32),
            regionNumber: regionNumber.slice(0, 40),
            groupAssignment: (groupRaw || 'Group A').slice(0, 80),
            guardianConsentRecorded: false,
            active: true,
            createdByEmail: operatorEmail,
            updatedAt: new Date().toISOString(),
          },
          `Bulk imported participant ${profileId} (${fullName})`
        );
        imported += 1;
      }
      setCsvImportText('');
      await loadData();
      notify('success', `Imported ${imported} participant profile(s).`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setBusy(false);
    }
  };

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

      {/* Scope & Connectivity Strip */}
      <div className="bg-[#0A1628] text-slate-200 px-5 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          <strong className="text-[#E879F9]">Registration Portal</strong> ·{' '}
          <span className="text-white">
            {effectiveRoles.map((r) => getStaffRoleLabel(r)).join(', ')}
          </span>
          {staffRole.assignedRegion ? ` · ${staffRole.assignedRegion}` : ''}
          {staffRole.assignedGroup ? ` · ${staffRole.assignedGroup}` : ''}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] shrink-0">
          {isOnline ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">ONLINE</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300">OFFLINE</span>
            </>
          )}
        </span>
      </div>

      {/* Initial Loading Skeleton */}
      {!hasLoadedOnce && busy && section !== 'governance' && section !== 'staffRoles' ? (
        <PortalTableSkeleton rows={5} />
      ) : (
        <>

      {/* Server-Side Region & Event Scope Filters */}
      {section !== 'governance' && section !== 'staffRoles' && section !== 'hostel' && (
        <div className="bg-white border border-[#0A1628]/10 p-4 flex flex-wrap items-end gap-4">
          {isCentral && (
            <div className="min-w-[180px]">
              <label className={labelClass}>Filter Region (Server Query)</label>
              <input
                placeholder="all or Region 1"
                className={inputClass}
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value || 'all')}
              />
            </div>
          )}
          <div className="min-w-[220px] flex-1">
            <label className={labelClass}>Event / Retreat Instance</label>
            <select
              className={inputClass}
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
            >
              <option value="all">All Retreat &amp; Event Instances</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.startDate.slice(0, 4)})
                </option>
              ))}
              <option value="retreat-2026">Annual GTCH Retreat 2026 (retreat-2026)</option>
            </select>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={busy}
            className="px-4 py-2 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer h-[38px]"
          >
            Refresh Scope
          </button>
        </div>
      )}

      {/* 1. PARTICIPANT IDENTITY PROFILES */}
      {section === 'participants' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const profileId = (participantForm.profileId || generateProfileId()).toUpperCase();
                const effectiveRegion =
                  isRegionalScopedOnly && staffRole.assignedRegion
                    ? staffRole.assignedRegion
                    : participantForm.regionNumber || 'Region 1';

                await saveDocument(
                  'participants',
                  profileId,
                  {
                    profileId,
                    fullName: participantForm.fullName,
                    category: participantForm.category || 'Youth',
                    ageBandOrDob: participantForm.ageBandOrDob || '',
                    regionNumber: effectiveRegion,
                    groupAssignment: participantForm.groupAssignment || '',
                    hostelAssignment: isCentral ? participantForm.hostelAssignment || '' : '',
                    passportPhotoUrl: participantForm.passportPhotoUrl || '',
                    passportCloudinaryPublicId: participantForm.passportCloudinaryPublicId || '',
                    guardianConsentRecorded: Boolean(participantForm.guardianConsentRecorded),
                    active: true,
                    createdByEmail: operatorEmail,
                    updatedAt: new Date().toISOString(),
                  },
                  `Saved participant profile ${profileId} (${participantForm.fullName})`
                );
                resetParticipantForm();
                await loadData();
                notify('success', `Participant profile ${profileId} saved.`);
              } catch (err) {
                notify('error', err instanceof Error ? err.message : 'Unable to save participant.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                {isEditingExisting
                  ? `Update Participant Profile (${participantForm.profileId})`
                  : 'Create Persistent Digital Participant Profile'}
              </h2>
              {isEditingExisting && (
                <button
                  type="button"
                  onClick={resetParticipantForm}
                  className="text-xs font-semibold text-slate-600 hover:text-[#0A1628] cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {potentialDuplicate && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Possible duplicate identity: <strong>{potentialDuplicate.fullName}</strong>{' '}
                  already exists in {potentialDuplicate.regionNumber} ({potentialDuplicate.profileId}
                  ). Update their existing profile instead of creating a duplicate.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingExisting(true);
                    setParticipantForm(potentialDuplicate);
                  }}
                  className="px-3 py-1 bg-amber-700 text-white font-semibold cursor-pointer"
                >
                  Edit Existing Profile
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Unique Digital Profile ID *</label>
                <input
                  required
                  readOnly
                  className={`${inputClass} font-mono-tabular bg-[#F8FAFC]`}
                  value={participantForm.profileId || ''}
                />
              </div>
              <div>
                <label className={labelClass}>Full Name *</label>
                <input
                  required
                  className={inputClass}
                  value={participantForm.fullName || ''}
                  onChange={(e) =>
                    setParticipantForm({ ...participantForm, fullName: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Category *</label>
                <select
                  className={inputClass}
                  value={participantForm.category || 'Youth'}
                  onChange={(e) =>
                    setParticipantForm({
                      ...participantForm,
                      category: e.target.value as ParticipantCategory,
                    })
                  }
                >
                  <option value="Junior">Junior</option>
                  <option value="Teen">Teen</option>
                  <option value="Youth">Youth</option>
                  <option value="Adult">Adult</option>
                  <option value="Leader">Leader</option>
                  <option value="Instrumentalist">Instrumentalist</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Region Number *</label>
                <input
                  required
                  disabled={isRegionalScopedOnly}
                  className={inputClass}
                  value={participantForm.regionNumber || ''}
                  onChange={(e) =>
                    setParticipantForm({ ...participantForm, regionNumber: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Group Assignment</label>
                <input
                  className={inputClass}
                  value={participantForm.groupAssignment || ''}
                  onChange={(e) =>
                    setParticipantForm({ ...participantForm, groupAssignment: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Age Band / Date of Birth</label>
                <input
                  className={inputClass}
                  placeholder="e.g., 16-19 or 2009-04-12"
                  value={participantForm.ageBandOrDob || ''}
                  onChange={(e) =>
                    setParticipantForm({ ...participantForm, ageBandOrDob: e.target.value })
                  }
                />
              </div>
              {isCentral && (
                <div>
                  <label className={labelClass}>Hostel Assignment</label>
                  <input
                    className={inputClass}
                    placeholder="e.g., Prayer City Block B"
                    value={participantForm.hostelAssignment || ''}
                    onChange={(e) =>
                      setParticipantForm({ ...participantForm, hostelAssignment: e.target.value })
                    }
                  />
                </div>
              )}
              <div className="md:col-span-2">
                <label className={labelClass}>
                  Approved Passport Photograph (Private Authenticated Upload)
                </label>
                <div className="flex gap-2">
                  <input
                    className={inputClass}
                    placeholder="Private Cloudinary secure URL"
                    value={participantForm.passportPhotoUrl || ''}
                    onChange={(e) =>
                      setParticipantForm({ ...participantForm, passportPhotoUrl: e.target.value })
                    }
                  />
                  <label className="px-3.5 py-2 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          setBusy(true);
                          const res = await uploadImageViaSignedEndpoint(
                            file,
                            'mfmgtch/private-passports',
                            'authenticated',
                            staffSessionToken
                          );
                          setParticipantForm((prev) => ({
                            ...prev,
                            passportPhotoUrl: res.secureUrl,
                            passportCloudinaryPublicId: res.publicId,
                          }));
                          notify('success', 'Passport uploaded with authenticated access mode.');
                        } catch (err) {
                          notify('error', err instanceof Error ? err.message : 'Upload failed.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0A1628]">
              <input
                type="checkbox"
                checked={Boolean(participantForm.guardianConsentRecorded)}
                onChange={(e) =>
                  setParticipantForm({
                    ...participantForm,
                    guardianConsentRecorded: e.target.checked,
                  })
                }
              />
              <span>
                Participant / Guardian privacy consent recorded (required for Junior &amp; Teen)
              </span>
            </label>

            <div>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
              >
                {isEditingExisting ? 'Update Participant Profile' : 'Save Participant Profile'}
              </button>
            </div>
          </form>

          {/* Bulk CSV Import */}
          <div className="bg-white border border-[#0A1628]/10 p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#0A1628]">
              Bulk Regional CSV Import
            </h3>
            <p className="text-xs text-slate-600">
              One participant per line: <code>Full Name, Category, Region, Group, AgeBand</code>
            </p>
            <textarea
              rows={3}
              className={inputClass}
              placeholder="Samuel Adeyemi, Teen, Region 1, Group A, 15-17"
              value={csvImportText}
              onChange={(e) => setCsvImportText(e.target.value)}
            />
            <button
              type="button"
              disabled={busy || !csvImportText.trim()}
              onClick={handleBulkCsvImport}
              className="px-4 py-2 bg-[#0A1628] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Import Participants
            </button>
          </div>

          {/* Scoped Directory with Expandable Cross-Event History + Cursor Pagination */}
          <div className="bg-white border border-[#0A1628]/10 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#0A1628]/12 text-xs text-slate-500 bg-[#F8FAFC]">
                  <th className="py-3 px-4">Profile ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Region / Group</th>
                  <th className="py-3 px-4">Current Event Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0A1628]/8">
                {participants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No participant profiles in your authorised scope yet.
                    </td>
                  </tr>
                ) : (
                  participants.map((p) => {
                    const pRegs = registrations.filter((r) => r.participantId === p.profileId);
                    const pLogs = attendanceLogs.filter((l) => l.participantId === p.profileId);
                    const latestReg = pRegs[0];
                    const expanded = expandedProfileId === p.profileId;
                    return (
                      <React.Fragment key={p.id}>
                        <tr>
                          <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0A1628]">
                            {p.profileId}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#0A1628]">{p.fullName}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{p.category}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {p.regionNumber} {p.groupAssignment ? `· ${p.groupAssignment}` : ''}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">
                            {latestReg ? (
                              <span>
                                {latestReg.eventTitle || latestReg.eventId} ·{' '}
                                <strong className="uppercase">{latestReg.reviewStatus}</strong>
                              </span>
                            ) : (
                              <span className="text-slate-400">Not registered yet</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right space-x-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedProfileId(expanded ? null : p.profileId)
                              }
                              className="text-xs font-semibold text-slate-600 hover:text-[#0A1628] inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>History ({pRegs.length})</span>
                              {expanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsEditingExisting(true);
                                setParticipantForm(p);
                              }}
                              className="text-xs font-semibold text-[#D946EF] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="bg-[#F8FAFC]">
                            <td colSpan={6} className="px-4 py-3 text-xs text-slate-700 space-y-1">
                              <div>
                                <strong>Hostel:</strong> {p.hostelAssignment || 'Unassigned'} ·{' '}
                                <strong>Age/DOB:</strong> {p.ageBandOrDob || 'Not recorded'} ·{' '}
                                <strong>Consent:</strong>{' '}
                                {p.guardianConsentRecorded ? 'Recorded' : 'Pending'} ·{' '}
                                <strong>Passport:</strong>{' '}
                                {p.passportPhotoUrl ? 'Uploaded' : 'Missing'}
                              </div>
                              <div>
                                <strong>Event Participation History:</strong>{' '}
                                {pRegs.length === 0
                                  ? 'None recorded yet.'
                                  : pRegs
                                      .map(
                                        (r) => `${r.eventTitle || r.eventId} (${r.reviewStatus})`
                                      )
                                      .join(' · ')}
                              </div>
                              <div>
                                <strong>Attendance Logs:</strong> {pLogs.length} record(s) across
                                events.
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>

            {hasMoreParticipants && (
              <div className="p-4 border-t border-[#0A1628]/10 text-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={loadNextParticipantsPage}
                  className="px-4 py-2 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer"
                >
                  Load Next 25 Participants
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. REGIONAL EVENT REGISTRATION */}
      {section === 'registrations' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                ['Submitted', registrations.filter((r) => r.reviewStatus === 'submitted').length],
                ['Approved', registrations.filter((r) => r.reviewStatus === 'approved').length],
                [
                  'Corrections',
                  registrations.filter((r) => r.reviewStatus === 'correction_requested').length,
                ],
                ['Rejected', registrations.filter((r) => r.reviewStatus === 'rejected').length],
              ] as const
            ).map(([label, count]) => (
              <div key={label} className="bg-white border border-[#0A1628]/10 p-3.5">
                <div className="text-slate-500">{label}</div>
                <div className="font-mono-tabular text-xl font-bold text-[#0A1628]">{count}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const participant = participantById.get(regForm.participantId);
              if (!participant) {
                notify('error', 'Select an existing participant profile to prevent duplicates.');
                return;
              }
              const targetEventId = (regForm.customEventId || regForm.eventId).trim();
              const evt = events.find((ev) => ev.id === targetEventId);
              const regId = `${targetEventId}_${participant.profileId}`.replace(
                /[^a-zA-Z0-9_-]/g,
                ''
              );
              setBusy(true);
              try {
                await saveDocument(
                  'eventRegistrations',
                  regId,
                  {
                    participantId: participant.profileId,
                    participantName: participant.fullName,
                    eventId: targetEventId,
                    eventTitle: evt?.title || targetEventId,
                    regionNumber: participant.regionNumber,
                    groupAssignment: participant.groupAssignment || '',
                    hostelAssignment:
                      regForm.hostelAssignment || participant.hostelAssignment || '',
                    reviewStatus: 'submitted',
                    reviewNotes: '',
                    submittedByEmail: operatorEmail,
                    updatedAt: new Date().toISOString(),
                  },
                  `Submitted event registration for ${participant.profileId} to ${evt?.title || targetEventId}`
                );
                await loadData();
                notify('success', `Registration submitted for ${participant.fullName}.`);
              } catch (err) {
                notify('error', err instanceof Error ? err.message : 'Submission failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Link Returning / New Participant to Event Instance
            </h2>
            <p className="text-xs text-slate-600">
              Returning participants are always linked by their existing persistent Profile ID.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Participant Profile *</label>
                <select
                  required
                  className={inputClass}
                  value={regForm.participantId}
                  onChange={(e) => setRegForm({ ...regForm, participantId: e.target.value })}
                >
                  <option value="">Select participant...</option>
                  {participants.map((p) => (
                    <option key={p.id} value={p.profileId}>
                      {p.profileId} — {p.fullName} ({p.regionNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Retreat / Event Instance *</label>
                <select
                  className={inputClass}
                  value={regForm.eventId}
                  onChange={(e) => setRegForm({ ...regForm, eventId: e.target.value })}
                >
                  <option value="retreat-2026">Annual GTCH Retreat 2026 (retreat-2026)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Custom Retreat / Programme ID (Optional)</label>
                <input
                  className={inputClass}
                  placeholder="e.g., retreat-2027-prayer-city"
                  value={regForm.customEventId}
                  onChange={(e) => setRegForm({ ...regForm, customEventId: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Requested Hostel</label>
                <input
                  className={inputClass}
                  value={regForm.hostelAssignment}
                  onChange={(e) => setRegForm({ ...regForm, hostelAssignment: e.target.value })}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
            >
              Submit Regional Registration
            </button>
          </form>

          <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
            {registrations.map((r) => (
              <div
                key={r.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-sm text-[#0A1628]">
                    {r.participantName || r.participantId}{' '}
                    <span className="font-mono-tabular text-xs text-slate-500">
                      ({r.participantId})
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {r.eventTitle || r.eventId} · {r.regionNumber} · Status:{' '}
                    <strong className="uppercase text-[#0A1628]">{r.reviewStatus}</strong>
                  </div>
                  {r.reviewNotes && (
                    <div className="text-xs text-amber-800 mt-1">Reviewer Note: {r.reviewNotes}</div>
                  )}
                </div>
                {(r.reviewStatus === 'correction_requested' || r.reviewStatus === 'draft') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const { id, ...rest } = r;
                        await saveDocument(
                          'eventRegistrations',
                          id,
                          {
                            ...rest,
                            reviewStatus: 'submitted',
                            reviewNotes: 'Corrected and resubmitted by regional leader.',
                            submittedByEmail: operatorEmail,
                            updatedAt: new Date().toISOString(),
                          },
                          `Resubmitted corrected registration for ${r.participantId}`
                        );
                        await loadData();
                        notify('success', `Resubmitted registration for ${r.participantId}.`);
                      } catch (err) {
                        notify('error', err instanceof Error ? err.message : 'Resubmit failed.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3.5 py-1.5 bg-[#0A1628] text-white text-xs font-semibold cursor-pointer self-start sm:self-auto"
                  >
                    Resubmit for Review
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. CENTRAL VERIFICATION QUEUE + REGIONAL COMPLETION MONITOR */}
      {section === 'verification' && (
        <div className="space-y-6">
          {regionalStats.length > 0 && (
            <div className="bg-white border border-[#0A1628]/10 p-6 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#0A1628]">
                Regional Completion Monitor
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#0A1628]/12 text-slate-500 bg-[#F8FAFC]">
                      <th className="py-2 px-3">Region</th>
                      <th className="py-2 px-3">Total</th>
                      <th className="py-2 px-3">Approved</th>
                      <th className="py-2 px-3">Pending</th>
                      <th className="py-2 px-3">Corrections</th>
                      <th className="py-2 px-3">Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0A1628]/8">
                    {regionalStats.map((s) => (
                      <tr key={s.region}>
                        <td className="py-2 px-3 font-semibold text-[#0A1628]">{s.region}</td>
                        <td className="py-2 px-3 font-mono-tabular">{s.total}</td>
                        <td className="py-2 px-3 font-mono-tabular text-emerald-700">
                          {s.approved}
                        </td>
                        <td className="py-2 px-3 font-mono-tabular">{s.submitted}</td>
                        <td className="py-2 px-3 font-mono-tabular text-amber-700">
                          {s.corrections}
                        </td>
                        <td className="py-2 px-3 font-mono-tabular font-semibold">
                          {s.total > 0 ? Math.round((s.approved / s.total) * 100) : 0}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Central Registration Verification Queue
            </h2>
            {registrations.length === 0 ? (
              <p className="text-sm text-slate-500">No regional submissions waiting for review.</p>
            ) : (
              <div className="divide-y divide-[#0A1628]/10">
                {registrations.map((reg) => {
                  const profile = participantById.get(reg.participantId);
                  const missingFlags: string[] = [];
                  if (!profile?.passportPhotoUrl) missingFlags.push('Missing Passport Photo');
                  if (!profile?.groupAssignment && !reg.groupAssignment)
                    missingFlags.push('Missing Group');
                  if (!profile?.ageBandOrDob) missingFlags.push('Missing Age/DOB');
                  if (
                    (profile?.category === 'Junior' || profile?.category === 'Teen') &&
                    !profile?.guardianConsentRecorded
                  ) {
                    missingFlags.push('Missing Guardian Consent (Minor)');
                  }

                  const updateReview = async (
                    reviewStatus: RegistrationReviewStatus,
                    defaultNote: string
                  ) => {
                    setBusy(true);
                    try {
                      const { id, ...rest } = reg;
                      const note = (reviewNotesDraft[reg.id] || defaultNote).trim();
                      await saveDocument(
                        'eventRegistrations',
                        id,
                        {
                          ...rest,
                          reviewStatus,
                          reviewNotes: note,
                          reviewedByEmail: operatorEmail,
                          updatedAt: new Date().toISOString(),
                        },
                        `Marked registration ${reg.participantId} as ${reviewStatus}`
                      );
                      await loadData();
                      notify(
                        'success',
                        `Registration ${reg.participantId} updated to ${reviewStatus}.`
                      );
                    } catch (err) {
                      notify('error', err instanceof Error ? err.message : 'Update failed.');
                    } finally {
                      setBusy(false);
                    }
                  };

                  return (
                    <div key={reg.id} className="py-5 space-y-3">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="flex items-start gap-4">
                          {profile?.passportPhotoUrl ? (
                            <img
                              src={profile.passportPhotoUrl}
                              alt={reg.participantName || reg.participantId}
                              loading="lazy"
                              decoding="async"
                              className="w-14 h-14 object-cover border border-[#0A1628]/15 shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 bg-amber-50 border border-amber-200 flex items-center justify-center text-[10px] text-amber-800 text-center px-1 shrink-0">
                              No Photo
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-sm text-[#0A1628]">
                              {reg.participantName || reg.participantId}{' '}
                              <span className="font-mono-tabular text-xs text-slate-500">
                                ({reg.participantId})
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {reg.eventTitle || reg.eventId} · {reg.regionNumber} · Status:{' '}
                              <strong className="uppercase text-[#0A1628]">
                                {reg.reviewStatus}
                              </strong>
                            </div>
                            {missingFlags.length > 0 && (
                              <div className="text-xs text-amber-800 mt-1">
                                Completeness flags: {missingFlags.join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>

                        {isCentral && (
                          <div className="flex flex-col gap-2 md:min-w-[300px]">
                            <input
                              placeholder="Reviewer note (optional for approve, recommended for corrections)"
                              className={inputClass}
                              value={reviewNotesDraft[reg.id] ?? reg.reviewNotes ?? ''}
                              onChange={(e) =>
                                setReviewNotesDraft((prev) => ({
                                  ...prev,
                                  [reg.id]: e.target.value,
                                }))
                              }
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  updateReview('approved', 'Verified by Central GTCH Team')
                                }
                                className="px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  updateReview(
                                    'correction_requested',
                                    missingFlags.length > 0
                                      ? `Please resolve: ${missingFlags.join(', ')}`
                                      : 'Please verify passport photo and group assignment.'
                                  )
                                }
                                className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Request Correction
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  updateReview('rejected', 'Incomplete verification details')
                                }
                                className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4-10. OPERATIONS, ATTENDANCE, REPORTS, GOVERNANCE & STAFF ROLES */}
      {(section === 'checkin' ||
        section === 'hostel' ||
        section === 'regionalAttendance' ||
        section === 'groupAttendance' ||
        section === 'reports' ||
        section === 'governance' ||
        section === 'staffRoles') && (
        <OperationsAndAttendanceViews
          section={section}
          staffRole={staffRole}
          operatorEmail={operatorEmail}
          events={events}
          selectedEventId={eventFilter}
          isOnline={isOnline}
          busy={busy}
          setBusy={setBusy}
          notify={notify}
          reloadData={loadData}
          participants={participants}
          registrations={registrations}
          attendanceLogs={attendanceLogs}
          staffRoles={staffRoles}
        />
      )}
        </>
      )}
    </div>
  );
};
