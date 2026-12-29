# Siddhanta Security Specification (Firestore Rules TDD)

## 1. Data Invariants

1. **Per-User Isolation**: Every document under `/users/{userId}` and its subcollections (`charts`, `journalEntries`, `consents`) is strictly owned by `userId == request.auth.uid` with `request.auth.token.email_verified == true`. No cross-user reads or writes are permitted.
2. **Master Gate**: Any subcollection record (`charts`, `journalEntries`, `consents`) requires the parent `/users/{userId}` document to exist and match `ownerId == request.auth.uid`.
3. **Referential Integrity**: A `journalEntries` or `consents` record cannot be created unless its referenced `chartId` exists under `/users/{userId}/charts/{chartId}` and is owned by the same user.
4. **Third-Party Consent Invariant**: Creating a chart with `isSelf == false` strictly requires `subjectConsentRecorded == true`.
5. **Immutable Pre-Event Timestamps**: `loggedAt` on `journalEntries`, `createdAt` on `users` and `charts`, and `recordedAt` on `consents` must equal `request.time` on creation and can never be altered afterward.
6. **Terminal Outcome Locking**: Once a `journalEntries` document transitions from `status == 'pending'` to a terminal outcome (`'hit'`, `'miss'`, or `'unclear'`), its `status` and `encryptedStatement` cannot be modified again.
7. **Append-Only Consent Audit**: `consents` documents can be created and read by their owner, never updated or deleted.
8. **Size & ID Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and every string field has strict `.size()` bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)

1. **Cross-User Chart Read**: User B attempts `get` on `/users/userA/charts/chart1`.
2. **Identity Spoofing on Create**: User A writes `/users/userA/charts/c1` with `ownerId: "userB"`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/userA`.
4. **Shadow Field Injection**: User A creates `/users/userA/charts/c1` with extra ghost key `isAdmin: true`.
5. **Missing Third-Party Consent**: User A creates `/users/userA/charts/c2` with `isSelf: false, subjectConsentRecorded: false`.
6. **Orphaned Journal Entry**: User A creates `/users/userA/journalEntries/j1` referencing non-existent `chartId: "ghost_chart"`.
7. **Backdated Prediction Timestamp**: User A creates `/users/userA/journalEntries/j1` with client-forged `loggedAt` in the past instead of `request.time`.
8. **Terminal State Tampering**: User A attempts to update a `journalEntries` doc whose `status` is already `'miss'` back to `'hit'`.
9. **Value Poisoning on Update**: User A attempts to update `encryptedPayload` with a non-string type or > 32768-byte string.
10. **ID Poisoning**: User A attempts `create` at `/users/userA/charts/` with an invalid 200-char ID containing spaces/symbols.
11. **Consent Audit Tampering**: User A attempts `update` or `delete` on `/users/userA/consents/con1`.
12. **Blanket List Query**: User B attempts `list` on `/users/userA/journalEntries`.
