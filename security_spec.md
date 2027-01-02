# MFM Guitar Choir Platform — Security Specification

## Data Invariants

1. **Public Read Isolation**: Anonymous visitors may only read documents with `status == 'published'` (or `siteSettings/main`). Drafts, archived records, `staffRoles`, `participants`, `eventRegistrations`, `attendanceLogs`, and `auditLogs` are never readable publicly.
2. **Verified Admin & Role-Based Authority**: Write operations require an authenticated account with `request.auth.token.email_verified == true` and either the bootstrapped Super Admin email (`johnrufai242@gmail.com`) or an active `staffRoles` record matching the user's verified email.
3. **Scoped Regional & Group Access**: Regional leaders can only read/write participants and registrations matching their `assignedRegion`. Group leaders can only read assigned group members and record `group_attendance` for their `assignedGroup`.
4. **Immutable Audit Trail**: `auditLogs` are append-only by authorised staff; `update` and `delete` are permanently denied.
5. **No Raw Biometrics**: `participants` and `attendanceLogs` strictly reject shadow keys and never permit raw biometric template or fingerprint image storage.
6. **Strict Path & Field Bounds**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces explicit max length, and `hasOnly` prevents shadow field injection.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)

1. Unauthenticated create on `/blogPosts/evil-post`
2. Unauthenticated read on `/participants/GTCH-2026-0001`
3. Unauthenticated list on `/eventRegistrations`
4. Unverified email spoof (`email: 'johnrufai242@gmail.com', email_verified: false`) writing `/siteSettings/main`
5. Shadow field injection (`isAdmin: true` or `fingerprintBlob: 'base64...'`) on `/participants/GTCH-2026-0002`
6. Self-privilege escalation attempting to create `/staffRoles/attacker@example.com` with `role: 'super_admin'`
7. Regional leader (Region 1) reading or creating participant in Region 5
8. Group leader attempting to approve a central registration (`reviewStatus: 'approved'`)
9. Oversized ID poisoning (`/blogPosts/` + 500-char ID)
10. Oversized payload DoS (`title` > 200 chars on `/blogPosts/p1`)
11. Audit log tampering (`update` or `delete` on `/auditLogs/log1`)
12. Reading draft blog post (`status: 'draft'`) as unauthenticated public user
