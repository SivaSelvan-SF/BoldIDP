import { describe, expect, it } from 'vitest';
import { toReviewEventRows } from '../../fieldReview/auditTrail';
import type { ReviewAuditEntry } from '../../types/review';

const entry = (over: Partial<ReviewAuditEntry>): ReviewAuditEntry => ({
  auditId: Math.random().toString(36),
  reviewId: 'r1',
  tenantId: 't1',
  eventType: 'ReviewAssigned',
  occurredAt: '2026-12-18T09:00:00Z',
  actor: { id: 'u1', name: 'Lena', role: 'Processing Supervisor' },
  ...over,
});

describe('review history: assignment details', () => {
  it('shows who it was assigned to and the comment', () => {
    const [row] = toReviewEventRows([entry({ changes: { assignedTo: { before: null, after: 'id-maya' }, assignedToName: { before: null, after: 'Maya' }, notes: { before: null, after: 'Check the expiry date' } } })]);
    expect(row.label).toBe('Assigned to Maya');
    expect(row.actor).toBe('Lena');
    expect(row.note).toBe('Comment: “Check the expiry date”');
  });

  it('shows both reviewers, the reason and the comment on a reassignment', () => {
    const [row] = toReviewEventRows([entry({ eventType: 'ReviewReassigned', changes: { assignedToName: { before: 'Maya', after: 'Ravi' }, reason: { before: null, after: 'Maya is on leave' }, notes: { before: null, after: 'Urgent' } } })]);
    expect(row.label).toBe('Reassigned from Maya to Ravi');
    expect(row.note).toBe('Reason: Maya is on leave · Comment: “Urgent”');
  });

  it('falls back to the plain label when an older server sends no names', () => {
    const [row] = toReviewEventRows([entry({ changes: { assignedTo: { before: null, after: 'id' } } })]);
    expect(row.label).toBe('Assigned');
    expect(row.note).toBeNull();
  });

  it('lists an administrator lock release but hides ordinary lock open/close', () => {
    const rows = toReviewEventRows([
      entry({ eventType: 'ReviewLocked' }),
      entry({ eventType: 'ReviewUnlocked', metadata: { forced: 'False' } }),
      entry({ eventType: 'ReviewUnlocked', metadata: { forced: 'True' }, actor: { id: 'a', name: 'John', role: 'Tenant Administrator' }, changes: { lockOwnerName: { before: 'Maya', after: null } } }),
    ]);
    expect(rows.map((r) => r.label)).toEqual(['Review lock released from Maya']);
  });
});
