import React from 'react';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Fingerprint, ShieldCheck, Upload } from 'lucide-react';

const LaptopFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="w-full max-w-[270px] mx-auto select-none">
    {/* Screen bezel */}
    <div className="bg-[#0A1628] p-[7px] rounded-t-lg border border-[#1a2847] shadow-lg">
      {/* Webcam dot */}
      <div className="flex justify-center mb-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-white/20" />
      </div>
      {/* Viewport */}
      <div className="bg-[#F8FAFC] rounded-[3px] overflow-hidden aspect-[16/10] flex flex-col">
        {children}
      </div>
    </div>
    {/* Metallic laptop base */}
    <div className="relative h-2.5 bg-gradient-to-b from-slate-300 to-slate-400 rounded-b-md mx-[-6px] shadow-md">
      <div className="w-10 h-1 bg-slate-500/50 rounded-b mx-auto" />
    </div>
  </div>
);

const PhoneFrame: React.FC<{ children: React.ReactNode; dark?: boolean }> = ({
  children,
  dark = false,
}) => (
  <div className="w-[144px] mx-auto select-none">
    <div className="bg-[#0A1628] p-[6px] rounded-[20px] border border-[#1a2847] shadow-lg">
      {/* Top speaker notch */}
      <div className="flex justify-center mb-1">
        <span className="w-9 h-1 rounded-full bg-white/20" />
      </div>
      {/* Screen */}
      <div
        className={`rounded-[14px] overflow-hidden aspect-[9/15] flex flex-col ${
          dark ? 'bg-[#0A1628] text-white' : 'bg-[#FFFFFF] text-[#0A1628]'
        }`}
      >
        {children}
      </div>
    </div>
  </div>
);

/** 01 — Regional Registration Laptop Mockup */
export const RegionalRegistrationMockup: React.FC = () => (
  <LaptopFrame>
    {/* Top App Header */}
    <div className="bg-[#0A1628] px-2.5 py-1.5 flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <img
          src="/images/logo.png"
          alt="GTCH"
          loading="lazy"
          decoding="async"
          className="w-3.5 h-3.5 rounded-full object-cover bg-white"
        />
        <span className="text-[8px] font-semibold tracking-wide text-white">GTCH Portal</span>
      </div>
      <span className="text-[7px] font-mono-tabular text-[#E879F9]">Region 1</span>
    </div>

    {/* Form Body */}
    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2 bg-white">
      <div className="flex items-center gap-2">
        <div className="relative w-9 h-9 shrink-0 overflow-hidden border border-[#0A1628]/15 bg-[#0A1628]">
          <img
            src="/images/gtch-choir-ensemble.webp"
            alt="Participant passport preview"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
          <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#D946EF] text-white flex items-center justify-center">
            <Upload className="w-2 h-2" />
          </span>
        </div>
        <div className="flex-1 space-y-1 min-w-0">
          <div className="h-2.5 bg-[#0A1628]/12 w-full rounded-[1px]" />
          <div className="h-2 bg-[#0A1628]/8 w-3/4 rounded-[1px]" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <div className="border border-[#0A1628]/12 px-1.5 py-1 bg-[#F8FAFC]">
          <div className="text-[6px] text-slate-400">Category</div>
          <div className="text-[7.5px] font-semibold text-[#0A1628]">Youth Choir</div>
        </div>
        <div className="border border-[#0A1628]/12 px-1.5 py-1 bg-[#F8FAFC]">
          <div className="text-[6px] text-slate-400">Group</div>
          <div className="text-[7.5px] font-semibold text-[#0A1628]">Group A</div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <span className="text-[7px] font-mono-tabular text-slate-500">Photo ready</span>
        <span className="px-2.5 py-1 bg-[#D946EF] text-white text-[7.5px] font-semibold">
          Submit
        </span>
      </div>
    </div>
  </LaptopFrame>
);

/** 02 — Central Verification Admin Laptop Mockup */
export const CentralVerificationMockup: React.FC = () => (
  <LaptopFrame>
    <div className="bg-[#0A1628] px-2.5 py-1.5 flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <ShieldCheck className="w-3 h-3 text-[#E879F9]" />
        <span className="text-[8px] font-semibold text-white">Central Review</span>
      </div>
      <span className="text-[7px] font-mono-tabular text-emerald-400">Verified</span>
    </div>

    <div className="p-2.5 flex-1 flex flex-col justify-between bg-white">
      {/* Row 1 */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#0A1628]/8">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/images/gtch-vocal-acoustic.webp"
            alt="Submitted participant"
            loading="lazy"
            decoding="async"
            className="w-7 h-7 object-cover border border-[#0A1628]/15 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[7.5px] font-semibold text-[#0A1628] truncate">GTCH-2026-4812</div>
            <div className="text-[6.5px] text-slate-500">Region 1 · Photo OK</div>
          </div>
        </div>
        <span className="px-1.5 py-0.5 bg-emerald-600 text-white text-[7px] font-semibold inline-flex items-center gap-0.5 shrink-0">
          <Check className="w-2 h-2" />
          Approve
        </span>
      </div>

      {/* Row 2 */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/images/gtch-youth-guitarists.webp"
            alt="Pending participant"
            loading="lazy"
            decoding="async"
            className="w-7 h-7 object-cover border border-[#0A1628]/15 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[7.5px] font-semibold text-[#0A1628] truncate">GTCH-2026-5091</div>
            <div className="text-[6.5px] text-slate-500">Region 4 · Consent OK</div>
          </div>
        </div>
        <span className="px-1.5 py-0.5 bg-[#1a2847] text-white text-[7px] font-semibold shrink-0">
          Review
        </span>
      </div>

      {/* Completion bar */}
      <div className="pt-1.5">
        <div className="h-1.5 w-full bg-[#0A1628]/10 overflow-hidden">
          <div className="h-full w-4/5 bg-[#D946EF]" />
        </div>
      </div>
    </div>
  </LaptopFrame>
);

/** 03 — Biometric Enrolment Smartphone Mockup */
export const BiometricEnrolmentMockup: React.FC = () => (
  <PhoneFrame dark>
    <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between border-b border-white/10">
      <span className="text-[7.5px] font-semibold text-white">Arrival Desk</span>
      <span className="text-[7px] font-mono-tabular text-[#E879F9]">ID Scan</span>
    </div>

    <div className="flex-1 px-3 py-3 flex flex-col items-center justify-between text-center">
      <div className="space-y-0.5">
        <div className="text-[8.5px] font-semibold text-white">Biometric Match</div>
        <div className="text-[7px] font-mono-tabular text-slate-400">GTCH-2026-4812</div>
      </div>

      {/* Fingerprint scanner ring with subtle scan bar */}
      <div className="relative w-16 h-16 rounded-full border-2 border-[#D946EF]/60 bg-[#1a2847] flex items-center justify-center overflow-hidden">
        <Fingerprint className="w-8 h-8 text-[#E879F9]" />
        <motion.div
          aria-hidden="true"
          animate={{ y: [-24, 24, -24] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-x-2 h-[2px] bg-[#E879F9] shadow-[0_0_8px_#D946EF]"
        />
      </div>

      <div className="w-full py-1.5 bg-[#D946EF] text-white text-[7.5px] font-semibold tracking-wide">
        Enrol Identity
      </div>
    </div>
  </PhoneFrame>
);

/** 04 — Access Verification Smartphone Mockup */
export const AccessVerificationMockup: React.FC = () => (
  <PhoneFrame>
    <div className="bg-[#0A1628] px-3 py-2 flex items-center justify-between text-white">
      <span className="text-[7.5px] font-semibold">Prayer City Gate</span>
      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
    </div>

    <div className="flex-1 px-3 py-3 flex flex-col items-center justify-between text-center bg-[#F8FAFC]">
      <div className="relative">
        <img
          src="/images/gtch-lead-guitar.webp"
          alt="Verified participant"
          loading="lazy"
          decoding="async"
          className="w-11 h-11 rounded-full object-cover border-2 border-emerald-500"
        />
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
          <Check className="w-2.5 h-2.5" />
        </span>
      </div>

      <div className="space-y-0.5">
        <div className="text-[9px] font-bold text-[#0A1628]">Access Verified</div>
        <div className="text-[7px] font-mono-tabular text-slate-500">GTCH-2026-4812</div>
      </div>

      <div className="w-full bg-white border border-[#0A1628]/10 p-1.5 text-left space-y-1">
        <div className="flex items-center justify-between text-[7px]">
          <span className="text-slate-500">Hostel</span>
          <span className="font-semibold text-[#0A1628]">Block B</span>
        </div>
        <div className="flex items-center justify-between text-[7px]">
          <span className="text-slate-500">Attendance</span>
          <span className="font-semibold text-emerald-700">Confirmed</span>
        </div>
      </div>
    </div>
  </PhoneFrame>
);
