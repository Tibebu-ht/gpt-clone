import { useState } from 'react';
import { Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import styles from './AuthScreen.module.css';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1.1-3.4 1.1-3.9 0-5.3-2.6-5.5-3.8l-3.2 2.5C4.8 19.4 8.1 21.5 12 21.5z"
      />
      <path
        fill="#4285F4"
        d="M21.1 14.2c0-.5-.1-.9-.1-1.3H12v3.9h5.5c-.3 1.2-1.1 2.2-2.1 2.8l2.9 2.4c1.7-1.6 2.8-4 2.8-7.8z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-1.05-.01-1.9-2.78.62-3.37-1.2-3.37-1.2-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.36 9.36 0 0 1 12 6.88c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2z" />
    </svg>
  );
}

export default function AuthScreen() {
  const { login, register, startOAuth, providers, authError, setAuthError } =
    useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const switchMode = nextMode => {
    setMode(nextMode);
    setAuthError('');
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (isSubmitting) return;

    setAuthError('');
    setIsSubmitting(true);
    try {
      if (isRegister) {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }
    } catch (error) {
      const message =
        error.response?.data?.message ||
        'Authentication failed. Please try again.';
      setAuthError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <Sparkles size={20} />
          </div>
          <span>ChatGPT Clone</span>
        </div>

        <h1 className={styles.title}>
          {isRegister ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className={styles.subtitle}>
          {isRegister
            ? 'Sign up to keep your conversations saved privately.'
            : 'Sign in to access your private chat history.'}
        </p>

        {authError && (
          <div className={styles.errorBox} role="alert">
            <AlertCircle size={16} className={styles.errorIcon} />
            <span>{authError}</span>
          </div>
        )}

        <div className={styles.oauthGroup}>
          <button
            type="button"
            className={`${styles.oauthBtn} ${!providers.google ? styles.oauthUnconfigured : ''}`}
            onClick={() => startOAuth('google')}
            disabled={isSubmitting}
          >
            <span className={styles.oauthLeft}>
              <GoogleIcon />
              <span>Continue with Google</span>
            </span>
            {!providers.google && (
              <span className={styles.setupTag}>Setup needed</span>
            )}
          </button>

          <button
            type="button"
            className={`${styles.oauthBtn} ${!providers.github ? styles.oauthUnconfigured : ''}`}
            onClick={() => startOAuth('github')}
            disabled={isSubmitting}
          >
            <span className={styles.oauthLeft}>
              <GitHubIcon />
              <span>Continue with GitHub</span>
            </span>
            {!providers.github && (
              <span className={styles.setupTag}>Setup needed</span>
            )}
          </button>
        </div>

        <div className={styles.divider}>
          <span>OR</span>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          {isRegister && (
            <label className={styles.field}>
              <span className={styles.label}>Full name</span>
              <input
                type="text"
                className={styles.input}
                placeholder="Jane Doe"
                value={name}
                onChange={e => setName(e.target.value)}
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                disabled={isSubmitting}
              />
            </label>
          )}

          <label className={styles.field}>
            <span className={styles.label}>Email address</span>
            <input
              type="email"
              className={styles.input}
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              required
              disabled={isSubmitting}
            />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Password</span>
            <input
              type="password"
              className={styles.input}
              placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
              minLength={isRegister ? 8 : 1}
              disabled={isSubmitting}
            />
          </label>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className={styles.spinner} />
                <span>{isRegister ? 'Creating account...' : 'Signing in...'}</span>
              </>
            ) : isRegister ? (
              'Create account'
            ) : (
              'Continue'
            )}
          </button>
        </form>

        <p className={styles.switchText}>
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            className={styles.switchBtn}
            onClick={() => switchMode(isRegister ? 'login' : 'register')}
            disabled={isSubmitting}
          >
            {isRegister ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </div>
    </div>
  );
}
