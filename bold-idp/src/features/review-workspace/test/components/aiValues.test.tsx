import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';
import { toExtractionFieldViewModel } from '../../mappers/reviewMappers';
import type { ExtractionField, ReviewSchemaNode } from '../../types/review';

afterEach(cleanup);

const node = (path: string, displayName: string, kind: ReviewSchemaNode['kind'] = 'field'): ReviewSchemaNode =>
  ({ path, name: path.split('.').pop()!, displayName, kind, required: false, children: [] });

const STRUCTURE: ReviewSchemaNode[] = [
  node('Vendor', 'Vendor'),
  node('Total', 'Total'),
  { ...node('Items', 'Items', 'table'), children: [node('Items.Name', 'Name'), node('Items.Qty', 'Qty')] },
];

const card = (fieldId: string, schemaPath: string, fieldValue: string, extra: Partial<ReviewFieldCard> = {}): ReviewFieldCard => ({
  fieldId, fieldName: schemaPath, fieldValue, schemaPath, confidencePct: 76, pageNumber: 1, validationStatusLabel: 'Needs Review', reviewStatus: 'NeedsReview',
  isDirty: false, hasLocation: false, locationMetadata: null, ...extra,
});
const ai = { filledByAi: true } as const;

const FIELDS: ReviewFieldCard[] = [
  card('vendor', 'Vendor', 'ACME', ai),
  card('total', 'Total', '10'),
  card('n1', 'Items.Name', 'Pen', { rowIndex: 1 }),
  card('q1', 'Items.Qty', '1', { rowIndex: 1, ...ai }),
  card('q2', 'Items.Qty', '2', { rowIndex: 2, ...ai }),
];

const show = (fields = FIELDS, onValidate = vi.fn()) => {
  render(<ExtractionReviewPanel fields={fields} structure={STRUCTURE} editable saving={false} onSelect={() => {}} onChange={() => {}} onValidate={onValidate} />);
  return onValidate;
};
const cardOf = (id: string) => document.querySelector<HTMLElement>(`[data-field-id="${id}"]`)!;
const validated = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.map(([f]) => (f as ReviewFieldCard).fieldId);

describe('values filled by AI', () => {
  it('marks every field and table cell AI filled, and no other', () => {
    show();
    for (const id of ['vendor', 'q1', 'q2']) expect(within(cardOf(id)).getByText('AI')).toBeInTheDocument();
    for (const id of ['total', 'n1']) expect(within(cardOf(id)).queryByText('AI')).toBeNull();
  });

  it('keeps the mark after the reviewer confirmed the value, and drops it when the value was changed', () => {
    show([
      card('vendor', 'Vendor', 'ACME', { ...ai, reviewStatus: 'Validated', validationStatusLabel: 'Validated' }),
      card('total', 'Total', '11', { ...ai, reviewStatus: 'Corrected', validationStatusLabel: 'Corrected', originalValue: '10' }),
    ]);
    expect(within(cardOf('vendor')).getByText('AI')).toBeInTheDocument();
    expect(within(cardOf('total')).queryByText('AI')).toBeNull();
  });

  it('counts the AI values and how many still need confirming', () => {
    show([...FIELDS.slice(0, 4), card('q2', 'Items.Qty', '2', { rowIndex: 2, ...ai, reviewStatus: 'Validated', validationStatusLabel: 'Validated' })]);
    expect(screen.getByText('3 values filled by AI, 2 still to confirm.')).toBeInTheDocument();
  });

  it('shows no AI counter when AI filled nothing', () => {
    show([card('total', 'Total', '10')]);
    expect(screen.queryByText(/filled by AI/)).toBeNull();
  });

  it('has a filter that lists only the AI values', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Filled by AI' }));
    expect(cardOf('vendor')).not.toBeNull();
    expect(cardOf('q2')).not.toBeNull();
    expect(cardOf('total')).toBeNull();
    expect(cardOf('n1')).toBeNull();
  });

  it('Validate all leaves the values filled by AI for the reviewer', () => {
    const onValidate = show();
    fireEvent.click(screen.getByRole('button', { name: 'Validate all' }));
    expect(validated(onValidate)).toEqual(['n1']);
  });

  it('has no Validate all when only AI values are left', () => {
    show(FIELDS.filter((f) => f.fieldId !== 'n1'));
    expect(screen.queryByRole('button', { name: 'Validate all' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Accept row 1' })).toBeInTheDocument();
  });

  it('confirms the AI values of one row with one click', () => {
    const onValidate = show();
    fireEvent.click(screen.getByRole('button', { name: 'Accept row 1' }));
    expect(validated(onValidate)).toEqual(['n1', 'q1']);
  });

  it('takes the mark from the server, and an older server without it shows none', () => {
    const field: ExtractionField = { fieldId: 'a', fieldName: 'Vendor', fieldValue: 'ACME', confidence: 0.76, source: 'Reviewer', pageNumber: 1, validationStatus: 'Validated', locationMetadata: null };
    expect(toExtractionFieldViewModel({ ...field, filledByAi: true }).filledByAi).toBe(true);
    expect(toExtractionFieldViewModel(field).filledByAi).toBe(false);
  });
});
