import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../api/axiosClient';
import { roleHome } from '../../utils/roleHome';
import AuthLayout from '../../components/layout/AuthLayout';
import AccentCard from '../../components/ui/AccentCard';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import InlineAlert from '../../components/ui/InlineAlert';
import styles from './LoginPage.module.css';

function loginErrorMessage(error) {
  const apiError = getApiError(error);
  switch (apiError.code) {
    case 'AUTH_INVALID_CREDENTIALS':
      return 'Invalid email or password. Please try again.';
    case 'AUTH_ACCOUNT_DEACTIVATED':
      return 'This account has been deactivated. Contact the administrator.';
    case 'RATE_LIMIT_EXCEEDED':
      return 'Too many sign-in attempts. Please wait a few minutes and try again.';
    default:
      return apiError.message;
  }
}

function returnTarget(from) {
  if (typeof from !== 'string') return null;
  if (!from.startsWith('/') || from === '/login' || from.startsWith('/change-password')) return null;
  return from;
}

export default function LoginPage() {
  const { user, role, mustChangePassword, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    const target = mustChangePassword
      ? '/change-password'
      : returnTarget(location.state?.from) ?? roleHome(role);
    return <Navigate to={target} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email, password });
    } catch (loginError) {
      setError(loginErrorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <AccentCard className={styles.card}>
        <h1 className={styles.cardTitle}>Sign In</h1>
        <p className={styles.subtitle}>Enter your institutional credentials</p>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <FormField id="login-email" label="Email Address" required>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </FormField>

          <FormField id="login-password" label="Password" required>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </FormField>

          {error ? (
            <InlineAlert variant="error" title="Sign in failed">
              {error}
            </InlineAlert>
          ) : null}

          <Button type="submit" className={styles.submit} disabled={submitting}>
            {submitting ? 'Signing In…' : 'Sign In'}
          </Button>
        </form>
      </AccentCard>
    </AuthLayout>
  );
}
