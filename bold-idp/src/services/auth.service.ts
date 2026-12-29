import { delay } from './api.service';
import { requestJson, isServerApiConfigured } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { mockTenant, mockUser } from './mockData';

const SESSION_KEY = 'bold-idp.mock-session';

export type MockSession = {
  user: typeof mockUser;
  tenant: typeof mockTenant;
};

export async function loginWithMockCredentials(email: string, password: string): Promise<MockSession> {
  const normalizedEmail = email.toLowerCase();
  const allowedEmails = new Set([
    mockUser.email.toLowerCase(),
    'demo.user@bold-idp.local',
  ]);

  if (isServerApiConfigured()) {
    const response = await requestJson<Partial<MockSession>>(
      API_ENDPOINTS.auth.login,
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
    );

    const session: MockSession = {
      user: { ...mockUser, ...(response.user ?? {}), email: response.user?.email ?? email },
      tenant: { ...mockTenant, ...(response.tenant ?? {}) },
    };

    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return delay(session);
  }

  if (!allowedEmails.has(normalizedEmail) || password !== 'demo1234') {
    throw new Error('Invalid mock credentials');
  }

  const session = { user: mockUser, tenant: mockTenant };
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return delay(session);
}

export function restoreMockSession(): MockSession | null {
  const raw = window.sessionStorage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }

  try {
    const session = JSON.parse(raw) as MockSession;
    return {
      // Stored values win, as at login, so a server-provided user survives a refresh.
      user: { ...mockUser, ...(session.user ?? {}) },
      tenant: { ...mockTenant, ...(session.tenant ?? {}) },
    };
  } catch {
    return null;
  }
}

export function clearMockSession() {
  window.sessionStorage.removeItem(SESSION_KEY);
}
