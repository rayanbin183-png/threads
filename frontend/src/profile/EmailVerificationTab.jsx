import { Field } from '../components/FormFields.jsx';

export function EmailVerificationTab({ pendingEmail, verifyEmail, setTab }) {
  return (
    <form className="surface" onSubmit={verifyEmail}>
      <h2>Verify your new email</h2>
      <p className="muted">A code was sent to {pendingEmail}.</p>
      <Field label="6-digit verification code" name="code" />
      <button className="black-button">Verify email</button>
      <button type="button" className="text-link" onClick={() => setTab('security')}>
        Cancel
      </button>
    </form>
  );
}
