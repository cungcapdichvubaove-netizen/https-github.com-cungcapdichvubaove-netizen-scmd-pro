# Security Specification - SCMD Pro

## 1. Data Invariants
- A **Checkpoint** must always belong to a valid `tenantId`.
- A **PatrolLog** must reference a valid `staffId`, `checkpointId`, and `tenantId`. The `staffId` must exist and be part of the `tenantId`.
- An **Incident** must be associated with a `tenantId`.
- **Staff** records are strictly partitioned by `tenantId`.
- **Tenants** can only be modified by Super Admins.
- **News** are public (read-only for users), but can only be modified by Super Admins.

## 2. The Dirty Dozen (Malicious Payloads)
1. **Identity Theft (Staff):** Attendant types to create a staff record with another user's `staffId`.
2. **Tenant Hijacking:** Attendant tries to update another tenant's configuration by guessing the `tenantId`.
3. **Ghost Incident:** Create an incident with a future timestamp or spoofed reporter ID.
4. **Log Tampering:** Update a patrol log to change the `status` from `missed` to `completed` after the fact.
5. **Unauthorized Checkpoint Creation:** A staff member tries to create a new checkpoint without admin rights.
6. **PII Scraping:** A guard tries to read the full `Staff` collection of another tenant.
7. **Role Escalation:** A staff member tries to update their own record to set `role: 'admin'`.
8. **Orphaned Writes:** Creating a log for a checkpoint that doesn't exist.
9. **Spam Feedback:** Creating 1000 feedback documents with huge strings.
10. **Admin Lookalike:** Creating a document in `/superadmins/` with the current user's UID to spoof admin status.
11. **Timestamp Manipulation:** Setting `createdAt` to 10 years ago to bypass chronological sorting.
12. **Shadow Field Injection:** Adding a `isVerified: true` field to a `Tenant` document during an update.

## 3. Test Runner (Conceptual)
The `firestore.rules.test.ts` will verify these payloads return `PERMISSION_DENIED`.
