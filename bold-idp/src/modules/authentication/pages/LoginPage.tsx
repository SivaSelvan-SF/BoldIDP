import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useLocalization } from '@/app/providers/LocalizationProvider';
import { loginWithMockCredentials } from '@/services/auth.service';
import { mockUser } from '@/services/mockData';
import { useAppDispatch } from '@/store/hooks';
import { setAuthenticatedUser } from '@/store/authSlice';
import { setActiveTenant } from '@/store/tenantSlice';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must contain at least 6 characters'),
});

type LoginFormValues = z.infer<typeof schema>;

export function LoginPage() {
  const { t } = useLocalization();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: mockUser.email,
      password: 'demo1234',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await loginWithMockCredentials(values.email, values.password);
      dispatch(setAuthenticatedUser(session.user));
      dispatch(setActiveTenant(session.tenant));
      navigate(AppRoutes.dashboard);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Login failed');
    }
  };

  return (
    <div className="panel card" style={{ maxWidth: 560, margin: '64px auto' }}>
      <div className="badge" style={{ marginBottom: 16 }}>{t('mockBadge')}</div>
      <h1>{t('loginTitle')}</h1>
      <p className="muted">{t('loginSubtitle')}</p>
      <form className="form-grid" onSubmit={handleSubmit(onSubmit)}>
        <label className="field">
          <span>Email</span>
          <input {...register('email')} type="email" aria-invalid={Boolean(errors.email)} />
          {errors.email ? <span className="error-text">{errors.email.message}</span> : null}
        </label>
        <label className="field">
          <span>Password</span>
          <input {...register('password')} type="password" aria-invalid={Boolean(errors.password)} />
          {errors.password ? <span className="error-text">{errors.password.message}</span> : null}
        </label>
        {serverError ? <div className="error-text" role="alert">{serverError}</div> : null}
        <button type="submit" className="primary-button" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : t('loginButton')}
        </button>
      </form>
      <p className="muted" style={{ marginTop: 12 }}>
        Demo login: <strong>{mockUser.email}</strong>
      </p>
      <p className="muted" style={{ marginTop: 4 }}>
        Demo password: <strong>demo1234</strong>
      </p>
    </div>
  );
}
