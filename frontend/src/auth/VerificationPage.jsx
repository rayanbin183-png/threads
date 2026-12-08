import { useRef, useState } from 'react';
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
        <OtpCodeInputs />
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

function OtpCodeInputs() {
  const [digits, setDigits] = useState(Array(6).fill(''));
  const inputs = useRef([]);

  function updateFromInput(value, index) {
    const entered = value.replace(/\D/g, '').slice(0, 6 - index);
    if (!entered) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }
    const next = [...digits];
    entered.split('').forEach((digit, offset) => { next[index + offset] = digit; });
    setDigits(next);
    inputs.current[Math.min(index + entered.length, 5)]?.focus();
  }

  function handlePaste(event, index) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6 - index);
    if (!pasted) return;
    event.preventDefault();
    updateFromInput(pasted, index);
  }

  return (
    <fieldset className="otp-code-group">
      <legend>6-digit code</legend>
      <div className="otp-code-inputs" role="group" aria-label="Six-digit verification code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { inputs.current[index] = element; }}
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${index + 1} of 6`}
            maxLength={6}
            value={digit}
            onFocus={(event) => event.target.select()}
            onChange={(event) => updateFromInput(event.target.value, index)}
            onPaste={(event) => handlePaste(event, index)}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && !digit && index > 0) inputs.current[index - 1]?.focus();
              if (event.key === 'ArrowLeft' && index > 0) inputs.current[index - 1]?.focus();
              if (event.key === 'ArrowRight' && index < 5) inputs.current[index + 1]?.focus();
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
