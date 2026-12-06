/**
 * Phase 0 TDD Security Rules Test Matrix for EduLink (Multi-Tenant Online Academy System).
 * Covers the "Dirty Dozen" attack payloads in security_spec.md against firestore.rules.
 * Run against Firebase Rules Unit Testing / Emulator Suite when local emulator is started.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
  samplePayload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-Tenant Read/List',
    collection: 'students',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'User from acad_beacon_lhr querying students with academyId == acad_crescent_isb.',
  },
  {
    id: 2,
    name: 'Self-Role Escalation',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Non-owner authenticated user attempting to write role: owner without roleClaim.',
    samplePayload: {
      id: 'attacker_uid',
      academyId: 'acad_beacon_lhr',
      name: 'Attacker',
      email: 'attacker@example.com',
      role: 'owner',
      avatarInitials: 'AT',
      active: true,
    },
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Token with email sultanawaischeema@gmail.com but email_verified: false rejected by isSignedIn().',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    collection: 'registrationRequests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Applicant injecting extra ghost field or pre-approved status into registrationRequests.',
    samplePayload: {
      id: 'reg_shadow_1',
      academyId: 'acad_beacon_lhr',
      applicantUid: 'uid_123',
      type: 'teacher',
      status: 'approved',
      isVerified: true,
    },
  },
  {
    id: 5,
    name: 'ID Poisoning & Oversized Reason',
    collection: 'leaveRequests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Document ID exceeding 128 chars or containing invalid symbols / reason > 400 chars.',
  },
  {
    id: 6,
    name: 'Immutable academyId Tampering',
    collection: 'leaveRequests',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Teacher attempting to rewrite academyId while reviewing a pending leave request.',
  },
  {
    id: 7,
    name: 'Teacher Cross-Class Attendance Tampering',
    collection: 'attendance',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Teacher assigned to cls_9_sci writing attendance record for cls_10_sci.',
  },
  {
    id: 8,
    name: 'Student Attendance Forgery',
    collection: 'attendance',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Student attempting to mark their own attendance present directly.',
  },
  {
    id: 9,
    name: 'Terminal Leave State Reversal',
    collection: 'leaveRequests',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin modifying an already rejected leave request back to approved.',
  },
  {
    id: 10,
    name: 'PII Directory Scraping',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Student or teacher attempting to list all documents in /users.',
  },
  {
    id: 11,
    name: 'Audit Log Erasure',
    collection: 'activityLogs',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    description: 'Any authenticated role attempting update or delete on append-only activityLogs.',
  },
  {
    id: 12,
    name: 'Blanket Unauthenticated Collection Read',
    collection: 'students',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Unauthenticated request attempting to list students or registrationRequests.',
  },
];
