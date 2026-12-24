import { describe, expect, it } from 'vitest';
import { EXTRACTED_FIELD_COLOR, SELECTED_FIELD_COLOR, getFieldAnnotationColor } from '../../services/AnnotationMappingService';

describe('getFieldAnnotationColor', () => {
  it('outlines every extracted field in the same green, whatever its review status', () => {
    for (const reviewStatus of [undefined, 'NeedsReview', 'Corrected', 'Validated', 'AutoAccepted'] as const) {
      expect(getFieldAnnotationColor({ fieldId: 'a', reviewStatus })).toBe(EXTRACTED_FIELD_COLOR);
    }
    // Table cells too: no per-table or per-field hues.
    expect(getFieldAnnotationColor({ fieldId: 'b', schemaPath: 'LineItems.Amount', rowIndex: 1 })).toBe(EXTRACTED_FIELD_COLOR);
  });
  it('keeps the selected field red and distinct from extracted fields', () => {
    expect(SELECTED_FIELD_COLOR).toBe('#d92d20');
    expect(SELECTED_FIELD_COLOR).not.toBe(EXTRACTED_FIELD_COLOR);
  });
});
