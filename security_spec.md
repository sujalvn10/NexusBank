# Nexus Digital Bank Security Specification

## Data Invariants
1. **Balance Integrity**: A user's balance must never drop below zero.
2. **Atomic Transfers**: A transfer must decrease sender balance and increase receiver balance in a single transaction (enforced by code and existsAfter logic if applicable, but mostly via client-side transaction logic guarded by rules).
3. **Immutable Identity**: `accountNumber` and `role` are immutable for regular users after creation.
4. **PIN Privacy**: `pinHash` is only readable and writeable by the owner.
5. **Admin Authority**: Admins can read all transactions and user profiles but cannot modify user balances directly without a transaction record.

## The "Dirty Dozen" Payloads

1. **Self-Overdraw**: User tries to transfer $1,000,000 with $10 balance.
2. **Account Hijack**: User tries to update another user's `pinHash`.
3. **Role Escalation**: User tries to set their own `role` to 'admin' during signup.
4. **Ghost Deposit**: User tries to update their own `balance` field directly without a transaction record.
5. **ID Poisoning**: Creating a user with a path variable like `../admins/my-uid`.
6. **Transaction Forgery**: Creating a transaction record where `senderId` is not the authenticated user's UID.
7. **Negative Transfer**: Sending -$100 to "gain" money.
8. **Impersonation**: Updating a transaction status that belongs to someone else.
9. **PII Scraping**: Trying to list all users from the `/users` collection.
10. **Account Number Collision**: Trying to manually set an account number that already exists.
11. **E-PIN Bypass**: Trying to execute a transfer without a valid E-PIN check (handled by app logic, but rules must block direct balance updates).
12. **Terminal State Break**: Trying to change a 'success' transaction to 'failed'.

## The Test Runner (Conceptual)
All the above payloads MUST return `PERMISSION_DENIED` in Firestore Rules.

## Conflict Report
- Identity Spoofing: Blocked by `request.auth.uid == userId` checks.
- State Shortcutting: Blocked by `isValidTransaction()` checking types and values.
- Resource Poisoning: Blocked by `.size()` checks on all strings.
