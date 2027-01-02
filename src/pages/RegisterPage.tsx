import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Calendar, Check } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { resolveEventState } from '../lib/contentService';
import { buildLoginUrl } from '../lib/authRedirect';
import { PageHeroHeader } from '../components/PageHeroHeader';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  AccessVerificationMockup,
  BiometricEnrolmentMockup,
  CentralVerificationMockup,
  RegionalRegistrationMockup,
} from '../components/registration/RegistrationStepMockups';

const STEPS = [
  {
    number: '01',
    title: 'Regional Registration',
    caption: 'Submit participant details.',
    Mockup: RegionalRegistrationMockup,
  },
  {
    number: '02',
    title: 'Central Verification',
    caption: 'Review and approve details.',
    Mockup: CentralVerificationMockup,
  },
  {
    number: '03',
    title: 'Biometric Enrolment',
    caption: 'Verify identity on arrival.',
    Mockup: BiometricEnrolmentMockup,
  },
  {
    number: '04',
    title: 'Access Verification',
    caption: 'Confirm access and attendance.',
    Mockup: AccessVerificationMockup,
  },
];

const ESSENTIAL_NOTES = [
  'Participants register through their regional coordinators.',
  'Returning participants retain their existing Profile IDs.',
  'Parent or guardian consent applies to Junior and Teen participants.',
  'Regional coordinators can contact GTCH administration for assistance.',
];

const EASE_EDITORIAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const RegisterPage: React.FC = () => {
  const { events } = usePlatform();

  usePageMeta({
    title: 'Programme & Retreat Registration | MFM Guitar Choir',
    description:
      'Complete MFM Guitar Choir programme and retreat registration in 4 easy steps through your regional coordinator.',
  });

  const activeEvents = events.filter((evt) => {
    const state = resolveEventState(evt);
    return state === 'upcoming' || state === 'ongoing';
  });

  return (
    <div className="pt-16 sm:pt-18 bg-[#FFFFFF]">
      {/* Atmospheric Visual Hero Band */}
      <PageHeroHeader
        title="Complete Registration in"
        accentTitle="4 Easy Steps!"
        backgroundImage="/images/gtch-youth-guitarists.webp"
        backgroundAlt="MFM Guitar Choir youth and junior guitarists during ministry service"
        imagePosition="object-center lg:object-[72%_25%]"
        compact
        rightSlot={
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
            className="flex flex-wrap lg:justify-end items-center gap-3"
          >
            <Link
              to={buildLoginUrl('/admin?domain=reg&section=registrations')}
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors"
            >
              <span>Sign in to Register</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/programmes#guidelines"
              className="inline-flex items-center gap-2 px-5 py-3.5 border border-white/25 bg-[#0A1628]/55 text-white text-sm font-semibold hover:bg-white/10 transition-colors"
            >
              <span>GTCH Guidelines</span>
            </Link>
          </motion.div>
        }
      />

      {/* Active Registration Cycles (Shown when upcoming/ongoing events exist) */}
      {activeEvents.length > 0 && (
        <section className="bg-[#1a2847] text-white py-6 border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="divide-y divide-white/10">
              {activeEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <h2 className="font-display text-lg font-semibold text-white">{evt.title}</h2>
                    <span className="text-xs text-slate-300 inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#E879F9]" />
                      <span className="font-mono-tabular">{evt.startDate}</span>
                      <span>· {evt.venue}</span>
                    </span>
                  </div>
                  <Link
                    to={buildLoginUrl('/admin?domain=reg&section=registrations')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D946EF] text-white text-xs font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] transition-colors self-start sm:self-auto shrink-0"
                  >
                    <span>Sign in to Register</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Four-Step Visual Device Sequence */}
      <section className="bg-[#F8FAFC] py-16 lg:py-22 border-b border-[#0A1628]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6 items-stretch">
            {STEPS.map((step, index) => {
              const MockupComponent = step.Mockup;
              return (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: index * 0.08, ease: EASE_EDITORIAL }}
                  className="group flex flex-col justify-between bg-white border border-[#0A1628]/10 p-6 transition-transform duration-200 hover:-translate-y-1"
                >
                  {/* Visual Device Stage */}
                  <div className="min-h-[215px] flex items-center justify-center py-4 mb-5 bg-[#F8FAFC] border border-[#0A1628]/6 px-3">
                    <MockupComponent />
                  </div>

                  {/* Minimal Step Label */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-sm font-bold text-[#D946EF]">
                        {step.number}
                      </span>
                      <span className="h-px flex-1 bg-[#0A1628]/10" />
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#0A1628]">
                      {step.title}
                    </h2>
                    <p className="text-sm text-slate-600">{step.caption}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Essential Participant Notes (Compact & Low-Text) */}
      <section className="bg-[#FFFFFF] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm text-[#0A1628] flex-1">
            {ESSENTIAL_NOTES.map((note) => (
              <li key={note} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#D946EF] mt-0.5 shrink-0" />
                <span>{note}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/connect"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#1a2847] transition-colors"
            >
              <span>Contact Administration</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
