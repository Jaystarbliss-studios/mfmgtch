import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  RefreshCw,
  Shield,
  ShieldOff,
  UserCheck,
  UserX,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  fetchAuditLogs,
  fetchStaffCredentials,
  getEffectiveRoles,
  getStaffRoleLabel,
  saveDocument,
  STAFF_ROLE_CATALOG,
} from '../../lib/contentService';
import { PortalTableSkeleton } from './PortalSkeleton';
import type { AuditLog, StaffRole, StaffRoleType } from '../../types/platform';

interface StaffAccountManagerProps {
  staffRoles: StaffRole[];
  busy: boolean;
  setBusy: (value: boolean) => void;
  notify: (type: 'success' | 'error', text: string) => void;
  reloadData: () => Promise<void>;
}

function generateLocalAccountId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GTCH-STF-${out}`;
}

export const StaffAccountManager: React.FC<StaffAccountManagerProps> = ({
  staffRoles,
  busy,
  setBusy,
  notify,
  reloadData,
}) => {
  const [loadingSync, setLoadingSync] = useState(true);
  const [recentActivity, setRecentActivity] = useState<AuditLog[]>([]);
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // One-time reveal banner immediately after server generates a new access code
  const [issuedBanner, setIssuedBanner] = useState<{
    email: string;
    accountId: string;
    code: string;
    expiresAt: string;
    oneTime: boolean;
  } | null>(null);

  // Create / Edit Staff Account Form
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [accountId, setAccountId] = useState(() => generateLocalAccountId());
  const [selectedRoles, setSelectedRoles] = useState<StaffRoleType[]>(['regional_leader']);
  const [assignedRegion, setAssignedRegion] = useState('Region 1');
  const [assignedGroup, setAssignedGroup] = useState('');
  const [active, setActive] = useState(true);
  const [issueCodeOnSave, setIssueCodeOnSave] = useState(true);
  const [expiryHours, setExpiryHours] = useState(72);
  const [oneTimeActivation, setOneTimeActivation] = useState(true);

  const inputClass =
    'w-full px-3 py-2 bg-white border border-[#0A1628]/15 text-sm text-[#0A1628] focus:border-[#D946EF] focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-[#0A1628] mb-1';

  // Hydrate server-side verifier with Firestore staffRoles + hashed-only staffCredentials
  useEffect(() => {
    let activeMount = true;
    const syncToServer = async () => {
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) return;
        const [credentials, logs] = await Promise.all([
          fetchStaffCredentials().catch(() => []),
          fetchAuditLogs().catch(() => []),
        ]);
        if (!activeMount) return;
        setRecentActivity(
          logs.filter(
            (l) => l.collection === 'staffRoles' || l.collection === 'staffCredentials'
          ).slice(0, 12)
        );
        await fetch('/api/staff-auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            action: 'sync-records',
            accounts: staffRoles,
            credentials,
          }),
        });
      } catch {
        // Non-blocking background sync
      } finally {
        if (activeMount) setLoadingSync(false);
      }
    };
    syncToServer();
    return () => {
      activeMount = false;
    };
  }, [staffRoles]);

  const toggleRole = (role: StaffRoleType) => {
    setSelectedRoles((prev) => {
      if (prev.includes(role)) {
        if (prev.length === 1) return prev; // Keep at least one role
        return prev.filter((r) => r !== role);
      }
      return [...prev, role];
    });
  };

  const resetForm = () => {
    setEditingEmail(null);
    setEmail('');
    setDisplayName('');
    setAccountId(generateLocalAccountId());
    setSelectedRoles(['regional_leader']);
    setAssignedRegion('Region 1');
    setAssignedGroup('');
    setActive(true);
    setIssueCodeOnSave(true);
    setExpiryHours(72);
    setOneTimeActivation(true);
  };

  const populateEditForm = (account: StaffRole) => {
    setEditingEmail(account.email);
    setEmail(account.email);
    setDisplayName(account.displayName || '');
    setAccountId(account.accountId || generateLocalAccountId());
    setSelectedRoles(getEffectiveRoles(account));
    setAssignedRegion(account.assignedRegion || '');
    setAssignedGroup(account.assignedGroup || '');
    setActive(account.active);
    setIssueCodeOnSave(false);
  };

  const callStaffAuthAdmin = async (payload: Record<string, unknown>) => {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      throw new Error('Sign in with your Super Administrator Google account to manage credentials.');
    }
    const res = await fetch('/api/staff-auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Staff credential action failed.');
    }
    return data;
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || selectedRoles.length === 0) return;

    const cleanAccountId = accountId.trim().toUpperCase() || generateLocalAccountId();
    const nowIso = new Date().toISOString();
    setBusy(true);
    try {
      if (issueCodeOnSave) {
        const res = await callStaffAuthAdmin({
          action: 'issue-code',
          email: cleanEmail,
          displayName: displayName.trim(),
          accountId: cleanAccountId,
          roles: selectedRoles,
          assignedRegion: assignedRegion.trim(),
          assignedGroup: assignedGroup.trim(),
          active,
          expiryHours,
          oneTimeActivation,
        });

        const { issuedCode, accountRecord, credentialRecord } = res;
        // Persist staff profile (no plaintext code!) + hashed-only credential digest in Firestore
        await saveDocument(
          'staffRoles',
          cleanEmail,
          {
            accountId: accountRecord.accountId,
            email: cleanEmail,
            displayName: displayName.trim(),
            role: selectedRoles[0],
            roles: selectedRoles,
            assignedRegion: assignedRegion.trim(),
            assignedGroup: assignedGroup.trim(),
            active,
            activationStatus: accountRecord.activationStatus,
            accessCodeStatus: accountRecord.accessCodeStatus,
            accessCodeExpiresAt: accountRecord.accessCodeExpiresAt,
            accessCodeIssuedAt: accountRecord.accessCodeIssuedAt,
            updatedAt: nowIso,
          },
          `Saved staff account ${accountRecord.accountId} (${cleanEmail}) with ${selectedRoles.length} role(s) & issued code`
        );

        await saveDocument(
          'staffCredentials',
          cleanEmail,
          credentialRecord,
          `Stored hashed access code digest for ${accountRecord.accountId}`
        );

        setIssuedBanner({
          email: cleanEmail,
          accountId: accountRecord.accountId,
          code: issuedCode,
          expiresAt: accountRecord.accessCodeExpiresAt,
          oneTime: oneTimeActivation,
        });
        setCopiedCode(false);
        notify('success', `Staff account saved and access code issued for ${accountRecord.accountId}.`);
      } else {
        const existing = staffRoles.find((s) => s.email.toLowerCase() === cleanEmail);
        await saveDocument(
          'staffRoles',
          cleanEmail,
          {
            accountId: cleanAccountId,
            email: cleanEmail,
            displayName: displayName.trim(),
            role: selectedRoles[0],
            roles: selectedRoles,
            assignedRegion: assignedRegion.trim(),
            assignedGroup: assignedGroup.trim(),
            active,
            activationStatus: active
              ? existing?.activationStatus || 'active'
              : 'disabled',
            accessCodeStatus: existing?.accessCodeStatus || 'none',
            ...(existing?.accessCodeExpiresAt
              ? { accessCodeExpiresAt: existing.accessCodeExpiresAt }
              : {}),
            ...(existing?.accessCodeIssuedAt
              ? { accessCodeIssuedAt: existing.accessCodeIssuedAt }
              : {}),
            ...(existing?.lastActivityAt ? { lastActivityAt: existing.lastActivityAt } : {}),
            updatedAt: nowIso,
          },
          `Updated staff account ${cleanAccountId} (${selectedRoles.join(', ')})`
        );
        notify('success', `Updated roles and scope for ${cleanEmail}.`);
      }

      resetForm();
      await reloadData();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save staff account.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateOrResetCode = async (account: StaffRole, isReset: boolean) => {
    setBusy(true);
    try {
      const roles = getEffectiveRoles(account);
      const res = await callStaffAuthAdmin({
        action: isReset ? 'reset-credentials' : 'issue-code',
        email: account.email,
        displayName: account.displayName || '',
        accountId: account.accountId || generateLocalAccountId(),
        roles,
        assignedRegion: account.assignedRegion || '',
        assignedGroup: account.assignedGroup || '',
        active: account.active,
        expiryHours,
        oneTimeActivation,
      });
      const { issuedCode, accountRecord, credentialRecord } = res;
      await saveDocument(
        'staffRoles',
        account.email,
        {
          accountId: accountRecord.accountId,
          email: account.email,
          displayName: account.displayName || '',
          role: roles[0],
          roles,
          assignedRegion: account.assignedRegion || '',
          assignedGroup: account.assignedGroup || '',
          active: account.active,
          activationStatus: 'pending',
          accessCodeStatus: 'issued',
          accessCodeExpiresAt: accountRecord.accessCodeExpiresAt,
          accessCodeIssuedAt: accountRecord.accessCodeIssuedAt,
          ...(account.lastActivityAt ? { lastActivityAt: account.lastActivityAt } : {}),
          updatedAt: new Date().toISOString(),
        },
        `${isReset ? 'Reset credentials' : 'Regenerated access code'} for ${accountRecord.accountId}`
      );
      await saveDocument(
        'staffCredentials',
        account.email,
        credentialRecord,
        `Updated hashed credential digest for ${accountRecord.accountId}`
      );
      setIssuedBanner({
        email: account.email,
        accountId: accountRecord.accountId,
        code: issuedCode,
        expiresAt: accountRecord.accessCodeExpiresAt,
        oneTime: oneTimeActivation,
      });
      setCopiedCode(false);
      await reloadData();
      notify('success', `New access code generated for ${accountRecord.accountId}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to generate access code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeCode = async (account: StaffRole) => {
    setBusy(true);
    try {
      await callStaffAuthAdmin({ action: 'revoke-code', email: account.email });
      const roles = getEffectiveRoles(account);
      await saveDocument(
        'staffRoles',
        account.email,
        {
          accountId: account.accountId || generateLocalAccountId(),
          email: account.email,
          displayName: account.displayName || '',
          role: roles[0],
          roles,
          assignedRegion: account.assignedRegion || '',
          assignedGroup: account.assignedGroup || '',
          active: account.active,
          activationStatus: 'revoked',
          accessCodeStatus: 'revoked',
          updatedAt: new Date().toISOString(),
        },
        `Revoked access code for ${account.email}`
      );
      await reloadData();
      notify('success', `Access code revoked for ${account.email}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to revoke code.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (account: StaffRole) => {
    const nextActive = !account.active;
    setBusy(true);
    try {
      await callStaffAuthAdmin({ action: 'set-active', email: account.email, active: nextActive });
      const roles = getEffectiveRoles(account);
      await saveDocument(
        'staffRoles',
        account.email,
        {
          accountId: account.accountId || generateLocalAccountId(),
          email: account.email,
          displayName: account.displayName || '',
          role: roles[0],
          roles,
          assignedRegion: account.assignedRegion || '',
          assignedGroup: account.assignedGroup || '',
          active: nextActive,
          activationStatus: nextActive ? 'active' : 'disabled',
          accessCodeStatus: account.accessCodeStatus || 'none',
          ...(account.accessCodeExpiresAt
            ? { accessCodeExpiresAt: account.accessCodeExpiresAt }
            : {}),
          ...(account.accessCodeIssuedAt
            ? { accessCodeIssuedAt: account.accessCodeIssuedAt }
            : {}),
          ...(account.lastActivityAt ? { lastActivityAt: account.lastActivityAt } : {}),
          updatedAt: new Date().toISOString(),
        },
        `${nextActive ? 'Activated' : 'Deactivated'} staff account ${account.email}`
      );
      await reloadData();
      notify('success', `${account.email} is now ${nextActive ? 'active' : 'deactivated'}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const copyIssuedCode = async () => {
    if (!issuedBanner) return;
    try {
      await navigator.clipboard.writeText(
        `Staff ID: ${issuedBanner.accountId}\nAccess Code: ${issuedBanner.code}`
      );
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      notify('error', 'Copy manually from the highlighted code box.');
    }
  };

  return (
    <div className="space-y-6">
      {/* One-Time Issued Code Reveal Banner */}
      {issuedBanner && (
        <div className="bg-[#0A1628] text-white border border-[#D946EF] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E879F9]">
              <KeyRound className="w-4 h-4" />
              <span>Issued Staff Access Code (Shown Once Only)</span>
            </div>
            <button
              type="button"
              onClick={() => setIssuedBanner(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#1a2847] p-3.5 text-xs">
            <div>
              <div className="text-slate-400">Account ID</div>
              <div className="font-mono-tabular font-semibold text-white mt-0.5">
                {issuedBanner.accountId}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Access Code</div>
              <div className="font-mono-tabular font-bold text-[#E879F9] text-sm mt-0.5">
                {issuedBanner.code}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Expires</div>
              <div className="font-mono-tabular text-white mt-0.5">
                {issuedBanner.expiresAt.slice(0, 16).replace('T', ' ')} UTC
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <span>
              Share directly with <strong className="text-white">{issuedBanner.email}</strong>. Only
              the salted scrypt hash is stored.
            </span>
            <button
              type="button"
              onClick={copyIssuedCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#D946EF] text-white font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copied' : 'Copy Credentials'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Multi-Role Staff Account Form */}
      <form
        onSubmit={handleSaveAccount}
        className="bg-white border border-[#0A1628]/10 p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-[#0A1628]">
            {editingEmail ? `Edit Staff Account (${editingEmail})` : 'Create Staff Account'}
          </h2>
          {editingEmail && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-[#0A1628] cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Full Name *</label>
            <input
              required
              placeholder="e.g., Bro. Samuel Adeyemi"
              className={inputClass}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Staff Email *</label>
            <input
              required
              type="email"
              disabled={Boolean(editingEmail)}
              placeholder="staff@mfmgtch.org"
              className={`${inputClass} disabled:bg-[#F8FAFC]`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Unique Staff Account ID *</label>
            <div className="flex gap-1.5">
              <input
                required
                className={`${inputClass} font-mono-tabular`}
                value={accountId}
                onChange={(e) => setAccountId(e.target.value.toUpperCase())}
              />
              <button
                type="button"
                onClick={() => setAccountId(generateLocalAccountId())}
                title="Generate new ID"
                className="px-2.5 border border-[#0A1628]/15 text-slate-600 hover:text-[#0A1628] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Role Checkbox Grid */}
        <div className="space-y-2">
          <label className={labelClass}>Assigned Roles (Select one or more) *</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {STAFF_ROLE_CATALOG.map((roleItem) => {
              const checked = selectedRoles.includes(roleItem.id);
              return (
                <label
                  key={roleItem.id}
                  className={`flex items-start gap-2.5 p-3 border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#D946EF] bg-[#D946EF]/5 text-[#0A1628]'
                      : 'border-[#0A1628]/12 bg-white text-slate-700 hover:border-[#0A1628]/30'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleRole(roleItem.id)}
                    className="mt-0.5 accent-[#D946EF]"
                  />
                  <span>
                    <strong className="block text-[#0A1628]">{roleItem.label}</strong>
                    <span className="text-[11px] text-slate-500">{roleItem.scopeSummary}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Region, Group & Code Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelClass}>Assigned Region</label>
            <input
              placeholder="e.g., Region 1"
              className={inputClass}
              value={assignedRegion}
              onChange={(e) => setAssignedRegion(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Assigned Group</label>
            <input
              placeholder="e.g., Group A"
              className={inputClass}
              value={assignedGroup}
              onChange={(e) => setAssignedGroup(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Code Expiry</label>
            <select
              className={inputClass}
              value={expiryHours}
              onChange={(e) => setExpiryHours(Number(e.target.value))}
            >
              <option value={24}>24 Hours</option>
              <option value={72}>72 Hours</option>
              <option value={168}>7 Days</option>
              <option value={720}>30 Days</option>
            </select>
          </div>
          <div className="flex flex-col justify-end gap-2 pb-1 text-xs text-[#0A1628]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={issueCodeOnSave}
                onChange={(e) => setIssueCodeOnSave(e.target.checked)}
                className="accent-[#D946EF]"
              />
              <span>Generate access code</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={oneTimeActivation}
                onChange={(e) => setOneTimeActivation(e.target.checked)}
                className="accent-[#D946EF]"
              />
              <span>One-time activation</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#0A1628]/8">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0A1628] cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#D946EF]"
            />
            <span>Account Active</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 bg-[#D946EF] text-white text-sm font-semibold hover:bg-[#E879F9] hover:text-[#0A1628] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {editingEmail ? 'Save Account Changes' : 'Create Account & Issue Code'}
          </button>
        </div>
      </form>

      {/* Staff Accounts Directory Table */}
      {loadingSync && staffRoles.length === 0 ? (
        <PortalTableSkeleton rows={4} />
      ) : (
        <div className="bg-white border border-[#0A1628]/10 overflow-x-auto">
          <div className="px-5 py-4 border-b border-[#0A1628]/10 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#0A1628]">
              Authorised Staff Accounts ({staffRoles.length})
            </h3>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#0A1628]/10 text-slate-500">
                <th className="py-3 px-4">Staff / ID</th>
                <th className="py-3 px-4">Assigned Roles</th>
                <th className="py-3 px-4">Scope</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Code Status</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0A1628]/8">
              {staffRoles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No staff accounts created yet.
                  </td>
                </tr>
              ) : (
                staffRoles.map((acc) => {
                  const roles = getEffectiveRoles(acc);
                  const isExpanded = expandedAccountId === acc.id;
                  const isExpired =
                    acc.accessCodeStatus === 'issued' &&
                    acc.accessCodeExpiresAt &&
                    new Date(acc.accessCodeExpiresAt).getTime() <= Date.now();
                  const effectiveCodeStatus = isExpired
                    ? 'expired'
                    : acc.accessCodeStatus || 'none';

                  return (
                    <React.Fragment key={acc.id}>
                      <tr className="hover:bg-[#F8FAFC]/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#0A1628]">
                            {acc.displayName || acc.email}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            <span className="font-mono-tabular text-[#0A1628]">
                              {acc.accountId || 'Unassigned ID'}
                            </span>{' '}
                            · {acc.email}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#0A1628] max-w-[220px]">
                          {roles.map((r) => getStaffRoleLabel(r)).join(' · ')}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {[acc.assignedRegion, acc.assignedGroup].filter(Boolean).join(' · ') ||
                            'All Scopes'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-semibold">
                          <span className={acc.active ? 'text-emerald-700' : 'text-red-700'}>
                            {acc.active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono-tabular uppercase text-[11px]">
                          <span
                            className={
                              effectiveCodeStatus === 'revoked' || effectiveCodeStatus === 'expired'
                                ? 'text-red-700'
                                : effectiveCodeStatus === 'activated'
                                  ? 'text-emerald-700'
                                  : 'text-slate-700'
                            }
                          >
                            {effectiveCodeStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                          {acc.lastActivityAt
                            ? acc.lastActivityAt.slice(0, 16).replace('T', ' ')
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => populateEditForm(acc)}
                              className="font-semibold text-[#D946EF] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRegenerateOrResetCode(acc, false)}
                              title="Issue or regenerate access code"
                              className="text-slate-600 hover:text-[#0A1628] cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRevokeCode(acc)}
                              title="Revoke access code"
                              className="text-slate-600 hover:text-red-700 cursor-pointer"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleActive(acc)}
                              title={acc.active ? 'Deactivate account' : 'Activate account'}
                              className="text-slate-600 hover:text-[#0A1628] cursor-pointer"
                            >
                              {acc.active ? (
                                <UserX className="w-3.5 h-3.5" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAccountId(isExpanded ? null : acc.id)
                              }
                              aria-label="Toggle permissions"
                              className="text-slate-500 hover:text-[#0A1628] cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={7} className="px-4 py-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-1.5 font-semibold text-[#0A1628]">
                                <Shield className="w-3.5 h-3.5 text-[#D946EF]" />
                                <span>Effective Permissions</span>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRegenerateOrResetCode(acc, true)}
                                className="px-3 py-1 bg-[#0A1628] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Reset Credentials
                              </button>
                            </div>
                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                              {roles.map((r) => {
                                const info = STAFF_ROLE_CATALOG.find((c) => c.id === r);
                                return (
                                  <li key={r}>
                                    <strong className="text-[#0A1628]">{info?.label || r}:</strong>{' '}
                                    {info?.scopeSummary}
                                  </li>
                                );
                              })}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Account Activity Trail */}
      {recentActivity.length > 0 && (
        <div className="bg-white border border-[#0A1628]/10 p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#0A1628]">
            Recent Staff Account Activity
          </h3>
          <div className="divide-y divide-[#0A1628]/8 text-xs">
            {recentActivity.map((log) => (
              <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#0A1628]">{log.summary}</span>
                <span className="font-mono-tabular text-slate-400">
                  {log.actorEmail} · {log.timestamp.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
