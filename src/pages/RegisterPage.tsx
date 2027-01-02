import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  Fingerprint,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { resolveEventState } from '../lib/contentService';
import { usePageMeta } from '../hooks/usePageMeta';

const REGISTRATION_STEPS = [
  {
    step: '01',
    title: 'Persistent Digital Profile ID',
    detail:
      'Regional leaders register each participant once with a unique GTCH Profile ID (GTCH-YYYY-XXXXXX), category, region, group, and private passport photograph. Returning members are never recreated each year.',
  },
  {
    step: '02',
    title: 'Event & Retreat Instance Linkage',
    detail:
      'For every New Year Retreat, Mid-Year Retreat, National Guitar Training, or special programme, regional leaders link returning and new profiles directly to that event instance.',
  },
  {
    step: '03',
    title: 'Central GTCH Verification',
    detail:
      'Central management reviews regional submissions, verifies passport photographs and guardian consent for Junior and Teen participants, and approves or requests corrections.',
  },
  {
    step: '04',
    title: 'Prayer City Check-In & Hostel Access',
    detail:
      'At Prayer City, authorised registration and hostel officers verify arriving participants by Profile ID and approved identity verification methods before granting event and hostel clearance.',
  },
];

const ROLE_PORTAL_LINKS = [
  {
    role: 'Regional Leaders',
    summary: 'Add or update regional participant profiles, upload passports, bulk CSV import, and submit event registrations.',
    to: '/admin?domain=reg&section=registrations',
    action: 'Open Regional Registration',
    icon: Users,
  },
  {
    role: 'Central GTCH Verification Team',
    summary: 'Review regional completion progress, verify passport photos, flag missing fields, and approve or request corrections.',
    to: '/admin?domain=reg&section=verification',
    action: 'Open Verification Queue',
    icon: ShieldCheck,
  },
  {
    role: 'Prayer City Check-In Officers',
    summary: 'Verify arriving participants on site with biometric adapter or manual identity fallback and offline check-in queue.',
    to: '/admin?domain=reg&section=checkin',
    action: 'Open Check-In Desk',
    icon: Fingerprint,
  },
  {
    role: 'Hostel Access Officers',
    summary: 'Confirm authorised hostel assignments using privacy-safe single-profile lookup without exposing unrelated records.',
    to: '/admin?domain=reg&section=hostel',
    action: 'Open Hostel Verification',
    icon: Lock,
  },
  {
    role: 'Group Leaders',
    summary: 'Manage attendance rolls strictly for assigned group members and review multi-year participation history.',
    to: '/admin?domain=reg&section=groupAttendance',
    action: 'Open Group Attendance',
    icon: UserCheck,
  },
];

export const RegisterPage: React.FC = () => {
  const { events } = usePlatform();

  usePageMeta({
    title: 'Programme & Retreat Registration | MFM Guitar Choir',
    description:
      'Register for MFM Guitar Choir retreats, National Guitar Training, and annual programmes through regional leaders and the protected GTCH digital registration portal.',
  });

  const activeEvents = events.filter((evt) => {
    const state = resolveEventState(evt);
    return state === 'upcoming' || state === 'ongoing';
  });

  return (
    <div className="pt-16 sm:pt-18">
      {/* Header Band */}
      <section className="bg-[#0A1628] text-white py-18 lg:py-24 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-5">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E879F9]">
              Programmes &amp; Retreats
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-white leading-tight">
              GTCH Programme &amp; Retreat Registration
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Centralised digital registration for MFM Guitar Choir annual retreats, National
              Guitar Training, and special programmes—coordinated through authorised regional
              leaders with strict participant privacy protection.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                to="/admin?domain=reg&section=registrations"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors"
              >
                <Lock className="w-4 h-4" />
                <span>Sign In to Registration Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/programmes#guidelines"
                className="inline-flex items-center gap-2 px-6 py-3.5 border border-white/25 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
              >
                <span>Read GTCH Guidelines</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Active Registration Instances (If Any Published in CMS) */}
      {activeEvents.length > 0 && (
        <section className="bg-[#1a2847] text-white py-10 border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E879F9]">
              Open &amp; Upcoming Registration Cycles
            </div>
            <div className="divide-y divide-white/10">
              {activeEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h2 className="font-display text-xl font-semibold text-white">{evt.title}</h2>
                    <div className="text-xs text-slate-300 mt-1 flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#E879F9]" />
                      <span className="font-mono-tabular">{evt.startDate}</span>
                      <span>· {evt.venue}</span>
                    </div>
                  </div>
                  <Link
                    to="/admin?domain=reg&section=registrations"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D946EF] text-white text-xs font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors self-start sm:self-auto"
                  >
                    <span>Register Participants</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How Registration Works */}
      <section className="bg-[#FFFFFF] py-16 lg:py-22 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
              How It Works
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
              Four-Stage Digital Registration Workflow
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {REGISTRATION_STEPS.map((item) => (
              <div
                key={item.step}
                className="border-t-2 border-[#0A1628]/15 pt-5 space-y-2.5"
              >
                <div className="font-mono-tabular text-lg font-semibold text-[#D946EF]">
                  {item.step}
                </div>
                <h3 className="font-display text-xl font-semibold text-[#0A1628] leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Authorised Staff & Leader Direct Access */}
      <section className="bg-[#F8FAFC] py-16 lg:py-22 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#0A1628]/10">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF] mb-2">
                Authorised Personnel Access
              </p>
              <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
                Direct Registration &amp; Attendance Desks
              </h2>
            </div>
            <p className="text-xs text-slate-600 max-w-md">
              Participant records are protected behind role-based Google authentication. Select
              your operational desk below to sign in.
            </p>
          </div>

          <div className="divide-y divide-[#0A1628]/10">
            {ROLE_PORTAL_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.role}
                  className="py-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 max-w-2xl">
                    <div className="w-10 h-10 bg-[#0A1628] text-[#E879F9] flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#0A1628]">
                        {item.role}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{item.summary}</p>
                    </div>
                  </div>
                  <Link
                    to={item.to}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#D946EF] transition-colors shrink-0 self-start md:self-center"
                  >
                    <span>{item.action}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guidance for Choir Members & Parents */}
      <section className="bg-[#FFFFFF] py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D946EF]">
              For Choir Members &amp; Parents
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#0A1628]">
              How Individual Participants Register
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Individual choir members do not need a staff account to participate. Submit your
              details through your MFM regional Guitar Choir coordinator so your profile is
              verified and linked to your region before arriving at Prayer City.
            </p>
            <ul className="space-y-3 pt-2 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#D946EF] mt-1 shrink-0" />
                <span>
                  Provide a clear recent passport photograph and your MFM Region number to your
                  regional coordinator.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#D946EF] mt-1 shrink-0" />
                <span>
                  Junior and Teen participants require signed parent or guardian consent before
                  central verification approval.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#D946EF] mt-1 shrink-0" />
                <span>
                  Keep your assigned GTCH Digital Profile ID safe—it connects your attendance and
                  retreat history across subsequent years.
                </span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5 bg-[#0A1628] text-white p-7 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-white">
              Need Regional Coordination Help?
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              If you are a new guitarist looking to join the MFM Guitar Choir or a regional
              coordinator requesting portal access credentials, reach out to MFM Guitar Choir
              administration directly.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/connect"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D946EF] text-white text-xs font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors"
              >
                <span>Contact Administration</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/programmes/retreats"
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-white/25 text-white text-xs font-semibold hover:bg-white/10 transition-colors"
              >
                <span>Retreat Archive</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
