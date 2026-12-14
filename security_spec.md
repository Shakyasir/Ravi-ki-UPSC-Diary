# Security Specification — Ravi Ki UPSC Diary (Firestore Rules)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every user profile (`/users/{userId}`) and all 15 subcollections under `/users/{userId}/...` belong exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's records.
2. **Verified Identity**: All writes and reads require an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
3. **Parent Master Gate**: Subcollection documents can only be created, updated, or deleted if the parent `/users/{userId}` document exists.
4. **Path Variable Hardening**: Every single-document operation (`get`, `create`, `update`, `delete`) validates document IDs with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
5. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` are immutable after creation; `createdAt == request.time` on create, and `updatedAt == request.time` on create and update.
6. **Zero Shadow Fields & Bounded Sizes**: Every collection enforces exact `hasAll` / `hasOnly` keys on create and `affectedKeys().hasOnly(...)` on update, with strict `.size()` bounds on every string and array field.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `get /users/uid123` with `request.auth == null`.
2. **Cross-Tenant Profile Read (PII Leak)**: `get /users/victimUid` as `attackerUid`.
3. **Cross-Tenant Subcollection List**: `list /users/victimUid/diary_entries` as `attackerUid`.
4. **Unverified Email Write**: `create /users/uid123` with `email_verified: false`.
5. **Identity Spoofing on Create**: `create /users/uid123/today_tasks/task-1` with `ownerId: "victimUid"`.
6. **Shadow Field Injection on Create**: `create /users/uid123/today_tasks/task-1` with extra ghost key `isAdmin: true`.
7. **Shadow Field Injection on Update**: `update /users/uid123/today_tasks/task-1` adding ghost key `role: "superadmin"`.
8. **Immutable Owner Tampering**: `update /users/uid123/study_entries/study-1` changing `ownerId` or `createdAt`.
9. **Client Timestamp Forgery**: `create /users/uid123/goals/goal-1` with client-forged `createdAt` != `request.time`.
10. **ID Poisoning Attack**: `create /users/uid123/backlog/../../../etc/passwd` or 500-char ID.
11. **Value Poisoning / Resource Exhaustion**: `update /users/uid123/diary_entries/diary-1` with 200KB string in `thoughtsAndFeelings` or invalid boolean type in `title`.
12. **Orphaned Subcollection Write**: `create /users/uid123/today_tasks/task-1` when `/users/uid123` parent document does not exist.
