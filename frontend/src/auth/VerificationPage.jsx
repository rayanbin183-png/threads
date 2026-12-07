import { Field, PasswordField } from '../components/FormFields.jsx';

export function VerificationPage({
  mode,
  otpEmail,
  verifyCode,
  resendCode,
  otpResendSeconds,
  resendingOtp,
  resetPassword,
  setResetPassword,
  showResetPassword,
  setShowResetPassword,
  confirmResetPassword,
  setConfirmResetPassword,
  showConfirmResetPassword,
  setShowConfirmResetPassword,
}) {
  return (
    <section className="narrow-page">
      <span className="eyebrow">SECURE VERIFICATION</span>
      <h1>{mode === 'verify' ? 'Check your inbox' : 'Reset password'}</h1>
      <p className="muted">
        We sent a six-digit code to <b>{otpEmail}</b>. It expires in 10 minutes.
      </p>
      <form className="surface" onSubmit={verifyCode}>
        <Field label="6-digit code" name="code" />
        <div className="resend">
          Didn't get the code?{' '}
          <button
            type="button"
            className="text-link"
            onClick={resendCode}
            disabled={otpResendSeconds > 0 || resendingOtp}
          >
            {resendingOtp
              ? 'Sending…'
              : otpResendSeconds > 0
                ? `Resend code in 00:${String(otpResendSeconds).padStart(2, '0')}`
                : 'Resend code'}
          </button>
        </div>
        {mode === 'reset' && (
          <>
            <PasswordField
              label="New password"
              name="password"
              value={resetPassword}
              onChange={(event) => setResetPassword(event.target.value)}
              visible={showResetPassword}
              onToggle={() => setShowResetPassword((visible) => !visible)}
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirm New Password"
              name="confirmPassword"
              value={confirmResetPassword}
              onChange={(event) => setConfirmResetPassword(event.target.value)}
              visible={showConfirmResetPassword}
              onToggle={() => setShowConfirmResetPassword((visible) => !visible)}
              autoComplete="new-password"
              error={
                confirmResetPassword && resetPassword !== confirmResetPassword
                  ? 'Passwords do not match.'
                  : ''
              }
            />
          </>
        )}
        <button className="black-button">
          {mode === 'verify' ? 'Verify & create account' : 'Update password'} →
        </button>
      </form>
    </section>
  );
}
