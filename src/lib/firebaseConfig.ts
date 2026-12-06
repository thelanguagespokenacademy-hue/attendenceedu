import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';
import type { PortalType, UserRole } from '../types/domain';

export const firebaseConfig = firebaseAppletConfig;

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.firestoreDatabaseId
);

export const BOOTSTRAPPED_OWNER_EMAIL = 'sultanawaischeema@gmail.com';

export function computeEmailGrantId(email: string): string {
  return `grant_${email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckStarted = false;

export async function testConnection(): Promise<boolean> {
  if (connectionCheckStarted) return true;
  connectionCheckStarted = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();

export const ADMIN_ROLES: UserRole[] = ['owner', 'principal', 'accountant'];

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function getPortalForRole(role: UserRole): PortalType {
  if (isAdminRole(role)) return 'admin';
  if (role === 'teacher') return 'teacher';
  return 'student';
}

export function getPortalHomePath(portal: PortalType): string {
  return `/${portal}`;
}

export function getPortalLabel(portal: PortalType): string {
  switch (portal) {
    case 'admin':
      return 'Admin Panel';
    case 'teacher':
      return 'Teacher Portal';
    case 'student':
      return 'Student Portal';
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'owner':
      return 'Academy Owner';
    case 'principal':
      return 'Principal';
    case 'accountant':
      return 'Accountant';
    case 'teacher':
      return 'Teacher';
    case 'student':
      return 'Student / Parent';
  }
}

export function canAccessPortal(role: UserRole, portal: PortalType): boolean {
  return getPortalForRole(role) === portal;
}
