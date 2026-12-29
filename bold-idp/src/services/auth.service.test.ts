import { beforeEach, describe, expect, it } from 'vitest';
import { clearMockSession, restoreMockSession } from './auth.service';

const KEY = 'bold-idp.mock-session';
const seed = (email = 'john@bold-idp.local') => window.sessionStorage.setItem(KEY, JSON.stringify({ user: { email }, tenant: {} }));

describe('mock session persistence (survives a browser refresh)', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('restores the user saved at login', () => {
    seed();
    expect(restoreMockSession()?.user.email).toBe('john@bold-idp.local');
  });
  it('restores nothing after logout or with corrupt data', () => {
    seed();
    clearMockSession();
    expect(restoreMockSession()).toBeNull();
    window.sessionStorage.setItem('bold-idp.mock-session', '{bad');
    expect(restoreMockSession()).toBeNull();
  });
  it('lets stored values win over the mock defaults', () => {
    window.sessionStorage.setItem('bold-idp.mock-session', JSON.stringify({ user: { email: 'real@corp.com' }, tenant: {} }));
    expect(restoreMockSession()?.user.email).toBe('real@corp.com');
  });
});
