import { GoogleLogin } from '@react-oauth/google';

export function GoogleSignIn({ googleEnabled, submitGoogleLogin, notify }) {
  return googleEnabled ? (
    <div className="google-login">
      <GoogleLogin
        onSuccess={submitGoogleLogin}
        onError={() =>
          notify(
            'Google sign-in could not open. Check the OAuth authorized origin for localhost:5173 and restart the frontend.'
          )
        }
        theme="outline"
        shape="rectangular"
        text="continue_with"
        width="240"
      />
    </div>
  ) : (
    <button className="google" type="button" disabled>
      G&nbsp;&nbsp; Google <small>Set up Google OAuth to enable</small>
    </button>
  );
}

export function LoginPage({
  googleEnabled,
  submitGoogleLogin,
  notify,
  submitLogin,
  showLoginPassword,
  setShowLoginPassword,
  loginPassword,
  setLoginPassword,
  go,
}) {
  return (
    <section className="auth-grid">
      <div className="auth-card login-card">
        <span className="eyebrow portal-badge">● CUSTOMER PORTAL</span>
        <h1>Welcome Back</h1>
        <p>Enter your credentials to access your orders, wishlist, and saved addresses.</p>
        <form onSubmit={submitLogin}>
          <label className="login-field">
            <span>
              Email Address <small>REQUIRED</small>
            </span>
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <div className="label-line">
            <label htmlFor="login-password">Password</label>
            <button type="button" className="text-link" onClick={() => go('forgot')}>
              Forgot password?
            </button>
          </div>
          <div className="password-wrap">
            <input
              id="login-password"
              name="password"
              type={showLoginPassword ? 'text' : 'password'}
              minLength="8"
              maxLength="128"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
            <button
              className="password-visibility"
              type="button"
              aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showLoginPassword}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setShowLoginPassword((visible) => !visible)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {showLoginPassword ? (
                  <>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1.1-1.2 2.3-2.3 3.3" />
                    <path d="M6.2 6.2C4.3 7.4 3 9.3 2.5 12c.8 2.4 4.2 7 9.5 7 1.1 0 2.1-.2 3.1-.6" />
                  </>
                ) : (
                  <>
                    <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                )}
              </svg>
            </button>
          </div>
          <label className="remember">
            <input name="remember" type="checkbox" defaultChecked />
            Remember this device for 30 days
          </label>
          <button className="black-button">
            Sign In to THREADS <b>→</b>
          </button>
        </form>
        <div className="or">
          <span>OR CONTINUE WITH</span>
        </div>
        <GoogleSignIn
          googleEnabled={googleEnabled}
          submitGoogleLogin={submitGoogleLogin}
          notify={notify}
        />
        <div className="auth-bottom">
          New to THREADS?{' '}
          <button className="text-link" onClick={() => go('register')}>
            Create an account
          </button>
        </div>
      </div>
    </section>
  );
}
