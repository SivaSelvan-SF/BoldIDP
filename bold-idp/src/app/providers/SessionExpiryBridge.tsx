import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { clearMockSession } from '@/services/auth.service';
import { setUnauthorizedHandler } from '@/services/sessionExpiry';
import { clearAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant } from '@/store/tenantSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

/** On a 401 while signed in: clear the session and go to the Session Expired page. Parallel 401s act once. */
export function SessionExpiryBridge() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authenticated = useAppSelector((state) => state.auth.status === 'authenticated');

  useEffect(() => {
    if (!authenticated) {
      setUnauthorizedHandler(null);
      return undefined;
    }
    let handled = false;
    setUnauthorizedHandler(() => {
      if (handled) return;
      handled = true;
      clearMockSession();
      dispatch(clearAuthenticatedUser());
      dispatch(clearActiveTenant());
      navigate(AppRoutes.sessionExpired, { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [authenticated, dispatch, navigate]);

  return null;
}
