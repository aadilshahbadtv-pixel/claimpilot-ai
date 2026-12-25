import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Circle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

function getStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;
  if (score <= 1) return { label: 'Weak', color: 'var(--error)' };
  if (score <= 2) return { label: 'Fair', color: 'var(--warning)' };
  if (score === 3) return { label: 'Good', color: 'var(--info)' };
  return { label: 'Strong', color: 'var(--success)' };
}

export function RegisterPage() {
  useDocumentMeta({ title: 'Create account', description: 'Register for ClaimPilot AI.', noindex: true });
  const { register } = useAuth();
  const { resolved } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
    country: 'India',
    privacy_acknowledged: false,
  });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const hasMinLen = form.password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(form.password);
  const hasNumber = /\d/.test(form.password);
  const strength = form.password ? getStrength(form.password) : null;
  const confirmMismatch = form.confirm_password.length > 0 && form.password !== form.confirm_password;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!hasMinLen || !hasLetter || !hasNumber) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    if (!form.privacy_acknowledged) {
      setError('Please acknowledge the Privacy Policy.');
      return;
    }
    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-viewport">
      <div className="auth-topbar">
        <Link to="/" style={{ textDecoration: 'none' }} aria-label="ClaimPilot AI Home">
          <Logo dark={resolved === 'dark'} size={28} />
        </Link>
        <ThemeToggle />
      </div>

      <form className="auth-card" onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8 }}>
          <Logo dark={resolved === 'dark'} size={34} />
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: 'var(--tracking-snug)' }}>Create account</h1>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={17} className="alert-icon" aria-hidden="true" />
            <div className="alert-content">{error}</div>
          </div>
        )}

        <label className="field">
          <span className="field-label">Full name</span>
          <input
            className="input"
            autoComplete="name"
            required
            minLength={2}
            value={form.full_name}
            onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
            placeholder="Your name"
          />
        </label>

        <label className="field">
          <span className="field-label">Email address</span>
          <input
            type="email"
            className="input"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            placeholder="you@example.com"
          />
        </label>

        <div className="field">
          <label htmlFor="reg-password" className="field-label">
            <span>Password</span>
            {strength && <span style={{ fontSize: 12, color: strength.color }}>{strength.label}</span>}
          </label>
          <div className="auth-pw-wrap">
            <input
              id="reg-password"
              type={showPw ? 'text' : 'password'}
              className="input"
              autoComplete="new-password"
              required
              minLength={8}
              aria-describedby="reg-pw-rules"
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Create a password"
              style={{ paddingRight: 42 }}
            />
            <button
              type="button"
              className="auth-pw-btn"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <div id="reg-pw-rules" className="pw-rules" aria-live="polite">
            <span style={{ fontWeight: 500 }}>Password must include at least one letter and one number.</span>
            <span className={`pw-rule-item ${hasMinLen ? 'met' : ''}`}>
              {hasMinLen ? <CheckCircle2 size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
              At least 8 characters
            </span>
            <span className={`pw-rule-item ${hasLetter && hasNumber ? 'met' : ''}`}>
              {hasLetter && hasNumber ? <CheckCircle2 size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
              At least one letter and one number
            </span>
          </div>
        </div>

        <label className="field">
          <span className="field-label">Confirm password</span>
          <input
            type={showPw ? 'text' : 'password'}
            className="input"
            autoComplete="new-password"
            required
            value={form.confirm_password}
            onChange={(e) => setForm((p) => ({ ...p, confirm_password: e.target.value }))}
            placeholder="Re-enter password"
          />
          {confirmMismatch && (
            <span className="field-hint" style={{ color: 'var(--error)' }} role="alert">
              Passwords do not match.
            </span>
          )}
        </label>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: '0.84rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={form.privacy_acknowledged}
            onChange={(e) => setForm((p) => ({ ...p, privacy_acknowledged: e.target.checked }))}
            style={{ marginTop: 3 }}
          />
          <span className="text-muted">
            I acknowledge the <Link to="/privacy" style={{ textDecoration: 'underline', color: 'var(--text)' }}>Privacy Policy</Link>.
          </span>
        </label>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? <><Loader2 size={16} style={{ animation: 'spin 0.9s linear infinite' }} /> Creating...</> : 'Create account'}
        </button>

        <div className="text-sm text-muted" style={{ textAlign: 'center' }}>
          Already have an account? <Link to="/login" style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>Sign in</Link>
        </div>
      </form>
    </div>
  );
}
