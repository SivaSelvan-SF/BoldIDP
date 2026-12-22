// TC-022: the Documents grid shows Needs Review / In Review for documents under review, else the document status.
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocumentGrid } from './DocumentGrid';
import { mapRepositoryDocument } from '../documentRepository.service';
import type { RepositoryActionHandlers, RepositoryDocument } from '../types';
import type { MockDocument } from '@/services/mockData';

vi.mock('@/shared/components/SyncfusionWrappers', () => ({
  GridComponent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Badge: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock('./DocumentActions', () => ({ DocumentActions: () => null }));

const raw = { documentId: 'd1', fileName: 'a.pdf', status: 'Completed', confidence: 90 } as MockDocument;
const handlers = { onOpenDocument: vi.fn() } as unknown as RepositoryActionHandlers;
const renderGrid = (d: RepositoryDocument) => render(<DocumentGrid documents={[d]} onSelectDocument={vi.fn()} {...handlers} />);

describe('document review status', () => {
  it('maps reviewStatus from the API item', () => {
    expect(mapRepositoryDocument({ ...raw, reviewStatus: 'InReview' }).reviewStatus).toBe('InReview');
    expect(mapRepositoryDocument(raw).reviewStatus).toBeNull();
  });
  it.each([['NeedsReview', 'Needs Review'], ['InReview', 'In Review']])('shows %s as %s instead of the document status', (value, label) => {
    renderGrid(mapRepositoryDocument({ ...raw, reviewStatus: value }));
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.queryByText('Completed')).toBeNull();
  });
  it('falls back to the document status label when there is no review status', () => {
    renderGrid(mapRepositoryDocument(raw));
    expect(screen.getByText('Completed')).toBeTruthy();
  });
});
