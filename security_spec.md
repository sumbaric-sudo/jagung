# Firestore Security Specification — Buku Pintar Jagung

## 1. Data Invariants
1. **Default Deny**: No read or write is permitted unless explicitly allowed by an authenticated, email-verified rule.
2. **PII Isolation**: User email addresses are stored in `/users/{userId}/private/info` and are readable/writable only by `userId` or a verified admin (`febriadrianto7@gmail.com`, `febri.whae29@gmail.com`, or `/admins/{uid}`).
3. **No Self-Assigned Admin Roles**: Users creating `/users/{userId}` must set `role == 'farmer'` unless they already satisfy `isAdmin()`. They cannot escalate `role` on update.
4. **Master Gate Ownership**: Every `/blocks/{blockId}` document binds `ownerUid == request.auth.uid`. Every subcollection record (`harvests`, `fertilizations`, `cashbook`, `diagnostics`) under `/blocks/{blockId}` verifies parent block existence and ownership via `get(/databases/$(database)/documents/blocks/$(blockId)).data.ownerUid == request.auth.uid` (or `isAdmin()`), as well as `incoming().block_id == blockId` and `incoming().ownerUid == parent.ownerUid`.
5. **Immutable Identity & Timestamps**: `ownerUid`, `block_id`, `id`, `created_at`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Corn Schema & Size Guards**: Every document enforces strict key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), corn-specific enums (`planting_spacing`, `variety_type`, `soil_type`, `fertilizer_type`, `harvest_form`, `zone`, `symptom`), bounded string `.size()`, positive/bounded numbers, and regex `isValidId()` on path variables.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` reading `/blocks/blk-1`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` creating a block.
3. **Admin Email Spoofing**: Attacker sets `token.email == 'febri.whae29@gmail.com'` with `email_verified: false`.
4. **Identity Spoofing on Create**: User A sets `ownerUid: 'user-B'` on `/blocks/blk-x`.
5. **Privilege Escalation**: User A creates `/users/userA` with `role: 'researcher'` or writes `/admins/userA`.
6. **Shadow / Ghost Field Injection**: User A adds `isVerified: true` to `/blocks/blk-x`.
7. **Orphaned Subcollection Write**: User A writes `/blocks/nonexistent/harvests/h1` or `/blocks/userB-block/harvests/h1`.
8. **Cross-Tenant List Scraping**: User A runs `list` on `/blocks` without `where('ownerUid', '==', uid)` or queries `/users`.
9. **Path ID Poisoning**: User A writes `/blocks/${'a'.repeat(500)}`.
10. **Immutable Field Tampering**: User A updates `ownerUid` or `createdAt` on an existing block.
11. **Timestamp Forgery**: User A sets `createdAt` to a past client timestamp instead of `request.time`.
12. **Array / Type Poisoning**: User A submits `differential_checks_verified` with > 10 entries or non-string element `[123]`.
