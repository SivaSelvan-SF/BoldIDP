import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useLocalization } from '@/app/providers/LocalizationProvider';
import { signIn } from '@/services/auth.service';
import { useAppDispatch } from '@/store/hooks';
import { setAuthenticatedUser } from '@/store/authSlice';
import { setActiveTenant } from '@/store/tenantSlice';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof schema>;

/**
 * Development only: the bootstrap administrator from the server's appsettings.Development.json, pre-filled so a
 * developer can sign in with one click. Production builds (npm run build) start with empty fields.
 */
const DEV_DEFAULTS: LoginFormValues = import.meta.env.DEV
  ? { email: 'john@bold-idp.local', password: 'demo1234' }
  : { email: '', password: '' };

/** Where to go after sign-in: the page the user was sent away from, else the dashboard. */
function targetAfterSignIn(state: unknown) {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && from !== AppRoutes.login ? from : AppRoutes.dashboard;
}

export function LoginPage() {
  const { t } = useLocalization();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEV_DEFAULTS,
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await signIn(values.email, values.password);
      dispatch(setAuthenticatedUser(session.user));
      dispatch(setActiveTenant(session.tenant));
      navigate(targetAfterSignIn(location.state), { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Sign-in failed. Try again.');
    }
  };

  return (
    <div className="panel card login-card">
      <h1>{t('loginTitle')}</h1>
      <p className="muted">{t('loginSubtitle')}</p>
      {import.meta.env.DEV ? (
        <div className="schema-editor__banner login-card__demo">
          <strong>Demo Credentials:</strong>
          <div className="login-card__demo-list">
            <div>Email: <code>john@bold-idp.local</code></div>
            <div>Password: <code>demo1234</code></div>
          </div>
        </div>
      ) : null}
      <form className="form-grid" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label className="field">
          <span>Email</span>
          <input {...register('email')} type="email" autoComplete="username" autoFocus={!DEV_DEFAULTS.email} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'login-email-error' : undefined} />
          {errors.email ? <span id="login-email-error" className="error-text">{errors.email.message}</span> : null}
        </label>
        <label className="field">
          <span>Password</span>
          <input {...register('password')} type="password" autoComplete="current-password" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'login-password-error' : undefined} />
          {errors.password ? <span id="login-password-error" className="error-text">{errors.password.message}</span> : null}
        </label>
        <Link className="login-card__link" to={AppRoutes.forgotPassword}>Forgot Password?</Link>
        {serverError ? <div className="error-text" role="alert">{serverError}</div> : null}
        <ButtonComponent type="submit" cssClass="primary-button" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : t('loginButton')}
        </ButtonComponent>
      </form>
      <p className="muted login-card__note">
        New user? Open the invitation link your administrator sent you to set your password.
      </p>
    </div>
  );
}
