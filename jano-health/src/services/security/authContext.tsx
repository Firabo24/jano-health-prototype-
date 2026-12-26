/**
 * Jano Health - Security & Authentication Context
 * Manages authenticated user session, facility boundaries, RBAC authorization,
 * and security tokens for offline & online operation.
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEMO_FACILITIES, DEMO_USERS } from '../../data/syntheticDemoData';
import { CANONICAL_DEMO_USERS, DEMO_FACILITY_REGISTRY, DemoUser, findDemoUser, getAllDemoUsers } from '../../config/demoUsers';
import { hasCapability, hasPermission, Capability, AuthorizationError } from '../../domain/permissions';
import { Facility, Permission, RoleType, User } from '../../domain/types';
import { auditService } from '../audit/auditService';
import { cloudRepository } from '../cloud/cloudRepository';
import { getAuthAdapter } from './authAdapter';

export type AuthMode = 'development' | 'production';

interface AuthContextType {
  currentUser: User | DemoUser;
  currentFacility: Facility;
  availableUsers: (User | DemoUser)[];
  availableFacilities: Facility[];
  authMode: AuthMode;
  authProviderName: 'local_development' | 'firebase_auth';
  isAuthenticated: boolean;
  lastAuthError: AuthorizationError | null;
  setCurrentUser: (user: User | DemoUser) => void;
  setCurrentFacility: (facility: Facility) => void;
  switchUserByRole: (role: RoleType) => void;
  switchUserById: (userId: string) => void;
  can: (capabilityOrPermission: Capability | Permission | string) => boolean;
  assertCan: (capability: Capability | string, actionDesc?: string) => void;
  clearAuthError: () => void;
  openLoginPortal: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const configuredAuthMode = import.meta.env.VITE_AUTH_MODE;
  const defaultAuthMode: AuthMode = import.meta.env.DEV ? 'development' : 'production';
  const authMode: AuthMode = configuredAuthMode === 'development' || configuredAuthMode === 'production'
    ? configuredAuthMode
    : defaultAuthMode;
  const [lastAuthError, setLastAuthError] = useState<AuthorizationError | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (authMode !== 'development' || typeof window === 'undefined') return false;
    if (localStorage.getItem('jano_ui_session_logged_out') === 'true') return false;
    const saved = localStorage.getItem('jano_ui_session_user');
    if (!saved) return false;
    try {
      const parsed = JSON.parse(saved);
      return Boolean(findDemoUser(parsed?.id)?.isDevelopmentOnly);
    } catch {
      return false;
    }
  });

  const [currentUser, setCurrentUserState] = useState<User | DemoUser>(() => {
    // In development mode, load last selected demo user profile for session continuity
    const saved = authMode === 'development' && typeof window !== 'undefined'
      ? localStorage.getItem('jano_ui_session_user')
      : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Restore only a known demo account; never trust arbitrary localStorage role data.
        const matched = findDemoUser(parsed?.id);
        if (matched?.isDevelopmentOnly) return matched;
      } catch {
        // Ignore malformed or stale browser state.
      }
    }
    return CANONICAL_DEMO_USERS[2] || DEMO_USERS[0]; // Default: Dr. Sarah Alemu (Physician)
  });

  const [currentFacility, setCurrentFacilityState] = useState<Facility>(() => {
    const saved = authMode === 'development' && typeof window !== 'undefined'
      ? localStorage.getItem('jano_ui_session_facility')
      : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const matched = DEMO_FACILITY_REGISTRY[parsed?.id];
        const allowed = (currentUser as DemoUser).allowedFacilities;
        if (matched && (!allowed || allowed.includes(matched.id))) return matched;
      } catch {
        // Ignore malformed or stale browser state.
      }
    }
    return DEMO_FACILITY_REGISTRY[currentUser.facilityId] || DEMO_FACILITY_REGISTRY['fac-shambu-demo-hc'] || DEMO_FACILITIES[0];
  });

  // Cloud transport receives identity context only after an authenticated adapter session supplies a token.
  useEffect(() => {
    let cancelled = false;
    if (!isAuthenticated) {
      cloudRepository.clearSecurityContext();
      return () => { cancelled = true; };
    }
    getAuthAdapter().getAuthToken().then((token) => {
      if (cancelled) return;
      if (!token) {
        cloudRepository.clearSecurityContext();
        setIsAuthenticated(false);
        return;
      }
      cloudRepository.setSecurityContext(currentUser.id, currentFacility.id, token);
    }).catch(() => {
      if (cancelled) return;
      cloudRepository.clearSecurityContext();
      setIsAuthenticated(false);
    });
    return () => { cancelled = true; };
  }, [currentUser, currentFacility, isAuthenticated, authMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (authMode === 'development' && isAuthenticated) {
      localStorage.setItem('jano_ui_session_user', JSON.stringify({ id: currentUser.id }));
    } else {
      localStorage.removeItem('jano_ui_session_user');
    }
  }, [authMode, currentUser, isAuthenticated]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (authMode === 'development' && isAuthenticated) {
      localStorage.setItem('jano_ui_session_facility', JSON.stringify({ id: currentFacility.id }));
    } else {
      localStorage.removeItem('jano_ui_session_facility');
    }
  }, [authMode, currentFacility, isAuthenticated]);

  const setCurrentUser = (user: User | DemoUser) => {
    if (authMode === 'production' && (user as DemoUser).isDevelopmentOnly) {
      setLastAuthError(new AuthorizationError('production.identity', user.role, 'Synthetic demo identities cannot authenticate in production mode'));
      return;
    }
    const session = getAuthAdapter().getCurrentSession();
    if (!session || session.user.id !== user.id || !session.token) {
      setLastAuthError(new AuthorizationError('authentication.session', user.role, 'A valid authentication-adapter session is required before opening the workstation'));
      return;
    }
    setCurrentUserState(user);
    setIsAuthenticated(true);
    localStorage.removeItem('jano_ui_session_logged_out');

    // If the user is a DemoUser and has specific allowedFacilities, update facility if necessary
    const demoUser = user as DemoUser;
    if (demoUser.allowedFacilities && !demoUser.allowedFacilities.includes(currentFacility.id)) {
      const preferredFac = DEMO_FACILITY_REGISTRY[demoUser.facilityId] || DEMO_FACILITIES[0];
      setCurrentFacilityState(preferredFac);
    }

    auditService.record(
      {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        facilityId: currentFacility.id,
      },
      'USER_SESSION_SWITCHED',
      'User',
      user.id,
      { role: user.role, email: user.email }
    );
  };

  const setCurrentFacility = (facility: Facility) => {
    const demoUser = currentUser as DemoUser;
    const allowedFacilityIds = demoUser.allowedFacilities || [currentUser.facilityId];
    if (currentUser.role !== 'system_administrator' && !allowedFacilityIds.includes(facility.id)) return;
    setCurrentFacilityState(facility);
    auditService.record(
      {
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        actorRole: currentUser.role,
        facilityId: facility.id,
      },
      'FACILITY_SWITCHED',
      'Facility',
      facility.id,
      { facilityCode: facility.code, facilityName: facility.name }
    );
  };

  const activateDemoIdentity = (user: DemoUser) => {
    if (authMode !== 'development' || !user.isDevelopmentOnly) return;
    getAuthAdapter().signIn({ email: user.email, password: user.developmentCredentialHint })
      .then(() => setCurrentUser(user))
      .catch(() => setLastAuthError(new AuthorizationError('development.demo_login', user.role, 'Unable to open this synthetic demo session')));
  };

  const switchUserByRole = (role: RoleType) => {
    if (authMode !== 'development') return;
    const match = CANONICAL_DEMO_USERS.find((u) => u.role === role && u.isDevelopmentOnly);
    if (match) activateDemoIdentity(match);
  };

  const switchUserById = (userId: string) => {
    if (authMode !== 'development') return;
    const match = findDemoUser(userId);
    if (match?.isDevelopmentOnly) activateDemoIdentity(match);
  };

  const can = (capabilityOrPermission: Capability | Permission | string): boolean => {
    return hasCapability(currentUser.role, capabilityOrPermission);
  };

  const assertCan = (capability: Capability | string, actionDesc?: string): void => {
    if (!can(capability)) {
      const error = new AuthorizationError(capability, currentUser.role, actionDesc);
      setLastAuthError(error);
      auditService.record(
        {
          actorId: currentUser.id,
          actorName: currentUser.fullName,
          actorRole: currentUser.role,
          facilityId: currentFacility.id,
        },
        'UNAUTHORIZED_ACTION_ATTEMPTED',
        'SecurityBoundary',
        capability,
        {
          requiredCapability: capability,
          action: actionDesc || capability,
          userRole: currentUser.role,
          message: error.message,
        }
      );
      throw error;
    }
  };

  const clearAuthError = () => {
    setLastAuthError(null);
  };

  const openLoginPortal = () => {
    logout();
  };

  const logout = () => {
    void getAuthAdapter().signOut();
    cloudRepository.clearSecurityContext();
    setIsAuthenticated(false);
    localStorage.removeItem('jano_ui_session_user');
    localStorage.removeItem('jano_ui_session_facility');
    localStorage.setItem('jano_ui_session_logged_out', 'true');
    auditService.record(
      {
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        actorRole: currentUser.role,
        facilityId: currentFacility.id,
      },
      'USER_LOGGED_OUT',
      'User',
      currentUser.id
    );
  };

  // Compile full list of facilities including demo facilities
  const facilitiesList: Facility[] = Array.from(
    new Map(
      [...DEMO_FACILITIES, ...Object.values(DEMO_FACILITY_REGISTRY)].map((f) => [f.id, f])
    ).values()
  ).filter((f) => !f.id.endsWith('-01') || ['fac-rural-dispensary-01', 'fac-district-hospital-01', 'fac-mobile-outreach-01'].includes(f.id));
  const demoUser = currentUser as DemoUser;
  const permittedFacilityIds = demoUser.allowedFacilities || [currentUser.facilityId];
  const scopedFacilities = currentUser.role === 'system_administrator'
    ? facilitiesList
    : facilitiesList.filter((facility) => permittedFacilityIds.includes(facility.id));

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentFacility,
        availableUsers: CANONICAL_DEMO_USERS,
        availableFacilities: scopedFacilities.length > 0 ? scopedFacilities : [DEMO_FACILITY_REGISTRY[currentUser.facilityId] || DEMO_FACILITIES[0]],
        authMode,
        authProviderName: getAuthAdapter().providerName,
        isAuthenticated,
        lastAuthError,
        setCurrentUser,
        setCurrentFacility,
        switchUserByRole,
        switchUserById,
        can,
        assertCan,
        clearAuthError,
        openLoginPortal,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
