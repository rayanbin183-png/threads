export function Field({
  label,
  name,
  type = 'text',
  required = true,
  autoComplete,
  value,
  onChange,
  onBlur,
  error,
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
      />
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </label>
  );
}

export function PasswordField({
  label,
  name,
  value,
  onChange,
  onBlur,
  visible,
  onToggle,
  autoComplete,
  error,
}) {
  return (
    <label className="field password-field">
      <span>{label}</span>
      <div className="password-wrap">
        <input
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          required
          minLength="8"
          maxLength="128"
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
        />
        <button
          className="password-visibility"
          type="button"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={onToggle}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {visible ? (
              <>
                <path d="M3 3l18 18" />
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
      {error && (
        <small className="password-error" role="alert">
          {error}
        </small>
      )}
    </label>
  );
}
