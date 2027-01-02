import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, LogOut, Shield } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { roleCanManageCms } from '../lib/contentService';
import { CmsManagerPanel, type CmsSection } from '../components/admin/CmsManagerPanel';
import {
  RegistrationModulePanel,
  type RegistrationSection,
} from '../components/admin/RegistrationModulePanel';
import { usePageMeta } from '../hooks/usePageMeta';

type AdminArea =
  | { domain: 'cms'; section: CmsSection; label: string }
  | { domain: 'reg'; section: RegistrationSection; label: string };

const CMS_ITEMS: Array<{ section: CmsSection; label: string }> = [
  { section: 'overview', label: 'Dashboard Overview' },
  { section: 'settings', label: 'Homepage & Settings' },
  { section: 'leadership', label: 'Leadership' },
  { section: 'milestones', label: 'History & Milestones' },
  { section: 'globalReach', label: 'Global Reach' },
  { section: 'music', label: 'Music & Discography' },
  { section: 'videos', label: 'YouTube Videos' },
  { section: 'events', label: 'Events & Programmes' },
  { section: 'blog', label: 'News & Blog' },
  { section: 'gallery', label: 'Gallery' },
  { section: 'testimonies', label: 'Testimonies' },
  { section: 'guidelines', label: 'Guidelines' },
  { section: 'social', label: 'Social Links' },
  { section: 'media', label: 'Cloudinary Media' },
  { section: 'audit', label: 'Audit Logs' },
];

const REG_ITEMS: Array<{ section: RegistrationSection; label: string; roles: string[] }> = [
  {
    section: 'participants',
    label: 'Participant Profiles',
    roles: ['super_admin', 'central_management', 'regional_leader'],
  },
  {
    section: 'registrations',
    label: 'Regional Event Registration',
    roles: ['super_admin', 'central_management', 'regional_leader'],
  },
  {
    section: 'verification',
    label: 'Central Verification',
    roles: ['super_admin', 'central_management'],
  },
  {
    section: 'checkin',
    label: 'Prayer City Check-In',
    roles: ['super_admin', 'central_management', 'registration_officer'],
  },
  {
    section: 'hostel',
    label: 'Hostel Access Check',
    roles: ['super_admin', 'central_management', 'hostel_officer'],
  },
  {
    section: 'regionalAttendance',
    label: 'Regional Attendance',
    roles: ['super_admin', 'central_management', 'regional_leader'],
  },
  {
    section: 'groupAttendance',
    label: 'Group Attendance',
    roles: ['super_admin', 'central_management', 'group_leader'],
  },
  {
    section: 'reports',
    label: 'Attendance Reports',
    roles: ['super_admin', 'central_management', 'regional_leader', 'group_leader'],
  },
  {
    section: 'governance',
    label: 'Privacy & Retention Policy',
    roles: [
      'super_admin',
      'central_management',
      'regional_leader',
      'group_leader',
      'registration_officer',
      'hostel_officer',
    ],
  },
  {
    section: 'staffRoles',
    label: 'Staff Roles (RBAC)',
    roles: ['super_admin'],
  },
];

export const AdminPage: React.FC = () => {
  const { authReady, user, staffRole, authError, signInWithGoogle, logout } = usePlatform();

  usePageMeta({
    title: 'Protected Administration & Registration Portal | MFM Guitar Choir',
    description: 'Authorised staff administration portal for MFM Guitar Choir.',
    noIndex: true,
  });

  const [searchParams] = useSearchParams();
  const canUseCms = roleCanManageCms(staffRole?.role);
  const allowedRegItems = REG_ITEMS.filter(
    (item) => staffRole && item.roles.includes(staffRole.role)
  );

  const [active, setActive] = useState<AdminArea>({
    domain: 'cms',
    section: 'overview',
    label: 'Dashboard Overview',
  });

  useEffect(() => {
    const requestedDomain = searchParams.get('domain');
    const requestedSection = searchParams.get('section');
    if (requestedDomain === 'reg') {
      const target =
        allowedRegItems.find((item) => item.section === requestedSection) || allowedRegItems[0];
      if (target) {
        setActive({ domain: 'reg', section: target.section, label: target.label });
      }
    }
  }, [searchParams, staffRole?.role]);

  const effectiveArea: AdminArea =
    active.domain === 'cms' && !canUseCms && allowedRegItems[0]
      ? {
          domain: 'reg',
          section: allowedRegItems[0].section,
          label: allowedRegItems[0].label,
        }
      : active;

  // Protected Auth Gate
  if (!authReady) {
    return (
      <div className="pt-28 pb-20 min-h-[70vh] flex items-center justify-center bg-[#F8FAFC]">
        <p className="text-sm text-slate-600">Verifying staff session...</p>
      </div>
    );
  }

  if (!user || !staffRole) {
    return (
      <div className="pt-24 pb-20 min-h-[82vh] bg-[#0A1628] text-white flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#1a2847] border border-white/12 p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#0A1628] flex items-center justify-center text-[#E879F9]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">
                GTCH Staff Portal
              </h1>
              <p className="text-xs text-slate-300">
                Protected CMS &amp; Participant Management
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Sign in with an authorised MFM Guitar Choir Google account. Access permissions and
            Firestore security rules are enforced strictly by verified email and assigned role.
          </p>

          {authError && (
            <div className="p-3.5 bg-red-950/60 border border-red-400/40 text-xs text-red-200 leading-relaxed">
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-3 px-4 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors cursor-pointer"
            >
              Sign in with Authorised Google Account
            </button>

            {user && !staffRole && (
              <button
                type="button"
                onClick={logout}
                className="w-full py-2.5 px-4 border border-white/20 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Sign out ({user.email})
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-16 sm:pt-18 min-h-screen bg-[#F8FAFC]">
      {/* Top Staff Identity Bar */}
      <div className="bg-[#0A1628] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-[#E879F9]" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-white">
                MFM Guitar Choir Administration
              </h1>
              <div className="text-xs text-slate-300">
                Signed in as <span className="text-white font-medium">{user.email}</span> · Role:{' '}
                <span className="font-mono-tabular text-[#E879F9]">{staffRole.role}</span>
                {staffRole.assignedRegion ? ` · ${staffRole.assignedRegion}` : ''}
                {staffRole.assignedGroup ? ` · ${staffRole.assignedGroup}` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/20 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer self-start sm:self-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Unified CMS + Registration Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white border border-[#0A1628]/10 p-4 space-y-6">
          {canUseCms && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
                Website CMS
              </div>
              <nav className="space-y-0.5">
                {CMS_ITEMS.map((item) => {
                  const isCurrent =
                    effectiveArea.domain === 'cms' && effectiveArea.section === item.section;
                  return (
                    <button
                      key={item.section}
                      type="button"
                      onClick={() =>
                        setActive({ domain: 'cms', section: item.section, label: item.label })
                      }
                      className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#0A1628] text-white'
                          : 'text-slate-600 hover:bg-[#F8FAFC] hover:text-[#0A1628]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {allowedRegItems.length > 0 && (
            <div className={canUseCms ? 'pt-4 border-t border-[#0A1628]/10' : ''}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
                Registration &amp; Attendance
              </div>
              <nav className="space-y-0.5">
                {allowedRegItems.map((item) => {
                  const isCurrent =
                    effectiveArea.domain === 'reg' && effectiveArea.section === item.section;
                  return (
                    <button
                      key={item.section}
                      type="button"
                      onClick={() =>
                        setActive({ domain: 'reg', section: item.section, label: item.label })
                      }
                      className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#D946EF] text-white'
                          : 'text-slate-600 hover:bg-[#F8FAFC] hover:text-[#0A1628]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}
        </aside>

        <section className="lg:col-span-9">
          {effectiveArea.domain === 'cms' ? (
            <CmsManagerPanel
              section={effectiveArea.section}
              isSuperAdmin={staffRole.role === 'super_admin'}
            />
          ) : (
            <RegistrationModulePanel
              section={effectiveArea.section}
              staffRole={staffRole}
            />
          )}
        </section>
      </div>
    </div>
  );
};
