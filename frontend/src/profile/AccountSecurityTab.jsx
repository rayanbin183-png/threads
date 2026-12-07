import { Field, PasswordField } from '../components/FormFields.jsx';

export function AccountSecurityTab({
  securityValidationError,
  changePassword,
  currentPasswordValue,
  setCurrentPasswordValue,
  showCurrentPassword,
  setShowCurrentPassword,
  newPasswordValue,
  setNewPasswordValue,
  showNewPassword,
  setShowNewPassword,
  beginEmailChange,
  deleteAccount,
}) {
  return (
    <div className="surface">
      <h2>Change password</h2>
      {securityValidationError && (
        <p className="security-validation-error" role="alert">
          {securityValidationError}
        </p>
      )}
      <form onSubmit={changePassword} noValidate>
        <PasswordField
          label="Current password"
          name="currentPassword"
          value={currentPasswordValue}
          onChange={(event) => {
            setCurrentPasswordValue(event.target.value);
            setSecurityValidationError('');
          }}
          visible={showCurrentPassword}
          onToggle={() => setShowCurrentPassword((visible) => !visible)}
          autoComplete="current-password"
        />
        <PasswordField
          label="New password"
          name="newPassword"
          value={newPasswordValue}
          onChange={(event) => {
            setNewPasswordValue(event.target.value);
            setSecurityValidationError('');
          }}
          visible={showNewPassword}
          onToggle={() => setShowNewPassword((visible) => !visible)}
          autoComplete="new-password"
        />
        <button className="black-button">Update password</button>
      </form>
      <hr />
      <h2>Change email</h2>
      <form onSubmit={beginEmailChange}>
        <Field label="New email address" name="email" type="email" />
        <button className="outline-button">Send verification code</button>
      </form>
      <hr />
      <div className="delete-account">
        <h2>Delete account</h2>
        <p>This permanently removes your customer account and saved profile information.</p>
        <button type="button" className="delete-account-button" onClick={deleteAccount}>
          Delete my account
        </button>
      </div>
    </div>
  );
}
