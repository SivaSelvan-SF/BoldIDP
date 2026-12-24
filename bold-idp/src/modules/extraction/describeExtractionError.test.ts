import { describe, expect, it } from 'vitest';
import { ApiError } from '@/services/apiClient';
import { describeExtractionError } from './describeExtractionError';

describe('describeExtractionError', () => {
  it('decides access-denied from the HTTP status, whatever the message says', () => {
    expect(describeExtractionError(new ApiError('Something Went Wrong', 401)).title).toBe('Access Denied');
    expect(describeExtractionError(new ApiError('Something Went Wrong', 403)).title).toBe('Access Denied');
  });
  it('does not mistake a message that merely contains "403" digits for access denied when a status says otherwise', () => {
    expect(describeExtractionError(new ApiError('Extraction 4031 missing', 404)).title).not.toBe('Access Denied');
  });
  it('reports a 404 as not found', () => {
    expect(describeExtractionError(new ApiError('No extraction for this document', 404)).title).toBe('Extraction Not Found');
  });
  it('keeps the text fallback for errors without a status', () => {
    expect(describeExtractionError(new Error('Request failed with status 403')).title).toBe('Access Denied');
    expect(describeExtractionError(new Error('Request Timed Out')).title).toBe('Extraction Request Timed Out');
    expect(describeExtractionError(new Error('Failed to fetch')).title).toBe('Network Error');
    expect(describeExtractionError('weird').title).toBe('Extraction Unavailable');
  });
  it('uses the caller supplied denied text', () => {
    expect(describeExtractionError(new ApiError('x', 403), 'custom').description).toBe('custom');
  });
});
