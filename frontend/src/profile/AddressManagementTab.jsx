import { useState } from 'react';
import { addressFieldSchemas } from '../validation/authSchemas.js';

export function AddressManagementTab({
  showAddress,
  setShowAddress,
  setEditingAddress,
  setAddressErrors,
  editingAddress,
  addressErrors,
  saveAddress,
  lookupPostalCode,
  addresses,
  setDefault,
  deleteAddress,
}) {
  const [pinLookup, setPinLookup] = useState('');
  async function lookupPin(event) {
    const input = event.currentTarget;
    const code = input.value.trim();
    const country = String(input.form.elements.country?.value || '').trim();
    if (!/^\d{6}$/.test(code) || (country && !/^(india|in)$/i.test(country))) return;
    setPinLookup('loading');
    setAddressErrors((current) => ({ ...current, postalCode: '' }));
    try {
      const { locations } = await lookupPostalCode(code);
      const location = locations?.[0];
      if (!location) throw new Error('We could not find this Indian PIN code.');
      input.form.elements.city.value = location.city;
      input.form.elements.state.value = location.state;
      input.form.elements.country.value = location.country;
      setAddressErrors((current) => ({ ...current, city: '', state: '', country: '', postalCode: '' }));
      setPinLookup('success');
    } catch (error) {
      setAddressErrors((current) => ({ ...current, postalCode: error.message }));
      setPinLookup('error');
    }
  }

  return (
    <div className="surface">
      <div className="section-title">
        <div>
          <h2>Delivery addresses</h2>
          <p className="muted">Choose where your orders should arrive.</p>
        </div>
        <button
          className="outline-button"
          onClick={() => {
            setEditingAddress(null);
            setAddressErrors({});
            setShowAddress(!showAddress);
          }}
        >
          {showAddress ? 'Cancel' : '+ Add address'}
        </button>
      </div>
      {showAddress && (
        <form className="address-form" onSubmit={saveAddress} noValidate>
          {[
            'label',
            'recipient',
            'phone',
            'line1',
            'line2',
            'city',
            'state',
            'postalCode',
            'country',
          ].map((key) => (
            <label className={`field ${['line1', 'line2'].includes(key) ? 'wide' : ''}`} key={key}>
              <span>
                {{
                  label: 'First Name',
                  recipient: 'Second Name',
                  line1: 'Address line 1',
                  line2: 'Address line 2',
                  postalCode: 'Postal code',
                  city: 'City / District',
                }[key] || key[0].toUpperCase() + key.slice(1)}
              </span>
              <input
                name={key}
                type={key === 'phone' ? 'tel' : 'text'}
                defaultValue={editingAddress?.[key] || ''}
                required={key !== 'line2'}
                maxLength={
                  key === 'line1' || key === 'line2'
                    ? 120
                    : key === 'phone'
                      ? 20
                      : key === 'postalCode'
                        ? 12
                        : key === 'label'
                          ? 40
                          : 80
                }
                aria-invalid={Boolean(addressErrors[key])}
                onChange={(event) => {
                  if (key === 'postalCode') setPinLookup('');
                  if (!addressErrors[key]) return;
                  const result = addressFieldSchemas[key].safeParse(event.target.value);
                  setAddressErrors((errors) => ({
                    ...errors,
                    [key]: result.success ? '' : result.error.issues[0].message,
                  }));
                }}
                onBlur={(event) => {
                  const result = addressFieldSchemas[key].safeParse(event.target.value);
                  setAddressErrors((errors) => ({
                    ...errors,
                    [key]: result.success ? '' : result.error.issues[0].message,
                  }));
                  if (key === 'postalCode') lookupPin(event);
                }}
              />
              {key === 'postalCode' && pinLookup === 'loading' && <small className="muted">Looking up PIN code…</small>}
              {key === 'postalCode' && pinLookup === 'success' && <small className="postal-lookup-success">City/district, state, and country filled from the PIN code.</small>}
              {addressErrors[key] && (
                <small className="field-error" role="alert">
                  {addressErrors[key]}
                </small>
              )}
            </label>
          ))}
          <label className="check-row wide">
            <input
              name="isDefault"
              type="checkbox"
              defaultChecked={editingAddress?.isDefault || false}
              disabled={editingAddress?.isDefault || false}
            />{' '}
            {editingAddress?.isDefault
              ? 'This is your default address'
              : 'Make this my default address'}
          </label>
          <button className="black-button wide">
            {editingAddress ? 'Update address' : 'Save address'}
          </button>
        </form>
      )}
      {addresses.length ? (
        addresses.map((address) => (
          <article className="address-card" key={address._id}>
            <div className="section-title">
              <b>
                {address.label} {address.isDefault && <span className="badge">DEFAULT</span>}
              </b>
              <div>
                {!address.isDefault && (
                  <button className="text-link" onClick={() => setDefault(address._id)}>
                    Make default
                  </button>
                )}
                <button
                  className="text-link"
                  onClick={() => {
                    setEditingAddress(address);
                    setAddressErrors({});
                    setShowAddress(true);
                  }}
                >
                  Edit
                </button>
                <button className="text-link delete" onClick={() => deleteAddress(address._id)}>
                  Delete
                </button>
              </div>
            </div>
            <p>
              {address.recipient} · {address.phone}
              <br />
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ''}
              <br />
              {address.city}, {address.state} {address.postalCode}, {address.country}
            </p>
          </article>
        ))
      ) : (
        <p className="muted">No addresses saved yet.</p>
      )}
    </div>
  );
}
