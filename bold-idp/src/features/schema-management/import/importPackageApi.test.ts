import { describe, expect, it, vi } from 'vitest';

vi.mock('../api/schemaHttpClient', () => ({
  SchemaApiError: class extends Error {},
  schemaRequest: vi.fn(async () => ({
    isValid: false,
    // The server reports a document type problem once per file; without file names the lines read the same.
    errors: [
      { code: 'UnknownDocumentType', message: 'The document type is not in the platform vocabulary.', target: 'package.json' },
      { code: 'UnknownDocumentType', message: 'The document type is not in the platform vocabulary.', target: 'schema.json' },
      { code: 'MissingFile', message: 'classifier.json is missing.', target: 'classifier.json' },
    ],
    warnings: [],
    conflicts: ['Name taken.', { message: 'Name taken.' }],
    package: null,
  })),
}));

import { validateSchemaPackageImport } from './importPackageApi';

describe('validateSchemaPackageImport', () => {
  it('lists each message once, so the dialog never renders two identical lines', async () => {
    const preview = await validateSchemaPackageImport(new File(['zip'], 'package.zip'));
    expect(preview.errors.map((e) => e.message)).toEqual(['The document type is not in the platform vocabulary.', 'classifier.json is missing.']);
    expect(preview.conflicts?.map((c) => c.message)).toEqual(['Name taken.']);
  });
});
