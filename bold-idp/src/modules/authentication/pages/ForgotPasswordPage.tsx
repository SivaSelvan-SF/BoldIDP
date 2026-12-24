import { SfInput } from '@/shared/syncfusion/SfInput';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { errorText } from '@/services/apiClient';
import { requestPasswordReset } from '@/services/passwordReset.service';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Public page: the user enters their email and gets a reset link by email. */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const request = useMutation({ mutationFn: () => requestPasswordReset(email.trim()) });
  const invalid = touched && !EMAIL.test(email.trim());

  if (request.isSuccess) {
    return (
      <div className="panel card login-card">
        <h1>Check Your Email</h1>
        <p className="muted">
          If an account exists for <b>{email.trim()}</b>, we have sent a link to reset your password. The link works for one hour.
        </p>
        <p className="muted">No email? Check your spam folder, or ask your administrator to reset your password.</p>
        <Link to={AppRoutes.login}>Back to Sign In</Link>
      </div>
    );
  }

  return (
    <div className="panel card login-card">
      <h1>Forgot Your Password?</h1>
      <p className="muted">Enter the email you sign in with. We will send you a link to set a new password.</p>
      <form
        className="form-grid"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);
          if (EMAIL.test(email.trim())) request.mutate();
        }}
      >
        <div className="field">
          <label htmlFor="forgot-email">Email</label>
          <SfInput id="forgot-email" aria-label="Email" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={invalid} aria-describedby={invalid ? 'forgot-email-error' : undefined} />
          {invalid ? <span id="forgot-email-error" className="error-text">Enter a valid email address</span> : null}
        </div>
        {request.isError ? <div className="error-text" role="alert">{errorText(request.error, 'The request could not be sent. Try again.')}</div> : null}
        <ButtonComponent type="submit" cssClass="primary-button" disabled={request.isPending}>
          {request.isPending ? 'Sending...' : 'Send Reset Link'}
        </ButtonComponent>
      </form>
      <p className="muted login-card__note"><Link to={AppRoutes.login}>Back to Sign In</Link></p>
    </div>
  );
}
