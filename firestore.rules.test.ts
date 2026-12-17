// Dirty Dozen Security Rule Verification Spec
// Validates that unauthorized, spoofed, or malformed payloads are denied by firestore.rules.

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated read on /users/u1', path: '/users/u1', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Non-owner read on /users/other_user', path: '/users/other_user', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Self-assign admin role on /users/u1', path: '/users/u1', op: 'create', payload: { role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { name: 'Merchant self-verification on create', path: '/merchants/m1', op: 'create', payload: { verified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field injection on /products/p1', path: '/products/p1', op: 'create', payload: { isSuperAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed ownerId on /products/p1', path: '/products/p1', op: 'create', payload: { ownerId: 'victim_uid' }, expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email write to /orders/o1', path: '/orders/o1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Blanket list query on /orders', path: '/orders', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Merchant self-approving payout status', path: '/payouts/pay1', op: 'update', payload: { status: 'paid' }, expected: 'PERMISSION_DENIED' },
  { name: 'Mutating immutable createdAt on /orders/o1', path: '/orders/o1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Mutating terminal order after selesai', path: '/orders/o1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized path ID injection', path: `/products/${'x'.repeat(200)}`, op: 'get', expected: 'PERMISSION_DENIED' },
];
