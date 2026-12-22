// Review assignment UI: the Assign / Reassign dialog, the queue's "Assigned to" cell and the "new assignment" memory.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssignReviewDialog, type ReviewerChoice } from '../../components/ReviewOutcomeDialogs';
import { AssigneeCell } from '../../pages/ReviewQueuePage';
import type { ReviewQueueItemViewModel } from '../../mappers/reviewMappers';
import { getSeenVersion, isAssignmentSeen, markAssignmentSeen, resetSeenAssignments } from '../../assignment/seenAssignments';

vi.mock('@syncfusion/ej2-react-dropdowns', async () => (await import('@/test/utils/syncfusionDropDownMock')).dropDownsModule);

afterEach(cleanup);
beforeEach(() => { window.localStorage.clear(); resetSeenAssignments(); });

const people: ReviewerChoice[] = [
  { id: 'me', displayName: 'Maya Chen', role: 'Manual Review Operator', openReviews: 3, isSelf: true },
  { id: 'john', displayName: 'John Miller', role: 'Manual Review Operator', openReviews: 1 },
  { id: 'lena', displayName: 'Lena Fischer', role: 'Processing Supervisor', openReviews: 0, disabledReason: 'Current reviewer' },
];

const renderDialog = (extra: Partial<Parameters<typeof AssignReviewDialog>[0]> = {}) => {
  const onSubmit = vi.fn();
  render(<AssignReviewDialog open onClose={() => {}} onSubmit={onSubmit} submitting={false} reviewers={people} {...extra} />);
  const dialog = screen.getByRole('dialog');
  return { onSubmit, dialog, user: userEvent.setup() };
};

describe('Assign dialog', () => {
  it('lists each reviewer with role and open reviews, marks you, and blocks the current reviewer', () => {
    const { dialog } = renderDialog();
    const options = within(dialog).getAllByRole('option').map((o) => o.textContent);
    expect(options).toContain('Maya Chen (you) — Manual Review Operator · 3 open reviews');
    expect(options).toContain('John Miller — Manual Review Operator · 1 open review');
    expect(within(dialog).getByRole('option', { name: /Lena Fischer/ })).toBeDisabled();
  });

  it('"Assign to me" picks you, and the comment goes with the assignment', async () => {
    const { dialog, onSubmit, user } = renderDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Assign to me' }));
    await user.type(within(dialog).getByLabelText('Assignment comments'), 'Check the PO number');
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    expect(onSubmit).toHaveBeenCalledWith('me', 'Check the PO number');
  });

  it('reassigning passes the reason; it is optional when nobody has the document open', async () => {
    const { dialog, onSubmit, user } = renderDialog({ reassign: true, currentAssigneeName: 'Lena Fischer' });
    expect(within(dialog).getByText(/Assigned to/)).toHaveTextContent('Assigned to Lena Fischer now.');
    await user.selectOptions(within(dialog).getByLabelText(/Reviewer/), 'john');
    await user.click(within(dialog).getByRole('button', { name: 'Reassign' }));
    expect(onSubmit).toHaveBeenCalledWith('john', '', '');
  });

  it('when someone has it open, a reason is required and only an administrator can reassign', async () => {
    const admin = renderDialog({ reassign: true, lockedByName: 'Lena Fischer', canOverride: true });
    expect(within(admin.dialog).getByRole('note')).toHaveTextContent('Lena Fischer has this document open');
    await admin.user.selectOptions(within(admin.dialog).getByLabelText(/Reviewer/), 'john');
    await admin.user.click(within(admin.dialog).getByRole('button', { name: 'Reassign' }));
    expect(within(admin.dialog).getByRole('alert')).toHaveTextContent('A reason is required.');
    expect(admin.onSubmit).not.toHaveBeenCalled();
    cleanup();

    const supervisor = renderDialog({ reassign: true, lockedByName: 'Lena Fischer', canOverride: false });
    expect(within(supervisor.dialog).getByRole('note')).toHaveTextContent('Only a Tenant Administrator can reassign a review that is open.');
    expect(within(supervisor.dialog).getByRole('button', { name: 'Reassign' })).toBeDisabled();
  });
});

const row = (o: Partial<ReviewQueueItemViewModel>): ReviewQueueItemViewModel => ({
  id: 'r1', name: 'invoice.pdf', reason: '', documentType: 'Invoice', schemaName: 'Invoice', schemaVersion: '', issues: 0,
  confidencePct: 90, classificationConfidenceRaw: null, extractionConfidenceRaw: null, reviewProgress: null,
  status: 'NeedsReview', statusLabel: 'Needs Review', updatedAt: '2026-12-18T09:00:00Z',
  assignee: null, assigneeId: null, isLocked: false, lockedByName: null,
  futureValidationSummary: null, futureConfidenceWarning: null, ...o,
} as ReviewQueueItemViewModel);

describe('Assigned to cell', () => {
  it('shows Unassigned, and who has it open', () => {
    render(<AssigneeCell row={row({ isLocked: true, lockedByName: 'John Miller' })} myId="me" />);
    expect(screen.getByText('Unassigned')).toBeInTheDocument();
    expect(screen.getByText('Open now: John Miller')).toBeInTheDocument();
  });

  it('shows You and New until you open it', () => {
    const { rerender } = render(<AssigneeCell row={row({ assignee: 'Maya Chen', assigneeId: 'me' })} myId="me" />);
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    markAssignmentSeen('me', 'r1');
    rerender(<AssigneeCell row={row({ assignee: 'Maya Chen', assigneeId: 'me' })} myId="me" />);
    expect(screen.queryByText('New')).toBeNull();
  });

  it("shows another reviewer's name without New", () => {
    render(<AssigneeCell row={row({ assignee: 'John Miller', assigneeId: 'john' })} myId="me" />);
    expect(screen.getByText('John Miller')).toBeInTheDocument();
    expect(screen.queryByText('New')).toBeNull();
  });
});

describe('seen assignments', () => {
  it('are remembered per user and survive a reload of the store', () => {
    const before = getSeenVersion();
    markAssignmentSeen('me', 'r9');
    expect(getSeenVersion()).toBe(before + 1);
    resetSeenAssignments();
    expect(isAssignmentSeen('me', 'r9')).toBe(true);
    expect(isAssignmentSeen('someone-else', 'r9')).toBe(false);
  });
});
