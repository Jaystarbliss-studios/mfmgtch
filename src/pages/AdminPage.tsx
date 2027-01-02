import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ChevronDown, LogOut, Shield } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  getEffectiveRoles,
  getStaffRoleLabel,
  hasAnyStaffRole,
  isSuperAdminStaff,
  roleCanManageCms,
} from '../lib/contentService';
import { buildLoginUrl } from '../lib/authRedirect';
import { CmsManagerPanel, type CmsSection } from '../components/admin/CmsManagerPanel';
import {
  RegistrationModulePanel,
  type RegistrationSection,
} from '../components/admin/RegistrationModulePanel';
import { PortalFullSkeleton } from '../components/admin/PortalSkeleton';
import { usePageMeta } from '../hooks/usePageMeta';
import type { StaffRoleType } from '../types/platform';

type WorkspaceKey = 'overview' | 'registration' | 'content' | 'admin';

type NavTarget =
  | {
      workspace: WorkspaceKey;
      group: string;
      domain: 'cms';
      section: CmsSection;
      label: string;
      description: string;
      requiresCms?: boolean;
    }
  | {
      workspace: WorkspaceKey;
      group: string;
      domain: 'reg';
      section: RegistrationSection;
      label: string;
      description: string;
      roles: StaffRoleType[];
    };

const ALL_NAV_ITEMS: NavTarget[] = [
  // Overview
  {
    workspace: 'overview',
    group: 'Overview',
    domain: 'cms',
    section: 'overview',
    label: 'Overview',
    description: 'Platform status, cache refresh, and recent activity',
    requiresCms: true,
  },

  // Workspace: Registration & Events (Ordered by real event workflow)
  {
    workspace: 'registration',
    group: 'Registration',
    domain: 'reg',
    section: 'participants',
    label: 'Participants',
    description: 'Digital profile directory & IDs',
    roles: ['super_admin', 'leadership', 'central_management', 'regional_leader'],
  },
  {
    workspace: 'registration',
    group: 'Registration',
    domain: 'reg',
    section: 'registrations',
    label: 'Event Registration',
    description: 'Submit & manage event enrolments',
    roles: ['super_admin', 'leadership', 'central_management', 'regional_leader'],
  },
  {
    workspace: 'registration',
    group: 'Registration',
    domain: 'reg',
    section: 'verification',
    label: 'Central Verification',
    description: 'Review & approve submissions',
    roles: ['super_admin', 'leadership', 'central_management'],
  },
  {
    workspace: 'registration',
    group: 'On-Site Operations',
    domain: 'reg',
    section: 'checkin',
    label: 'Arrival Check-In',
    description: 'Verify identity on arrival',
    roles: ['super_admin', 'leadership', 'central_management', 'registration_officer'],
  },
  {
    workspace: 'registration',
    group: 'On-Site Operations',
    domain: 'reg',
    section: 'hostel',
    label: 'Hostel Access',
    description: 'Confirm hostel allocation & entry',
    roles: ['super_admin', 'leadership', 'central_management', 'hostel_officer'],
  },
  {
    workspace: 'registration',
    group: 'Attendance & Reports',
    domain: 'reg',
    section: 'regionalAttendance',
    label: 'Regional Roll',
    description: 'Track regional attendance',
    roles: ['super_admin', 'leadership', 'central_management', 'regional_leader'],
  },
  {
    workspace: 'registration',
    group: 'Attendance & Reports',
    domain: 'reg',
    section: 'groupAttendance',
    label: 'Group Roll',
    description: 'Track group attendance',
    roles: ['super_admin', 'leadership', 'central_management', 'group_leader'],
  },
  {
    workspace: 'registration',
    group: 'Attendance & Reports',
    domain: 'reg',
    section: 'reports',
    label: 'Attendance Reports',
    description: 'Export summaries & metrics',
    roles: ['super_admin', 'leadership', 'central_management', 'regional_leader', 'group_leader'],
  },

  // Workspace: Website Content (Grouped logically into 3 clean buckets)
  {
    workspace: 'content',
    group: 'Media & Publishing',
    domain: 'cms',
    section: 'videos',
    label: 'Videos & Live',
    description: 'Video archive & live broadcast override',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Media & Publishing',
    domain: 'cms',
    section: 'music',
    label: 'Music Archive',
    description: 'Releases, albums & tracklists',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Media & Publishing',
    domain: 'cms',
    section: 'events',
    label: 'Events & Programmes',
    description: 'Calendar, retreats & programmes',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Media & Publishing',
    domain: 'cms',
    section: 'blog',
    label: 'News & Blog',
    description: 'Official announcements & articles',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Media & Publishing',
    domain: 'cms',
    section: 'gallery',
    label: 'Gallery',
    description: 'Photographic archive',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Choir Profile',
    domain: 'cms',
    section: 'leadership',
    label: 'Leadership',
    description: 'Ministry leadership profiles',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Choir Profile',
    domain: 'cms',
    section: 'milestones',
    label: 'Milestones',
    description: 'Historical timeline',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Choir Profile',
    domain: 'cms',
    section: 'globalReach',
    label: 'Global Reach',
    description: 'Regional & international presence',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Choir Profile',
    domain: 'cms',
    section: 'testimonies',
    label: 'Testimonies',
    description: 'Approved testimonies',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Choir Profile',
    domain: 'cms',
    section: 'guidelines',
    label: 'Guidelines',
    description: 'Choir conduct & guidelines',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Channels & Assets',
    domain: 'cms',
    section: 'social',
    label: 'Social Links',
    description: 'Verified streaming & social links',
    requiresCms: true,
  },
  {
    workspace: 'content',
    group: 'Channels & Assets',
    domain: 'cms',
    section: 'media',
    label: 'Media Library',
    description: 'Uploaded photography & assets',
    requiresCms: true,
  },

  // Workspace: Administration (System, Staff Accounts & Governance in one place)
  {
    workspace: 'admin',
    group: 'System & Access',
    domain: 'reg',
    section: 'staffRoles',
    label: 'Staff Accounts',
    description: 'Manage staff roles & access codes',
    roles: ['super_admin'],
  },
  {
    workspace: 'admin',
    group: 'System & Access',
    domain: 'cms',
    section: 'settings',
    label: 'Site Settings',
    description: 'Homepage copy, YouTube & banners',
    requiresCms: true,
  },
  {
    workspace: 'admin',
    group: 'System & Access',
    domain: 'reg',
    section: 'governance',
    label: 'Privacy Policy',
    description: 'Data protection & consent policy',
    roles: [
      'super_admin',
      'leadership',
      'central_management',
      'regional_leader',
      'group_leader',
      'registration_officer',
      'hostel_officer',
    ],
  },
  {
    workspace: 'admin',
    group: 'System & Access',
    domain: 'cms',
    section: 'audit',
    label: 'Audit Logs',
    description: 'Administrative change history',
    requiresCms: true,
  },
];

const WORKSPACE_META: Array<{ key: WorkspaceKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'registration', label: 'Registration & Events' },
  { key: 'content', label: 'Website Content' },
  { key: 'admin', label: 'Administration' },
];

export const AdminPage: React.FC = () => {
  const { authReady, user, staffRole, authMethod, logout } = usePlatform();

  usePageMeta({
    title: 'MFM GTCH Staff Portal | Authorised Personnel Only',
    description: 'Authorised staff administration and registration portal for MFM Guitar Choir.',
    noIndex: true,
  });

  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const canUseCms = roleCanManageCms(staffRole);
  const superAdmin = isSuperAdminStaff(staffRole);
  const effectiveRoles = getEffectiveRoles(staffRole);

  const allowedItems = useMemo(() => {
    if (!staffRole) return [];
    return ALL_NAV_ITEMS.filter((item) => {
      if (item.domain === 'cms') return canUseCms;
      return hasAnyStaffRole(staffRole, item.roles);
    });
  }, [staffRole, canUseCms]);

  const availableWorkspaces = useMemo(() => {
    return WORKSPACE_META.filter((ws) => allowedItems.some((item) => item.workspace === ws.key));
  }, [allowedItems]);

  const [activeKey, setActiveKey] = useState<string>('cms:overview');

  // Sync URL query params (?domain=reg&section=registrations etc.)
  useEffect(() => {
    if (allowedItems.length === 0) return;
    const requestedDomain = searchParams.get('domain');
    const requestedSection = searchParams.get('section');

    if (requestedDomain && requestedSection) {
      const exact = allowedItems.find(
        (item) => item.domain === requestedDomain && item.section === requestedSection
      );
      if (exact) {
        setActiveKey(`${exact.domain}:${exact.section}`);
        return;
      }
    }

    if (requestedDomain) {
      const byDomain = allowedItems.find((item) => item.domain === requestedDomain);
      if (byDomain) {
        setActiveKey(`${byDomain.domain}:${byDomain.section}`);
        return;
      }
    }

    const stillAllowed = allowedItems.some((item) => `${item.domain}:${item.section}` === activeKey);
    if (!stillAllowed) {
      const first = allowedItems[0];
      setActiveKey(`${first.domain}:${first.section}`);
    }
  }, [searchParams, allowedItems, activeKey]);

  const activeItem = useMemo(() => {
    return (
      allowedItems.find((item) => `${item.domain}:${item.section}` === activeKey) ||
      allowedItems[0] ||
      null
    );
  }, [allowedItems, activeKey]);

  const selectItem = (item: NavTarget) => {
    setActiveKey(`${item.domain}:${item.section}`);
    const next = new URLSearchParams(searchParams);
    next.set('domain', item.domain);
    next.set('section', item.section);
    setSearchParams(next, { replace: true });
  };

  const selectWorkspace = (workspace: WorkspaceKey) => {
    const firstInWorkspace = allowedItems.find((item) => item.workspace === workspace);
    if (firstInWorkspace) {
      selectItem(firstInWorkspace);
    }
  };

  // Group items inside the active workspace
  const workspaceGroups = useMemo(() => {
    if (!activeItem) return [];
    const itemsInWs = allowedItems.filter((item) => item.workspace === activeItem.workspace);
    const map = new Map<string, NavTarget[]>();
    itemsInWs.forEach((item) => {
      const existing = map.get(item.group) || [];
      existing.push(item);
      map.set(item.group, existing);
    });
    return Array.from(map.entries());
  }, [allowedItems, activeItem]);

  // Quick-jump items shown cleanly on Overview
  const overviewShortcuts = useMemo(() => {
    const preferredSections = ['registrations', 'verification', 'videos', 'events', 'staffRoles'];
    return preferredSections
      .map((sec) => allowedItems.find((item) => item.section === sec))
      .filter((item): item is NavTarget => Boolean(item))
      .slice(0, 4);
  }, [allowedItems]);

  // Skeleton loader while verifying session
  if (!authReady) {
    return <PortalFullSkeleton />;
  }

  // Protected route guard: redirect unauthenticated or unauthorised users to /login with destination preserved
  if (!staffRole || !activeItem) {
    const requestedTarget = `${location.pathname}${location.search}`;
    return <Navigate to={buildLoginUrl(requestedTarget)} replace />;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const identityLabel = user?.email || staffRole.email;
  const activeWorkspaceLabel =
    WORKSPACE_META.find((w) => w.key === activeItem.workspace)?.label || 'Portal';
  const showSidebar = activeItem.workspace !== 'overview' && workspaceGroups.length > 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* 1. Compact Top Staff Identity Bar */}
      <header className="bg-[#0A1628] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/images/logo.png"
              alt="MFM Guitar Choir"
              loading="lazy"
              decoding="async"
              className="w-8 h-8 rounded-full object-cover bg-white p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                  MFM GTCH Staff Portal
                </h1>
                {staffRole.accountId && (
                  <span className="font-mono-tabular text-[11px] text-[#E879F9] shrink-0">
                    {staffRole.accountId}
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-white font-medium truncate">{identityLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#E879F9]">
                  {effectiveRoles.map((r) => getStaffRoleLabel(r)).join(' · ')}
                </span>
                {staffRole.assignedRegion && <span>· {staffRole.assignedRegion}</span>}
                {staffRole.assignedGroup && <span>· {staffRole.assignedGroup}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/15 text-xs font-medium text-slate-300 hover:text-white hover:border-white/35 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Website</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Clean Top-Level Workspace Switcher */}
      <nav
        aria-label="Staff portal workspaces"
        className="bg-white border-b border-[#0A1628]/10 sticky top-0 z-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-1 sm:gap-2">
            {availableWorkspaces.map((ws) => {
              const isCurrent = activeItem.workspace === ws.key;
              return (
                <button
                  key={ws.key}
                  type="button"
                  onClick={() => selectWorkspace(ws.key)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`relative px-3.5 sm:px-4 py-3.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isCurrent
                      ? 'text-[#0A1628] font-semibold'
                      : 'text-slate-500 hover:text-[#0A1628]'
                  }`}
                >
                  <span>{ws.label}</span>
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#D946EF]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {authMethod === 'access_code' && !user && (
            <div className="hidden md:inline-flex items-center gap-1.5 text-[11px] text-slate-500 shrink-0">
              <Shield className="w-3.5 h-3.5 text-[#D946EF]" />
              <span>Access code session</span>
            </div>
          )}
        </div>
      </nav>

      {/* 3. Decluttered Workspace Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {showSidebar ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Compact Mobile/Tablet Section Picker */}
            <div className="lg:hidden">
              <label
                htmlFor="mobile-portal-section"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
              >
                {activeWorkspaceLabel} Section
              </label>
              <div className="relative">
                <select
                  id="mobile-portal-section"
                  value={`${activeItem.domain}:${activeItem.section}`}
                  onChange={(e) => {
                    const target = allowedItems.find(
                      (item) => `${item.domain}:${item.section}` === e.target.value
                    );
                    if (target) selectItem(target);
                  }}
                  className="w-full h-10 pl-3.5 pr-9 bg-white border border-[#0A1628]/15 text-sm font-medium text-[#0A1628] appearance-none focus:border-[#D946EF] focus:outline-none"
                >
                  {workspaceGroups.map(([groupName, groupItems]) => (
                    <optgroup key={groupName} label={groupName}>
                      {groupItems.map((item) => (
                        <option
                          key={`${item.domain}:${item.section}`}
                          value={`${item.domain}:${item.section}`}
                        >
                          {item.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Clean Focused Desktop Sidebar (Shows ONLY the active workspace's grouped items) */}
            <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#0A1628]/10 p-4 space-y-5 sticky top-16">
              {workspaceGroups.map(([groupName, groupItems], idx) => (
                <div
                  key={groupName}
                  className={idx > 0 ? 'pt-4 border-t border-[#0A1628]/8' : ''}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
                    {groupName}
                  </div>
                  <nav className="space-y-0.5">
                    {groupItems.map((item) => {
                      const isCurrent =
                        activeItem.domain === item.domain && activeItem.section === item.section;
                      return (
                        <button
                          key={`${item.domain}:${item.section}`}
                          type="button"
                          onClick={() => selectItem(item)}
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
              ))}
            </aside>

            {/* Active Panel Content */}
            <motion.section
              key={`${activeItem.domain}-${activeItem.section}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="lg:col-span-9 min-w-0 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#0A1628]/10">
                <div>
                  <div className="text-[11px] font-medium text-slate-400">
                    {activeWorkspaceLabel} / {activeItem.group}
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0A1628]">
                    {activeItem.label}
                  </h2>
                </div>
                <p className="text-xs text-slate-500">{activeItem.description}</p>
              </div>

              {activeItem.domain === 'cms' ? (
                <CmsManagerPanel section={activeItem.section} isSuperAdmin={superAdmin} />
              ) : (
                <RegistrationModulePanel section={activeItem.section} staffRole={staffRole} />
              )}
            </motion.section>
          </div>
        ) : (
          /* Clean Full-Width Overview Workspace */
          <motion.div
            key="overview-workspace"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="max-w-5xl mx-auto space-y-6"
          >
            {overviewShortcuts.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {overviewShortcuts.map((shortcut) => (
                  <button
                    key={`${shortcut.domain}:${shortcut.section}`}
                    type="button"
                    onClick={() => selectItem(shortcut)}
                    className="group text-left bg-white border border-[#0A1628]/10 hover:border-[#D946EF] p-4 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0A1628] group-hover:text-[#D946EF] transition-colors">
                        {shortcut.label}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#D946EF] transition-colors shrink-0" />
                    </div>
                    <span className="text-xs text-slate-500 leading-snug">
                      {shortcut.description}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <CmsManagerPanel section="overview" isSuperAdmin={superAdmin} />
          </motion.div>
        )}
      </main>
    </div>
  );
};
