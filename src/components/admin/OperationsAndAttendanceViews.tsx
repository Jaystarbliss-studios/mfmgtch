import React, { useMemo, useState } from 'react';
import {
  CloudOff,
  Download,
  FileText,
  Fingerprint,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  fetchParticipantByProfileId,
  makeSafeDocId,
  saveDocument,
} from '../../lib/contentService';
import {
  getBiometricAdapter,
  type BiometricAdapterMode,
} from '../../lib/biometricAdapter';
import type {
  AttendanceLog,
  EventItem,
  EventRegistration,
  ParticipantProfile,
  StaffRole,
  StaffRoleType,
} from '../../types/platform';

const OFFLINE_QUEUE_KEY = 'gtch_offline_checkin_queue_v1';

interface OfflineCheckInToken {
  queueId: string;
  participantId: string;
  eventId: string;
  station: string;
  verificationMethod: BiometricAdapterMode;
  verificationResult: 'verified' | 'flagged' | 'denied';
  recordedAt: string;
}

function readOfflineQueue(): OfflineCheckInToken[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineCheckInToken[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: OfflineCheckInToken[]): void {
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export interface OperationsAndAttendanceViewsProps {
  section:
    | 'checkin'
    | 'hostel'
    | 'regionalAttendance'
    | 'groupAttendance'
    | 'reports'
    | 'governance'
    | 'staffRoles';
  staffRole: StaffRole;
  operatorEmail: string;
  events: EventItem[];
  selectedEventId: string;
  isOnline: boolean;
  busy: boolean;
  setBusy: (value: boolean) => void;
  notify: (type: 'success' | 'error', text: string) => void;
  reloadData: () => Promise<void>;
  participants: ParticipantProfile[];
  registrations: EventRegistration[];
  attendanceLogs: AttendanceLog[];
  staffRoles: StaffRole[];
}

export const OperationsAndAttendanceViews: React.FC<OperationsAndAttendanceViewsProps> = ({
  section,
  staffRole,
  operatorEmail,
  events,
  selectedEventId,
  isOnline,
  busy,
  setBusy,
  notify,
  reloadData,
  participants,
  registrations,
  attendanceLogs,
  staffRoles,
}) => {
  const isSuperAdmin = staffRole.role === 'super_admin';
  const activeEventId =
    selectedEventId !== 'all' ? selectedEventId : events[0]?.id || 'retreat-2026';

  // On-site check-in & offline queue state
  const [checkInProfileId, setCheckInProfileId] = useState('');
  const [checkInEventId, setCheckInEventId] = useState(activeEventId);
  const [checkInStation, setCheckInStation] = useState('Prayer City Main Gate Station 1');
  const [adapterMode, setAdapterMode] = useState<BiometricAdapterMode>('dev_biometric_adapter');
  const [lookedUpCheckInProfile, setLookedUpCheckInProfile] =
    useState<ParticipantProfile | null>(null);
  const [lastCheckInOutcome, setLastCheckInOutcome] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineCheckInToken[]>(() =>
    readOfflineQueue()
  );

  // Hostel direct lookup state (privacy-safe single-profile lookup)
  const [hostelQueryId, setHostelQueryId] = useState('');
  const [hostelStation, setHostelStation] = useState('Hostel Block A Desk');
  const [hostelLookupProfile, setHostelLookupProfile] = useState<ParticipantProfile | null>(null);
  const [hostelLookupAttempted, setHostelLookupAttempted] = useState(false);

  // Reports filter state
  const [reportTypeFilter, setReportTypeFilter] = useState<
    'all' | AttendanceLog['checkInType']
  >('all');

  // Staff role form (Super Admin only)
  const [staffForm, setStaffForm] = useState<Partial<StaffRole>>({
    email: '',
    displayName: '',
    role: 'regional_leader',
    assignedRegion: 'Region 1',
    assignedGroup: '',
    active: true,
  });

  const inputClass =
    'w-full px-3 py-2 bg-white border border-[#0A1628]/15 text-sm text-[#0A1628] focus:border-[#D946EF] focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-[#0A1628] mb-1';

  const participantHistoryMap = useMemo(() => {
    const map = new Map<string, { eventCount: number; eventLabels: string[]; checkIns: number }>();
    for (const reg of registrations) {
      const existing = map.get(reg.participantId) || {
        eventCount: 0,
        eventLabels: [],
        checkIns: 0,
      };
      const label = reg.eventTitle || reg.eventId;
      if (!existing.eventLabels.includes(label)) {
        existing.eventLabels.push(label);
        existing.eventCount += 1;
      }
      map.set(reg.participantId, existing);
    }
    for (const log of attendanceLogs) {
      const existing = map.get(log.participantId) || {
        eventCount: 0,
        eventLabels: [],
        checkIns: 0,
      };
      existing.checkIns += 1;
      map.set(log.participantId, existing);
    }
    return map;
  }, [registrations, attendanceLogs]);

  const filteredReportLogs = useMemo(() => {
    if (reportTypeFilter === 'all') return attendanceLogs;
    return attendanceLogs.filter((l) => l.checkInType === reportTypeFilter);
  }, [attendanceLogs, reportTypeFilter]);

  const handleSyncOfflineQueue = async () => {
    if (offlineQueue.length === 0) return;
    setBusy(true);
    let synced = 0;
    const remaining: OfflineCheckInToken[] = [];
    try {
      for (const item of offlineQueue) {
        try {
          const logId = makeSafeDocId('chk');
          await saveDocument(
            'attendanceLogs',
            logId,
            {
              participantId: item.participantId,
              participantName: '',
              eventId: item.eventId,
              regionNumber: '',
              groupAssignment: '',
              checkInType: 'central_checkin',
              verificationMethod: item.verificationMethod,
              verificationResult: item.verificationResult,
              station: `${item.station} (Offline Synced)`,
              operatorEmail,
              recordedAt: item.recordedAt,
            },
            `Synced offline check-in token for ${item.participantId}`
          );
          synced += 1;
        } catch {
          remaining.push(item);
        }
      }
      writeOfflineQueue(remaining);
      setOfflineQueue(remaining);
      await reloadData();
      if (remaining.length === 0) {
        notify('success', `Synced ${synced} offline check-in token(s) to Firestore.`);
      } else {
        notify(
          'error',
          `Synced ${synced} token(s); ${remaining.length} remained queued due to connectivity.`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportReportsCsv = () => {
    const header = [
      'Recorded At',
      'Profile ID',
      'Participant Name',
      'Event ID',
      'Region',
      'Group',
      'Attendance Type',
      'Verification Method',
      'Result',
      'Station',
      'Operator',
    ];
    const rows = filteredReportLogs.map((l) =>
      [
        l.recordedAt,
        l.participantId,
        l.participantName || '',
        l.eventId,
        l.regionNumber || '',
        l.groupAssignment || '',
        l.checkInType,
        l.verificationMethod,
        l.verificationResult,
        l.station,
        l.operatorEmail,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gtch-attendance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const recordRosterAttendance = async (
    participant: ParticipantProfile,
    checkInType: 'regional_attendance' | 'group_attendance',
    stationLabel: string
  ) => {
    setBusy(true);
    try {
      const logId = makeSafeDocId(checkInType === 'regional_attendance' ? 'regatt' : 'grpatt');
      await saveDocument(
        'attendanceLogs',
        logId,
        {
          participantId: participant.profileId,
          participantName: participant.fullName,
          eventId: activeEventId,
          regionNumber: participant.regionNumber,
          groupAssignment: participant.groupAssignment || '',
          checkInType,
          verificationMethod: 'manual_id_fallback',
          verificationResult: 'verified',
          station: stationLabel,
          operatorEmail,
          recordedAt: new Date().toISOString(),
        },
        `Recorded ${checkInType} for ${participant.profileId}`
      );
      await reloadData();
      notify('success', `Marked present: ${participant.fullName} (${participant.profileId})`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to record attendance.');
    } finally {
      setBusy(false);
    }
  };

  // 1. ON-SITE PRAYER CITY CHECK-IN + BIOMETRIC ADAPTER + OFFLINE QUEUE
  if (section === 'checkin') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const normalizedId = checkInProfileId.trim().toUpperCase();
            if (!normalizedId) return;
            setBusy(true);
            try {
              const adapter = getBiometricAdapter(adapterMode);
              const outcome = await adapter.verifyParticipant({
                participantProfileId: normalizedId,
                eventId: checkInEventId,
                station: checkInStation,
              });
              setLastCheckInOutcome(outcome.message);

              if (!isOnline) {
                const token: OfflineCheckInToken = {
                  queueId: makeSafeDocId('off'),
                  participantId: normalizedId,
                  eventId: checkInEventId,
                  station: checkInStation,
                  verificationMethod: outcome.method,
                  verificationResult: outcome.result,
                  recordedAt: outcome.verifiedAt,
                };
                const next = [token, ...offlineQueue];
                writeOfflineQueue(next);
                setOfflineQueue(next);
                notify(
                  'success',
                  `Offline token queued for ${normalizedId}. Sync when network returns.`
                );
                return;
              }

              const profile =
                lookedUpCheckInProfile?.profileId === normalizedId
                  ? lookedUpCheckInProfile
                  : await fetchParticipantByProfileId(normalizedId).catch(() => null);
              setLookedUpCheckInProfile(profile);

              const logId = makeSafeDocId('chk');
              await saveDocument(
                'attendanceLogs',
                logId,
                {
                  participantId: normalizedId,
                  participantName: profile?.fullName || '',
                  eventId: checkInEventId,
                  regionNumber: profile?.regionNumber || '',
                  groupAssignment: profile?.groupAssignment || '',
                  checkInType: 'central_checkin',
                  verificationMethod: outcome.method,
                  verificationResult: outcome.result,
                  station: checkInStation,
                  operatorEmail,
                  recordedAt: outcome.verifiedAt,
                },
                `Prayer City check-in (${outcome.result}) for ${normalizedId}`
              );
              await reloadData();
              notify(
                outcome.result === 'verified' ? 'success' : 'error',
                `Check-in logged: ${outcome.result.toUpperCase()} (${normalizedId})`
              );
            } catch (err) {
              // Automatic offline fallback if write fails due to network loss
              const fallbackToken: OfflineCheckInToken = {
                queueId: makeSafeDocId('off'),
                participantId: normalizedId,
                eventId: checkInEventId,
                station: checkInStation,
                verificationMethod: adapterMode,
                verificationResult: 'flagged',
                recordedAt: new Date().toISOString(),
              };
              const next = [fallbackToken, ...offlineQueue];
              writeOfflineQueue(next);
              setOfflineQueue(next);
              notify(
                'error',
                `${err instanceof Error ? err.message : 'Write failed.'} Minimal token queued locally for retry.`
              );
            } finally {
              setBusy(false);
            }
          }}
          className="bg-white border border-[#0A1628]/10 p-6 space-y-5"
        >
          <div className="flex items-start gap-3">
            <Fingerprint className="w-6 h-6 text-[#D946EF] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                On-Site Prayer City Check-In &amp; Biometric Adapter
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Decoupled <code>BiometricDeviceAdapter</code> workflow. Raw fingerprints and
                biometric templates are never captured or stored in Firestore or browser storage.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Participant Profile ID *</label>
              <div className="flex gap-2">
                <input
                  required
                  placeholder="GTCH-2026-XXXXXX"
                  className={`${inputClass} font-mono-tabular uppercase`}
                  value={checkInProfileId}
                  onChange={(e) => setCheckInProfileId(e.target.value)}
                />
                <button
                  type="button"
                  disabled={busy || !checkInProfileId.trim()}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const found = await fetchParticipantByProfileId(checkInProfileId);
                      setLookedUpCheckInProfile(found);
                      if (!found) notify('error', `No profile found for ${checkInProfileId}`);
                    } catch (err) {
                      notify('error', err instanceof Error ? err.message : 'Lookup failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-3.5 py-2 bg-[#0A1628] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Lookup</span>
                </button>
              </div>
            </div>
            <div>
              <label className={labelClass}>Verification Adapter *</label>
              <select
                className={inputClass}
                value={adapterMode}
                onChange={(e) => setAdapterMode(e.target.value as BiometricAdapterMode)}
              >
                <option value="dev_biometric_adapter">
                  Development / Testing Adapter (Non-Production)
                </option>
                <option value="manual_id_fallback">
                  Manual Identity &amp; Passport Verification Fallback
                </option>
                <option value="vendor_sdk_adapter">
                  Vendor Hardware Scanner SDK Bridge (Physical Scanner Required)
                </option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Event / Retreat Instance *</label>
              <input
                required
                className={inputClass}
                value={checkInEventId}
                onChange={(e) => setCheckInEventId(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Check-In Station *</label>
              <input
                required
                className={inputClass}
                value={checkInStation}
                onChange={(e) => setCheckInStation(e.target.value)}
              />
            </div>
          </div>

          {lookedUpCheckInProfile && (
            <div className="p-4 bg-[#F8FAFC] border border-[#0A1628]/12 flex items-center gap-4">
              {lookedUpCheckInProfile.passportPhotoUrl ? (
                <img
                  src={lookedUpCheckInProfile.passportPhotoUrl}
                  alt={lookedUpCheckInProfile.fullName}
                  className="w-16 h-16 object-cover border border-[#0A1628]/15 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 bg-amber-50 border border-amber-200 flex items-center justify-center text-[10px] text-amber-800 text-center px-1 shrink-0">
                  No Photo
                </div>
              )}
              <div className="text-xs space-y-0.5">
                <div className="text-sm font-semibold text-[#0A1628]">
                  {lookedUpCheckInProfile.fullName}{' '}
                  <span className="font-mono-tabular text-slate-500">
                    ({lookedUpCheckInProfile.profileId})
                  </span>
                </div>
                <div className="text-slate-600">
                  {lookedUpCheckInProfile.category} · {lookedUpCheckInProfile.regionNumber} ·{' '}
                  {lookedUpCheckInProfile.groupAssignment || 'No Group'} · Hostel:{' '}
                  <strong>{lookedUpCheckInProfile.hostelAssignment || 'Unassigned'}</strong>
                </div>
              </div>
            </div>
          )}

          {lastCheckInOutcome && (
            <div className="p-3.5 bg-[#F8FAFC] border border-[#0A1628]/15 text-xs text-[#0A1628]">
              {lastCheckInOutcome}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
          >
            {isOnline ? 'Verify & Record Check-In' : 'Queue Offline Check-In Token'}
          </button>
        </form>

        {/* Offline Check-In Queue Panel */}
        <div className="bg-white border border-[#0A1628]/10 p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CloudOff className="w-4 h-4 text-[#0A1628]" />
              <h3 className="font-display text-lg font-semibold text-[#0A1628]">
                Offline Check-In Queue ({offlineQueue.length})
              </h3>
            </div>
            <button
              type="button"
              disabled={busy || offlineQueue.length === 0 || !isOnline}
              onClick={handleSyncOfflineQueue}
              className="px-3.5 py-1.5 bg-[#0A1628] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Queued Check-Ins</span>
            </button>
          </div>
          <p className="text-xs text-slate-600">
            Stores only minimal non-sensitive check-in tokens (Profile ID, event ID, station,
            adapter mode, result, timestamp) in local browser storage during Prayer City network
            outages. No photos, dates of birth, or biometric data are cached.
          </p>
          {offlineQueue.length > 0 && (
            <div className="divide-y divide-[#0A1628]/8 text-xs">
              {offlineQueue.map((item) => (
                <div key={item.queueId} className="py-2 flex justify-between gap-2">
                  <span className="font-mono-tabular font-semibold text-[#0A1628]">
                    {item.participantId} · {item.eventId} · {item.station}
                  </span>
                  <span className="font-mono-tabular text-slate-500">
                    {item.verificationResult.toUpperCase()} · {item.recordedAt.slice(11, 19)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Check-In Logs */}
        <div className="bg-white border border-[#0A1628]/10 p-6">
          <h3 className="font-display text-lg font-semibold text-[#0A1628] mb-3">
            Recent Verification Logs
          </h3>
          <div className="divide-y divide-[#0A1628]/8 text-xs">
            {attendanceLogs.slice(0, 15).map((log) => (
              <div
                key={log.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono-tabular font-semibold text-[#0A1628]">
                    {log.participantId}
                  </span>
                  <span className="text-slate-600 ml-2">
                    {log.checkInType} · {log.verificationMethod} · {log.station} · {log.operatorEmail}
                  </span>
                </div>
                <div className="font-mono-tabular text-slate-500">
                  {log.verificationResult.toUpperCase()} ·{' '}
                  {log.recordedAt.slice(0, 19).replace('T', ' ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 2. HOSTEL ACCESS VERIFICATION (SINGLE-RECORD PRIVACY LOOKUP)
  if (section === 'hostel') {
    return (
      <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#D946EF] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Hostel Access Verification Desk
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Direct single-record lookup by Participant Profile ID. Hostel officers verify only the
              presenting participant&rsquo;s authorised hostel without browsing unrelated records.
            </p>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!hostelQueryId.trim()) return;
            setBusy(true);
            setHostelLookupAttempted(true);
            try {
              const found = await fetchParticipantByProfileId(hostelQueryId);
              setHostelLookupProfile(found);
            } catch (err) {
              notify('error', err instanceof Error ? err.message : 'Hostel lookup failed.');
              setHostelLookupProfile(null);
            } finally {
              setBusy(false);
            }
          }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className={labelClass}>Participant Profile ID *</label>
            <input
              required
              placeholder="GTCH-2026-XXXXXX"
              className={`${inputClass} font-mono-tabular uppercase`}
              value={hostelQueryId}
              onChange={(e) => setHostelQueryId(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Hostel Checkpoint Station *</label>
            <input
              required
              className={inputClass}
              value={hostelStation}
              onChange={(e) => setHostelStation(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 bg-[#0A1628] text-white text-sm font-semibold cursor-pointer h-[38px]"
          >
            Look Up Profile
          </button>
        </form>

        {hostelLookupProfile ? (
          <div className="p-5 bg-[#F8FAFC] border border-[#0A1628]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {hostelLookupProfile.passportPhotoUrl ? (
                <img
                  src={hostelLookupProfile.passportPhotoUrl}
                  alt={hostelLookupProfile.fullName}
                  className="w-16 h-16 object-cover border border-[#0A1628]/15 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 bg-amber-50 border border-amber-200 flex items-center justify-center text-[10px] text-amber-800 text-center px-1 shrink-0">
                  No Photo
                </div>
              )}
              <div>
                <div className="font-semibold text-base text-[#0A1628]">
                  {hostelLookupProfile.fullName}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Profile:{' '}
                  <span className="font-mono-tabular">{hostelLookupProfile.profileId}</span> ·
                  Category: {hostelLookupProfile.category} · Region:{' '}
                  {hostelLookupProfile.regionNumber}
                </div>
                <div className="text-xs mt-1 text-[#0A1628]">
                  Assigned Hostel:{' '}
                  <strong>{hostelLookupProfile.hostelAssignment || 'Not Assigned'}</strong>
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const logId = makeSafeDocId('hst');
                  await saveDocument(
                    'attendanceLogs',
                    logId,
                    {
                      participantId: hostelLookupProfile.profileId,
                      participantName: hostelLookupProfile.fullName,
                      eventId: activeEventId,
                      regionNumber: hostelLookupProfile.regionNumber,
                      groupAssignment: hostelLookupProfile.groupAssignment || '',
                      checkInType: 'hostel_access',
                      verificationMethod: 'manual_id_fallback',
                      verificationResult: hostelLookupProfile.hostelAssignment
                        ? 'verified'
                        : 'flagged',
                      station: hostelStation,
                      operatorEmail,
                      recordedAt: new Date().toISOString(),
                    },
                    `Hostel access verification for ${hostelLookupProfile.profileId}`
                  );
                  await reloadData();
                  notify('success', 'Hostel access verification recorded.');
                } catch (err) {
                  notify('error', err instanceof Error ? err.message : 'Unable to log check.');
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2 bg-[#D946EF] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Confirm Hostel Entry
            </button>
          </div>
        ) : (
          hostelLookupAttempted && (
            <p className="text-xs text-slate-500">
              No participant profile found matching <strong>{hostelQueryId.toUpperCase()}</strong>.
            </p>
          )
        )}
      </div>
    );
  }

  // 3. REGIONAL ATTENDANCE
  if (section === 'regionalAttendance') {
    const markedSet = new Set(
      attendanceLogs
        .filter((l) => l.checkInType === 'regional_attendance' && l.eventId === activeEventId)
        .map((l) => l.participantId)
    );
    return (
      <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Users className="w-6 h-6 text-[#D946EF] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Regional Attendance Roll
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Active event: <span className="font-mono-tabular font-semibold">{activeEventId}</span>{' '}
              · Scoped to {staffRole.assignedRegion || 'all authorised regions'}.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#0A1628]/10">
          {participants.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No regional participants loaded.</p>
          ) : (
            participants.map((p) => {
              const present = markedSet.has(p.profileId);
              return (
                <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold text-sm text-[#0A1628]">{p.fullName}</div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono-tabular">{p.profileId}</span> · {p.category} ·{' '}
                      {p.regionNumber} · {p.groupAssignment || 'Unassigned'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      recordRosterAttendance(
                        p,
                        'regional_attendance',
                        `Regional Roll (${p.regionNumber})`
                      )
                    }
                    className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      present
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#0A1628] text-white hover:bg-[#D946EF]'
                    }`}
                  >
                    {present ? 'Present (Log Again)' : 'Mark Regional Present'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // 4. GROUP ATTENDANCE WITH MULTI-YEAR PARTICIPATION HISTORY
  if (section === 'groupAttendance') {
    const markedSet = new Set(
      attendanceLogs
        .filter((l) => l.checkInType === 'group_attendance' && l.eventId === activeEventId)
        .map((l) => l.participantId)
    );
    return (
      <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
        <div className="flex items-start gap-3">
          <UserCheck className="w-6 h-6 text-[#D946EF] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Group Attendance &amp; Multi-Year History
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Group leaders manage only members assigned to their group (
              {staffRole.assignedGroup || 'All Groups'}). Displays cumulative multi-event
              participation history per profile ID.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#0A1628]/10">
          {participants.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No group members assigned yet.</p>
          ) : (
            participants.map((p) => {
              const history = participantHistoryMap.get(p.profileId);
              const present = markedSet.has(p.profileId);
              return (
                <div
                  key={p.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#0A1628]">{p.fullName}</div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono-tabular">{p.profileId}</span> · {p.regionNumber} ·{' '}
                      {p.groupAssignment || 'Unassigned'}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      History: {history?.eventCount || 0} event(s) registered ·{' '}
                      {history?.checkIns || 0} attendance record(s)
                      {history && history.eventLabels.length > 0
                        ? ` (${history.eventLabels.slice(0, 3).join(', ')})`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      recordRosterAttendance(
                        p,
                        'group_attendance',
                        `Group Roll (${p.groupAssignment || 'General'})`
                      )
                    }
                    className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer self-start sm:self-auto ${
                      present
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#0A1628] text-white hover:bg-[#D946EF]'
                    }`}
                  >
                    {present ? 'Marked Present' : 'Mark Group Present'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // 5. HISTORICAL ATTENDANCE REPORTS + CSV EXPORT
  if (section === 'reports') {
    const counts = {
      central: attendanceLogs.filter((l) => l.checkInType === 'central_checkin').length,
      hostel: attendanceLogs.filter((l) => l.checkInType === 'hostel_access').length,
      regional: attendanceLogs.filter((l) => l.checkInType === 'regional_attendance').length,
      group: attendanceLogs.filter((l) => l.checkInType === 'group_attendance').length,
    };

    return (
      <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileText className="w-6 h-6 text-[#D946EF] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
                Historical Attendance Reports
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Scoped event attendance history across central check-in, hostel access, regional
                roll, and group attendance.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportReportsCsv}
            disabled={filteredReportLogs.length === 0}
            className="px-4 py-2 bg-[#0A1628] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filteredReportLogs.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-[#F8FAFC] border border-[#0A1628]/10">
            <div className="text-slate-500">Central Check-In</div>
            <div className="font-mono-tabular text-xl font-bold text-[#0A1628]">
              {counts.central}
            </div>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#0A1628]/10">
            <div className="text-slate-500">Hostel Access</div>
            <div className="font-mono-tabular text-xl font-bold text-[#0A1628]">
              {counts.hostel}
            </div>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#0A1628]/10">
            <div className="text-slate-500">Regional Roll</div>
            <div className="font-mono-tabular text-xl font-bold text-[#0A1628]">
              {counts.regional}
            </div>
          </div>
          <div className="p-3 bg-[#F8FAFC] border border-[#0A1628]/10">
            <div className="text-slate-500">Group Attendance</div>
            <div className="font-mono-tabular text-xl font-bold text-[#0A1628]">
              {counts.group}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'All Records'],
              ['central_checkin', 'Central Check-In'],
              ['hostel_access', 'Hostel Access'],
              ['regional_attendance', 'Regional Roll'],
              ['group_attendance', 'Group Attendance'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setReportTypeFilter(val)}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                reportTypeFilter === val
                  ? 'bg-[#D946EF] text-white'
                  : 'bg-[#F8FAFC] text-[#0A1628] border border-[#0A1628]/12'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto border border-[#0A1628]/10">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#0A1628]/12 text-slate-500">
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Profile ID</th>
                <th className="py-2.5 px-3">Event</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Station</th>
                <th className="py-2.5 px-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A1628]/8">
              {filteredReportLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No attendance records match the current scope and filter.
                  </td>
                </tr>
              ) : (
                filteredReportLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-600">
                      {log.recordedAt.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular font-semibold text-[#0A1628]">
                      {log.participantId}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{log.eventId}</td>
                    <td className="py-2.5 px-3 text-slate-700">{log.checkInType}</td>
                    <td className="py-2.5 px-3 text-slate-600">{log.station}</td>
                    <td className="py-2.5 px-3 font-semibold uppercase text-[#0A1628]">
                      {log.verificationResult}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 6. PRIVACY, CONSENT & RETENTION POLICY GOVERNANCE
  if (section === 'governance') {
    return (
      <div className="bg-white border border-[#0A1628]/10 p-6 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-[#D946EF] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
              Privacy, Consent, Retention &amp; Pre-Activation Governance
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Operational safeguards enforced across the GTCH Digital Registration &amp; Attendance
              module.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700 leading-relaxed">
          <div className="p-4 bg-[#F8FAFC] border border-[#0A1628]/10 space-y-1.5">
            <h3 className="font-semibold text-sm text-[#0A1628]">1. Public / Private Isolation</h3>
            <p>
              Participant profiles, event registrations, attendance logs, and staff role records
              reside in strictly authenticated Firestore collections completely isolated from the
              public MFM Guitar Choir website.
            </p>
          </div>
          <div className="p-4 bg-[#F8FAFC] border border-[#0A1628]/10 space-y-1.5">
            <h3 className="font-semibold text-sm text-[#0A1628]">
              2. Minor Protection &amp; Guardian Consent
            </h3>
            <p>
              Junior and Teen participants require documented parent/guardian privacy consent before
              central approval. Missing consent is automatically flagged in the verification queue.
            </p>
          </div>
          <div className="p-4 bg-[#F8FAFC] border border-[#0A1628]/10 space-y-1.5">
            <h3 className="font-semibold text-sm text-[#0A1628]">
              3. Biometric &amp; Passport Photo Safeguards
            </h3>
            <p>
              Raw fingerprint images and biometric templates are never stored in Firestore or local
              storage. Passport photos upload to Cloudinary with <code>authenticated</code> private
              access mode only.
            </p>
          </div>
          <div className="p-4 bg-[#F8FAFC] border border-[#0A1628]/10 space-y-1.5">
            <h3 className="font-semibold text-sm text-[#0A1628]">
              4. Retention, Deletion &amp; Staging Activation
            </h3>
            <p>
              Profile IDs persist across retreat cycles to prevent duplicate identities. Removal or
              deactivation requests are audited under Super Admin control. Keep this module in
              staging until GTCH leadership formally signs off for live Prayer City deployment.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 7. STAFF ROLES (SUPER ADMIN RBAC)
  if (section === 'staffRoles' && isSuperAdmin) {
    return (
      <div className="space-y-6">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const emailKey = (staffForm.email || '').trim().toLowerCase();
            if (!emailKey) return;
            setBusy(true);
            try {
              await saveDocument(
                'staffRoles',
                emailKey,
                {
                  email: emailKey,
                  displayName: staffForm.displayName || '',
                  role: (staffForm.role as StaffRoleType) || 'regional_leader',
                  assignedRegion: staffForm.assignedRegion || '',
                  assignedGroup: staffForm.assignedGroup || '',
                  active: Boolean(staffForm.active),
                  updatedAt: new Date().toISOString(),
                },
                `Updated RBAC staff role for ${emailKey} (${staffForm.role})`
              );
              setStaffForm({
                email: '',
                displayName: '',
                role: 'regional_leader',
                assignedRegion: 'Region 1',
                assignedGroup: '',
                active: true,
              });
              await reloadData();
              notify('success', `Staff role saved for ${emailKey}.`);
            } catch (err) {
              notify('error', err instanceof Error ? err.message : 'Unable to save staff role.');
            } finally {
              setBusy(false);
            }
          }}
          className="bg-white border border-[#0A1628]/10 p-6 space-y-4"
        >
          <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
            Manage Authorised Staff Roles (RBAC)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Staff Google Email *</label>
              <input
                required
                type="email"
                className={inputClass}
                value={staffForm.email || ''}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Full Name</label>
              <input
                className={inputClass}
                value={staffForm.displayName || ''}
                onChange={(e) => setStaffForm({ ...staffForm, displayName: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Role *</label>
              <select
                className={inputClass}
                value={staffForm.role || 'regional_leader'}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, role: e.target.value as StaffRoleType })
                }
              >
                <option value="super_admin">Super Admin</option>
                <option value="central_management">Central GTCH Management</option>
                <option value="regional_leader">Regional Leader</option>
                <option value="group_leader">Group Leader</option>
                <option value="registration_officer">Registration Verification Officer</option>
                <option value="hostel_officer">Hostel Access Officer</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Assigned Region (for Regional Leaders)</label>
              <input
                className={inputClass}
                value={staffForm.assignedRegion || ''}
                onChange={(e) => setStaffForm({ ...staffForm, assignedRegion: e.target.value })}
              />
            </div>
            <div>
              <label className={labelClass}>Assigned Group (for Group Leaders)</label>
              <input
                className={inputClass}
                value={staffForm.assignedGroup || ''}
                onChange={(e) => setStaffForm({ ...staffForm, assignedGroup: e.target.value })}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0A1628]">
                <input
                  type="checkbox"
                  checked={Boolean(staffForm.active)}
                  onChange={(e) => setStaffForm({ ...staffForm, active: e.target.checked })}
                />
                <span>Active account</span>
              </label>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold cursor-pointer"
          >
            Save Staff Role
          </button>
        </form>

        <div className="bg-white border border-[#0A1628]/10 divide-y divide-[#0A1628]/10">
          {staffRoles.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-4 text-sm">
              <div>
                <div className="font-semibold text-[#0A1628]">{r.email}</div>
                <div className="text-xs text-slate-500">
                  {r.role} {r.assignedRegion ? `· ${r.assignedRegion}` : ''}{' '}
                  {r.assignedGroup ? `· ${r.assignedGroup}` : ''} ·{' '}
                  {r.active ? 'Active' : 'Disabled'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStaffForm(r)}
                className="text-xs font-semibold text-[#D946EF] hover:underline cursor-pointer"
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};
