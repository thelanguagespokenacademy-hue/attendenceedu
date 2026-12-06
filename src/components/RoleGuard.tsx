import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { PortalType } from '../types/domain';
import { useAcademy } from '../context/AcademyContext';
import { useToast } from '../context/ToastContext';
import {
  canAccessPortal,
  getPortalForRole,
  getPortalHomePath,
  getPortalLabel,
  getRoleLabel,
} from '../lib/firebaseConfig';

interface RoleGuardProps {
  allowedPortal: PortalType;
  children: React.ReactNode;
}

export function RoleGuard({ allowedPortal, children }: RoleGuardProps) {
  const { currentUser, isHydrating } = useAcademy();
  const { toast } = useToast();
  const location = useLocation();
  const notifiedRef = useRef<string | null>(null);

  const wrongPortal =
    !isHydrating && currentUser !== null && !canAccessPortal(currentUser.role, allowedPortal);

  useEffect(() => {
    if (wrongPortal && currentUser) {
      const key = `${currentUser.id}_${allowedPortal}_${location.pathname}`;
      if (notifiedRef.current !== key) {
        notifiedRef.current = key;
        const ownPortal = getPortalForRole(currentUser.role);
        toast({
          variant: 'warning',
          title: `Redirected to ${getPortalLabel(ownPortal)}`,
          description: `Signed in as ${getRoleLabel(currentUser.role)}. Access to ${getPortalLabel(allowedPortal)} is restricted.`,
        });
      }
    }
  }, [wrongPortal, currentUser, allowedPortal, location.pathname, toast]);

  if (isHydrating) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#070B14] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <div className="h-8 w-44 rounded-lg skeleton-shimmer mx-auto" />
          <div className="h-36 w-full rounded-2xl skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to={`/${allowedPortal}/login`} state={{ from: location.pathname }} replace />;
  }

  if (wrongPortal) {
    const ownPortal = getPortalForRole(currentUser.role);
    return <Navigate to={getPortalHomePath(ownPortal)} replace />;
  }

  return <>{children}</>;
}
