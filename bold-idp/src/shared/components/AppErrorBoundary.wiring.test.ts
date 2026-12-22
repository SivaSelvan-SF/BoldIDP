import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The app must stay wrapped in the error boundary, so a page error shows a message instead of a blank screen.
describe('app entry', () => {
  it('renders App inside AppErrorBoundary', () => {
    const main = readFileSync(join(__dirname, '..', '..', 'main.tsx'), 'utf8');
    expect(main).toMatch(/<AppErrorBoundary>\s*<App\s*\/>\s*<\/AppErrorBoundary>/);
  });
});
