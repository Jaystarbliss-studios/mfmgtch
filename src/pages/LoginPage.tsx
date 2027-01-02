import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { usePlatform } from '../context/PlatformContext';
import { StaffLoginView } from '../components/admin/StaffLoginView';
import { PortalFullSkeleton } from '../components/admin/PortalSkeleton';
import { sanitizeInternalNextPath } from '../lib/authRedirect';
import { usePageMeta } from '../hooks/usePageMeta';

export const LoginPage: React.FC = () => {
  const { authReady, staffRole } = usePlatform();
  const [searchParams] = useSearchParams();

  usePageMeta({
    title: 'Staff Sign In | MFM Guitar Choir',
    description:
      'Authorised staff sign-in for the MFM Guitar Choir administration and registration portal.',
    noIndex: true,
  });

  const safeNext = sanitizeInternalNextPath(searchParams.get('next'), '/admin');

  if (!authReady) {
    return <PortalFullSkeleton />;
  }

  if (staffRole) {
    return <Navigate to={safeNext} replace />;
  }

  return <StaffLoginView />;
};
