import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type MockUser = {
  userId: string;
  userName: string;
  email: string;
  role: string;
  tenantId: string;
  tenantName: string;
  /**
   * S-004R (WP-CS004R-04): optional review permission strings (e.g. 'Review.Read').
   * Additive only — absent means no review permissions; legacy callers are unaffected.
   */
  permissions?: string[];
};

type AuthState = {
  status: 'anonymous' | 'authenticated';
  user: MockUser | null;
};

const initialState: AuthState = {
  status: 'anonymous',
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthenticatedUser(state, action: PayloadAction<MockUser>) {
      state.status = 'authenticated';
      state.user = action.payload;
    },
    clearAuthenticatedUser(state) {
      state.status = 'anonymous';
      state.user = null;
    },
  },
});

export const { setAuthenticatedUser, clearAuthenticatedUser } = authSlice.actions;
export default authSlice.reducer;
