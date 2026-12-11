# BATTLEZONE Firestore Security Specification

## Data Invariants
1. Every document in `/players/{userId}` MUST belong to `request.auth.uid == userId` and contain `uid == request.auth.uid`.
2. PII (`email`, `provider`, `emailVerified`) is strictly isolated in `/players/{userId}/private/account`, readable and writable ONLY by the owning UID (`request.auth.uid == userId`).
3. Every string field is bounded by exact `.size()` limits matching `firebase-blueprint.json`, and `username` matches `^[A-Za-z0-9_-]{3,16}$`.
4. `createdAt` is immutable after creation (`incoming().createdAt == existing().createdAt`), and timestamps are strictly server-verified (`request.time`).
5. `wins` can never exceed `totalMatches`, and match stat updates are bounded per match (preventing arbitrary stat inflation).
6. No shadow/unknown fields (`hasOnly`), no blanket list scraping (`allow list` scoped to `resource.data.uid == request.auth.uid`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/players/userA`
2. Cross-user read of `/players/userB/private/account` (PII leak attempt)
3. Identity spoofing create: `/players/userA` with `{ uid: "userB", ... }`
4. Shadow field injection on create: `/players/userA` with `{ ..., isAdmin: true }`
5. Shadow field injection on update: updating `/players/userA` with `{ username: "NewName", role: "admin" }`
6. Oversized username (`"A".repeat(200)`) or invalid characters (`"bad<script>"`)
7. Oversized `photoURL` (`> 500` chars) or `javascript:` URL scheme
8. Client-forged `createdAt` timestamp not equal to `request.time`
9. Mutating immutable `createdAt` or `uid` during profile update
10. Impossible stats: `{ wins: 99, totalMatches: 1 }` or `{ level: 50000 }`
11. Resource ID poisoning: creating `/players/../../../etc/passwd` or 200-char ID
12. Blanket collection scrape: listing `/players` without filtering `where('uid', '==', request.auth.uid)`
