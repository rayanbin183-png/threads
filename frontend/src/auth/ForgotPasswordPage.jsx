import { Field } from '../components/FormFields.jsx';

export function ForgotPasswordPage({ sendReset, go }) {
  return (
    <section className="narrow-page">
      <span className="eyebrow">ACCOUNT RECOVERY</span>
      <h1>Reset Password</h1>
      <p className="muted">We will send a secure reset code to your email.</p>
      <form className="surface" onSubmit={sendReset}>
        <Field label="Email Address" name="email" type="email" autoComplete="email" />
        <button className="black-button">Send reset code →</button>
        <div className="auth-bottom">
          Remember your password?{' '}
          <button type="button" className="text-link" onClick={() => go('login')}>
            Back to login
          </button>
        </div>
      </form>
    </section>
  );
}
