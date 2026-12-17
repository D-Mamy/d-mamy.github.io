# Security Specification & Hardened Rules Audit

## 1. Data Invariants
1. **Identity Integrity**: Users can only create or modify their own profile under `/users/{userId}` and cannot self-assign `role: "admin"`.
2. **Admin Bootstrap**: `jonih.jones24@gmail.com` with `email_verified == true` or documents in `/admins/{uid}` define admin privileges.
3. **Merchant Verification Gate**: Merchants cannot self-verify (`verified: true`) or inflate `balanceAvailable`/`totalRevenue` on creation or update; only admins can verify merchants or adjust balances/commissions.
4. **Product Ownership & Stock Integrity**: Only the owning merchant (`ownerId == request.auth.uid`) or admin can create, edit, or delete products. Customers cannot overwrite prices or descriptions; stock adjustments are bounded.
5. **Order Isolation & Commission Integrity**: Orders are strictly readable only by `customerId`, `merchantOwnerId`, or `isAdmin()`. Customers cannot mark their own `paymentStatus: "paid"` fraudulently unless creating a valid checkout order, and cannot modify `platformCommissionIdr` or `merchantNetIdr` after creation. Terminal status (`selesai` / `dibatalkan`) locks further non-admin edits.
6. **Payout Governance**: Merchants can only request payouts for their own merchant account (`ownerId == request.auth.uid`) with `status == "pending"`. Only admins can approve, mark paid, or reject payouts.
7. **PII Protection**: `/users/{userId}` containing email/phone is strictly readable/writable by `isOwner(userId)` or `isAdmin()`.
8. **Notification Scoping**: Notifications are strictly scoped to `resource.data.userId == request.auth.uid` or `isAdmin()`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1` -> Denied
2. Authenticated non-owner read of `/users/other_uid` -> Denied
3. Self-escalation on `/users/u1` create with `role: "admin"` -> Denied
4. Self-verification on `/merchants/m1` create with `verified: true` by non-admin -> Denied
5. Ghost field injection (`isSuperAdmin: true`) on `/products/p1` -> Denied
6. Spoofed `ownerId` on `/products/p1` create (`ownerId != request.auth.uid`) -> Denied
7. Unverified email user attempting write to `/orders/o1` -> Denied
8. Non-owner customer listing all `/orders` without `customerId == uid` filter -> Denied
9. Merchant attempting to approve their own `/payouts/pay1` (`status: "paid"`) -> Denied
10. Modifying `createdAt` immutable timestamp on `/orders/o1` update -> Denied
11. Updating `/orders/o1` after terminal status `selesai` by non-admin -> Denied
12. Over-sized 5KB string injection into `/products/{id}` path variable -> Denied
