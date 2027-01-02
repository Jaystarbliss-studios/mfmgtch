import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import { fetchPublicContentBundle, resolveCurrentStaffRole } from '../lib/contentService';
import {
  VERIFIED_BLOG_POSTS,
  VERIFIED_EVENTS,
  VERIFIED_GALLERY,
  VERIFIED_GLOBAL_REACH,
  VERIFIED_GUIDELINES,
  VERIFIED_LEADERSHIP,
  VERIFIED_MILESTONES,
  VERIFIED_PROGRAMMES,
  VERIFIED_RELEASES,
  VERIFIED_SITE_SETTINGS,
  VERIFIED_SOCIAL_LINKS,
  VERIFIED_TESTIMONIES,
  VERIFIED_TRACKS,
  VERIFIED_VIDEOS,
} from '../data/verifiedSeed';
import type {
  BlogPost,
  EventItem,
  GalleryItem,
  GlobalReachEntry,
  Guideline,
  LeadershipProfile,
  Milestone,
  MusicRelease,
  MusicTrack,
  ProgrammeItem,
  SiteSettings,
  SocialLink,
  StaffRole,
  Testimony,
  VideoItem,
} from '../types/platform';

interface ContentBundle {
  settings: SiteSettings;
  leadership: LeadershipProfile[];
  milestones: Milestone[];
  globalReach: GlobalReachEntry[];
  releases: MusicRelease[];
  tracks: MusicTrack[];
  videos: VideoItem[];
  events: EventItem[];
  programmes: ProgrammeItem[];
  blogPosts: BlogPost[];
  galleryItems: GalleryItem[];
  testimonies: Testimony[];
  guidelines: Guideline[];
  socialLinks: SocialLink[];
}

export type StaffAuthMethod = 'google' | 'access_code' | null;

interface PlatformContextValue extends ContentBundle {
  contentLoading: boolean;
  refreshContent: () => Promise<void>;
  authReady: boolean;
  authBusy: boolean;
  user: User | null;
  staffRole: StaffRole | null;
  staffSessionToken: string | null;
  authMethod: StaffAuthMethod;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithAccessCode: (identifier: string, accessCode: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const DEFAULT_BUNDLE: ContentBundle = {
  settings: VERIFIED_SITE_SETTINGS,
  leadership: VERIFIED_LEADERSHIP,
  milestones: VERIFIED_MILESTONES,
  globalReach: VERIFIED_GLOBAL_REACH,
  releases: VERIFIED_RELEASES,
  tracks: VERIFIED_TRACKS,
  videos: VERIFIED_VIDEOS,
  events: VERIFIED_EVENTS,
  programmes: VERIFIED_PROGRAMMES,
  blogPosts: VERIFIED_BLOG_POSTS,
  galleryItems: VERIFIED_GALLERY,
  testimonies: VERIFIED_TESTIMONIES,
  guidelines: VERIFIED_GUIDELINES,
  socialLinks: VERIFIED_SOCIAL_LINKS,
};

const PlatformContext = createContext<PlatformContextValue | null>(null);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [bundle, setBundle] = useState<ContentBundle>(DEFAULT_BUNDLE);
  const [contentLoading, setContentLoading] = useState(true);

  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  // Stored strictly in memory (never localStorage or sessionStorage)
  const [staffSessionToken, setStaffSessionToken] = useState<string | null>(null);
  const [authMethod, setAuthMethod] = useState<StaffAuthMethod>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshContent = useCallback(async () => {
    setContentLoading(true);
    try {
      const data = await fetchPublicContentBundle();
      setBundle(data);
    } finally {
      setContentLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    refreshContent();
  }, [refreshContent]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser?.email && nextUser.emailVerified) {
        const resolved = await resolveCurrentStaffRole(nextUser.email);
        setStaffRole(resolved);
        if (resolved) {
          setAuthMethod('google');
        } else {
          setAuthMethod(null);
          setAuthError(
            `Signed in as ${nextUser.email}, but this account is not currently authorised for the GTCH Staff Portal.`
          );
        }
      } else {
        // Preserve an active server-verified access-code session if present
        setStaffRole((prev) => (staffSessionToken ? prev : null));
        if (!staffSessionToken) {
          setAuthMethod(null);
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [staffSessionToken]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.email || !cred.user.emailVerified) {
        setAuthError('A verified Google email address is required for staff access.');
        await signOut(auth);
        return;
      }
      const role = await resolveCurrentStaffRole(cred.user.email);
      setStaffRole(role);
      if (role) {
        setAuthMethod('google');
      } else {
        setAuthError(
          `Signed in as ${cred.user.email}, but this account is not currently authorised for the GTCH Staff Portal.`
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setAuthError(message);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signInWithAccessCode = useCallback(
    async (identifier: string, accessCode: string): Promise<boolean> => {
      setAuthError(null);
      setAuthBusy(true);
      try {
        const res = await fetch('/api/staff-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'login',
            identifier: identifier.trim(),
            accessCode: accessCode.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.authenticated || !data.staffRole || !data.sessionToken) {
          setAuthError(data.error || 'Invalid staff identifier or access code.');
          return false;
        }
        setStaffSessionToken(data.sessionToken);
        setStaffRole(data.staffRole as StaffRole);
        setAuthMethod('access_code');
        return true;
      } catch {
        setAuthError('Unable to reach staff authentication server. Please try again.');
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const activeToken = staffSessionToken;
    setStaffSessionToken(null);
    setStaffRole(null);
    setAuthMethod(null);
    setAuthError(null);
    if (activeToken) {
      fetch('/api/staff-auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({ action: 'logout' }),
      }).catch(() => {});
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, [staffSessionToken]);

  return (
    <PlatformContext.Provider
      value={{
        ...bundle,
        contentLoading,
        refreshContent,
        authReady,
        authBusy,
        user,
        staffRole,
        staffSessionToken,
        authMethod,
        authError,
        clearAuthError,
        signInWithGoogle,
        signInWithAccessCode,
        logout,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error('usePlatform must be used within PlatformProvider');
  }
  return ctx;
}
