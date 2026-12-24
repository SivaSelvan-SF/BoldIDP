// Validating fields must not scroll the Extraction Fields list back to the selected field; changing the selection still does.
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';

afterEach(cleanup);

const card = (id: string, o: Partial<ReviewFieldCard> = {}): ReviewFieldCard => ({
  fieldId: id, fieldName: `Field ${id}`, fieldValue: 'v', confidencePct: 30, pageNumber: 1,
  validationStatusLabel: 'Needs Review', reviewStatus: 'NeedsReview', reviewReason: 'Low Confidence OCR',
  isDirty: false, originalValue: 'v', hasLocation: false, locationMetadata: null, ...o,
});

const panel = (fields: ReviewFieldCard[], selectedFieldId?: string) => (
  <ExtractionReviewPanel fields={fields} selectedFieldId={selectedFieldId} editable saving={false} onSelect={() => {}} onChange={() => {}} onValidate={() => {}} />
);

describe('Extraction Unavailable', () => {
  it('shows only that message when the document has no extracted fields', () => {
    const { container } = render(panel([]));
    expect(container.querySelector('.extraction-panel__empty')?.textContent).toBe('Extraction Unavailable');
    expect(container.textContent).not.toContain('No fields match');
  });
});

describe('Extraction Fields scrolling', () => {
  const scroll = vi.fn();
  beforeEach(() => {
    scroll.mockClear();
    Element.prototype.scrollIntoView = scroll;
  });

  it('scrolls once to the selected field and not again when fields are validated', () => {
    const fields = ['a', 'b', 'c'].map((id) => card(id));
    const { rerender } = render(panel(fields, 'a'));
    expect(scroll).toHaveBeenCalledTimes(1);

    rerender(panel([card('a'), card('b'), card('c', { reviewStatus: 'Validated', validationStatusLabel: 'Validated' })], 'a'));
    rerender(panel([card('a'), card('b', { reviewStatus: 'Validated', validationStatusLabel: 'Validated' }), card('c', { reviewStatus: 'Validated', validationStatusLabel: 'Validated' })], 'a'));
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('scrolls again when a different field is selected', () => {
    const fields = ['a', 'b'].map((id) => card(id));
    const { rerender } = render(panel(fields, 'a'));
    rerender(panel(fields, 'b'));
    expect(scroll).toHaveBeenCalledTimes(2);
  });
});
