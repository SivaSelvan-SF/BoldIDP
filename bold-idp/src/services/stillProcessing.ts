const compactStatus = (value: unknown) => (typeof value === 'string' ? value.replace(/[^a-z]/gi, '').toLowerCase() : '');

/**
 * True only while the server is still working on the document (Uploaded/Queued/Processing).
 * A status the client does not recognise (e.g. Archived) never counts as work in flight, so it cannot keep the
 * 5-second refresh running for ever. The shared toLifecycleState mapping (used for display) is unchanged.
 */
export function isStillProcessingStatus(status: unknown, currentStage?: unknown): boolean {
  switch (compactStatus(status)) {
    case 'uploaded':
    case 'queued':
      return true;
    case 'processing':
      return compactStatus(currentStage) !== 'extractioncompleted';
    default:
      return false;
  }
}
