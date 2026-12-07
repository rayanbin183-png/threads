import { Field, PasswordField } from '../components/FormFields.jsx';
import { GoogleSignIn } from './LoginPage.jsx';

export function RegisterPage(props) {
  const {
    googleEnabled,
    submitGoogleLogin,
    notify,
    submitRegister,
    go,
    registerName,
    setRegisterName,
    registerNameError,
    setRegisterNameError,
    registerEmail,
    setRegisterEmail,
    registerEmailError,
    setRegisterEmailError,
    registerPassword,
    setRegisterPassword,
    registerPasswordError,
    setRegisterPasswordError,
    confirmRegisterPassword,
    setConfirmRegisterPassword,
    confirmRegisterPasswordError,
    setConfirmRegisterPasswordError,
    showRegisterPassword,
    setShowRegisterPassword,
    showConfirmRegisterPassword,
    setShowConfirmRegisterPassword,
    validateFullName,
    validateEmail,
    validateRegistrationPassword,
    validatePasswordConfirmation,
  } = props;

  return (
    <section className="narrow-page">
      <span className="eyebrow">JOIN THE COMMUNITY</span>
      <h1>Create Your Account</h1>
      <p className="muted">Unlock early drops, exclusive releases, and seamless checkout.</p>
      <form className="surface" onSubmit={submitRegister} noValidate>
        <Field
          label="Full Name"
          name="name"
          value={registerName}
          onChange={(event) => {
            setRegisterName(event.target.value);
            if (registerNameError) setRegisterNameError(validateFullName(event.target.value));
          }}
          onBlur={() => setRegisterNameError(validateFullName(registerName))}
          error={registerNameError}
        />
        <Field
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          value={registerEmail}
          onChange={(event) => {
            setRegisterEmail(event.target.value);
            if (registerEmailError) setRegisterEmailError(validateEmail(event.target.value));
          }}
          onBlur={() => setRegisterEmailError(validateEmail(registerEmail))}
          error={registerEmailError}
        />
        <PasswordField
          label="Password (8+ characters, include a number)"
          name="password"
          value={registerPassword}
          onChange={(event) => {
            setRegisterPassword(event.target.value);
            if (registerPasswordError)
              setRegisterPasswordError(validateRegistrationPassword(event.target.value));
            if (confirmRegisterPasswordError)
              setConfirmRegisterPasswordError(
                validatePasswordConfirmation(event.target.value, confirmRegisterPassword)
              );
          }}
          onBlur={() => setRegisterPasswordError(validateRegistrationPassword(registerPassword))}
          visible={showRegisterPassword}
          onToggle={() => setShowRegisterPassword((visible) => !visible)}
          autoComplete="new-password"
          error={registerPasswordError}
        />
        <PasswordField
          label="Confirm Password"
          name="confirmPassword"
          value={confirmRegisterPassword}
          onChange={(event) => {
            setConfirmRegisterPassword(event.target.value);
            setConfirmRegisterPasswordError(
              validatePasswordConfirmation(registerPassword, event.target.value)
            );
          }}
          onBlur={() =>
            setConfirmRegisterPasswordError(
              validatePasswordConfirmation(registerPassword, confirmRegisterPassword)
            )
          }
          visible={showConfirmRegisterPassword}
          onToggle={() => setShowConfirmRegisterPassword((visible) => !visible)}
          autoComplete="new-password"
          error={confirmRegisterPasswordError}
        />
        <button className="black-button">Create Account →</button>
        <div className="or">
          <span>OR CONTINUE WITH</span>
        </div>
        <GoogleSignIn
          googleEnabled={googleEnabled}
          submitGoogleLogin={submitGoogleLogin}
          notify={notify}
        />
        <div className="auth-bottom">
          Already have an account?{' '}
          <button type="button" className="text-link" onClick={() => go('login')}>
            Sign in
          </button>
        </div>
      </form>
    </section>
  );
}
