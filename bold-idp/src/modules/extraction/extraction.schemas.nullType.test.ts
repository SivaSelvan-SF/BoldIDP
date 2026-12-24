import { describe, expect, it } from 'vitest';
import { documentExtractionSchema } from './extraction.schemas';

describe('documentExtractionSchema', () => {
  it('accepts an empty document whose documentType is null', () => {
    const parsed = documentExtractionSchema.parse({
      documentId: 'D1', documentName: 'empty.pdf', documentType: null, documentStatus: 'Failed', currentStage: 'Extraction',
      progress: 0, overallConfidence: 0, extractedAt: '', extractionEngine: '', extractionVersion: '', fields: [],
    });
    expect(parsed.documentType).toBe('');
  });
});
