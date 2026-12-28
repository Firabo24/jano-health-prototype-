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
  authProviderName: 'local_development' | 'jano_postgres';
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
  // A production bundle must never be downgraded to demo authentication by an environment override.
  const authMode: AuthMode = import.meta.env.PROD === true || configuredAuthMode === 'production'
    ? 'production'
    : 'development';
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Remove legacy browser-stored demo session markers; they are never credentials.
    localStorage.removeItem('jano_ui_session_user');
    localStorage.removeItem('jano_ui_session_facility');
    localStorage.removeItem('jano_ui_session_logged_out');
  }, []);

  const [lastAuthError, setLastAuthError] = useState<AuthorizationError | null>(null);
  // Never infer authentication from browser storage; every page load requires a fresh adapter session.
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  const [currentUser, setCurrentUserState] = useState<User | DemoUser>(
    authMode === 'development'
      ? (CANONICAL_DEMO_USERS[2] || DEMO_USERS[0])
      : { id: '', email: '', fullName: '', role: 'receptionist', facilityId: '', isActive: false, createdAt: '' }
  );

  const [currentFacility, setCurrentFacilityState] = useState<Facility>(
    authMode === 'development'
      ? (DEMO_FACILITY_REGISTRY[currentUser.facilityId] || DEMO_FACILITIES[0])
      : { id: '', name: '', code: '', type: 'health_center', region: '', district: '', offlineCapable: false, contactNumber: '', departments: [] }
  );
  const [sessionFacilities, setSessionFacilities] = useState<Facility[]>([]);

  // Restore the HttpOnly Jano session only after the server revalidates its database session and directory access.
  useEffect(() => {
    const adapter = getAuthAdapter();
    cloudRepository.setAuthTokenProvider(() => adapter.getAuthToken());
    const unsubscribe = adapter.onAuthStateChanged((session) => {
      if (!session || !session.token) {
        cloudRepository.clearSecurityContext();
        setIsAuthenticated(false);
        setSessionFacilities([]);
        return;
      }
      if (authMode === 'production' && session.provider !== 'jano_postgres') {
        cloudRepository.clearSecurityContext();
        setIsAuthenticated(false);
        setSessionFacilities([]);
        return;
      }

      const demoSessionUser = session.user as DemoUser;
      const restoredFacilities = session.facilities?.length
        ? session.facilities
        : (demoSessionUser.allowedFacilities || []).flatMap((facilityId) => {
            const facility = DEMO_FACILITY_REGISTRY[facilityId];
            return facility ? [facility] : [];
          });
      const restoredFacility = session.facility
        || restoredFacilities.find((facility) => facility.id === session.user.facilityId)
        || DEMO_FACILITY_REGISTRY[session.user.facilityId]
        || DEMO_FACILITIES[0];

      setCurrentUserState(session.user);
      setSessionFacilities(restoredFacilities);
      setCurrentFacilityState(restoredFacility);
      setIsAuthenticated(true);
      cloudRepository.setSecurityContext(session.user.id, restoredFacility.id, session.token);
    });

    return () => {
      unsubscribe();
      cloudRepository.clearSecurityContext();
    };
  }, [authMode]);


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
    if (session.facilities?.length) setSessionFacilities(session.facilities);
    const activeFacility = session.facility || currentFacility;
    if (session.facility) setCurrentFacilityState(session.facility);
    cloudRepository.setSecurityContext(user.id, activeFacility.id, session.token);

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
    const allowedFacilityIds = authMode === 'production'
      ? sessionFacilities.map((authorizedFacility) => authorizedFacility.id)
      : (demoUser.allowedFacilities || [currentUser.facilityId]);
    if (!allowedFacilityIds.includes(facility.id)) return;
    setCurrentFacilityState(facility);
    void getAuthAdapter().getAuthToken().then((token) => {
      if (token) cloudRepository.setSecurityContext(currentUser.id, facility.id, token);
    });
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
    setSessionFacilities([]);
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
        availableUsers: authMode === 'production' ? [] : CANONICAL_DEMO_USERS,
        availableFacilities: authMode === 'production'
          ? sessionFacilities
          : (scopedFacilities.length > 0 ? scopedFacilities : [DEMO_FACILITY_REGISTRY[currentUser.facilityId] || DEMO_FACILITIES[0]]),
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
