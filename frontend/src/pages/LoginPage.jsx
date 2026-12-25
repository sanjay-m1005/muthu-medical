import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, AlertCircle, ShieldCheck } from 'lucide-react';
import muruganImg from '../assets/murugan.jpg';
import { loginWithPassword, resolveImageUrl, warmUpApi } from '../services/inventoryService';
import './LoginPage.css';

export default function LoginPage({ onLoginSuccess, siteSettings }) {
  const shopName = siteSettings?.shopName || 'MUTHU MEDICAL';
  const logoSrc = siteSettings?.logoImagePath
    ? resolveImageUrl(siteSettings.logoImagePath)
    : muruganImg;
  const bgSrc = siteSettings?.loginBackgroundPath
    ? resolveImageUrl(siteSettings.loginBackgroundPath)
    : muruganImg;
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slowWake, setSlowWake] = useState(false);

  // Start waking up the cloud server immediately when the Login screen opens
  useEffect(() => {
    warmUpApi();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!password.trim()) {
      setError('Please enter your password to continue.');
      return;
    }

    setIsSubmitting(true);
    setSlowWake(false);
    const wakeTimer = setTimeout(() => setSlowWake(true), 2500);
    try {
      const res = await loginWithPassword(password);
      if (res.ok) {
        onLoginSuccess();
      } else {
        setError(res.error || 'Incorrect password. Please try again.');
        setPassword('');
      }
    } catch {
      setError('Unable to verify password right now. Please try again.');
    } finally {
      clearTimeout(wakeTimer);
      setIsSubmitting(false);
      setSlowWake(false);
    }
  }

  return (
    <div className="login-page">
      {/* Ambient full-screen background using the exact uploaded Murugan image */}
      <img
        src={bgSrc}
        alt=""
        aria-hidden="true"
        className="login-bg-ambient"
      />
      {/* Crisp full-height portrait background layer */}
      <div className="login-bg-portrait-wrap" aria-hidden="true">
        <img
          src={bgSrc}
          alt={shopName}
          className="login-bg-portrait"
        />
      </div>
      <div className="login-bg-overlay" aria-hidden="true" />

      <main className="login-content">
        <section className="login-card" aria-label={`${shopName} Login`}>
          <div className="login-brand">
            <div className="login-avatar-ring">
              <img src={logoSrc} alt={`${shopName} Logo`} className="login-avatar" />
            </div>
            <h1 className="login-title">{shopName}</h1>
            <p className="login-subtitle">Medicine Inventory &amp; Product Finder</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form" autoComplete="off" noValidate>
            <div className="field">
              <label htmlFor="shop-password">Shop Password</label>
              <div className="password-input-wrap">
                <Lock size={18} className="password-leading-icon" aria-hidden="true" />
                <input
                  id="shop-password"
                  name="mm_entry_field"
                  type="text"
                  data-no-uppercase="true"
                  data-lpignore="true"
                  data-form-type="other"
                  className={`input password-input ${showPassword ? '' : 'password-masked'}`}
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  autoFocus
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary login-submit-btn"
              disabled={isSubmitting}
            >
              <LogIn size={18} />
              <span>
                {isSubmitting
                  ? slowWake
                    ? 'Waking up server...'
                    : 'Signing in...'
                  : 'Login'}
              </span>
            </button>

            {isSubmitting && slowWake && (
              <div className="alert alert-info" style={{ fontSize: '0.84rem' }}>
                <span>First open after sleep takes a few seconds — connecting now!</span>
              </div>
            )}
          </form>

          <div className="login-footer">
            <ShieldCheck size={15} />
            <span>Authorized shop staff access only</span>
          </div>
        </section>
      </main>
    </div>
  );
}
