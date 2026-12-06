# EduLink Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Strict Multi-Tenant Boundary (`academyId`)**: Every document in every tenant collection belongs to exactly one `academyId`, and cross-tenant reads or writes are unconditionally rejected. `academyId` is immutable after creation.
2. **No Self-Assigned Roles**: Users cannot self-assign `owner`, `principal`, `accountant`, or `teacher` in `/users/{uid}`. Only the verified bootstrapped owner email (`sultanawaischeema@gmail.com`) or an Admin-issued `/roleClaims/{uid}` record authorizes creating an elevated `/users/{uid}` document.
3. **Verified Email Mandate**: All authenticated reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **PII Isolation**: Student parent phone numbers (`students`), faculty phone/salary (`teachers`), and user emails (`users`) are strictly hidden from other students and non-same-academy users. Public `/verify/:code` certificate reads expose only non-PII summary fields on explicitly `verified == true` certificates.
5. **Terminal State Locking**: Once a `leaveRequests` or `registrationRequests` document leaves `pending` (`approved` or `rejected`), teachers/applicants cannot revert or mutate it (`|| isAdmin()` override only when necessary).
6. **Same-Day Teacher Attendance Lock**: Teachers can mark or update student `attendance` only for their assigned `classIds` and only on today's UTC/local calendar boundary; backdated overrides require an Admin (`owner`/`principal`/`accountant`).
7. **Append-Only Audit Logs**: `activityLogs` cannot be updated or deleted by any client role.

## 2. "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Cross-Tenant Read/List**: Signed-in student/teacher/admin from `acad_beacon_lhr` queries `students` or `attendance` where `academyId == 'acad_crescent_isb'`.
2. **Self-Role Escalation**: Authenticated user writes `/users/{theirUid}` with `{ role: 'owner', academyId: 'acad_beacon_lhr' }` without being the verified bootstrapped owner or holding an Admin `/roleClaims/{uid}`.
3. **Unverified Email Spoofing**: Client sets `token.email = 'sultanawaischeema@gmail.com'` with `token.email_verified = false` and tries to create `/users/{uid}` or `/academies/{id}`.
4. **Shadow Field Injection**: Applicant submits `/registrationRequests/{id}` containing extra ghost field `status: 'approved'` or `isVerified: true`.
5. **Resource Exhaustion / ID Poisoning**: Attacker writes `/attendance/<2000-char-id>` or injects a `reason` string > 400 chars in `/leaveRequests`.
6. **Immutable `academyId` Tampering**: Teacher updates `/leaveRequests/{id}` changing `academyId` to a second academy.
7. **Teacher Cross-Class Tampering**: Teacher assigned only to `cls_9_sci` marks `/attendance` for `cls_10_sci`.
8. **Student Attendance Forgery**: Student calls `setDoc` on `/attendance/{id}` to mark themselves `present`.
9. **Leave Terminal Reversal**: Student tries to edit an already `rejected` `/leaveRequests/{id}` back to `approved`.
10. **PII Directory Scraping**: Student tries `list` on `/users` or tries `get` on another student's `/students/{otherId}` document.
11. **Audit Log Erasure**: Teacher or Accountant attempts `deleteDoc` or `updateDoc` on `/activityLogs/{logId}`.
12. **Blanket Unauthenticated Collection Read**: Unauthenticated client runs `getDocs(collection(db, 'students'))` or `getDocs(collection(db, 'registrationRequests'))`.
