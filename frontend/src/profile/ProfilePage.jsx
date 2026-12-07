import { ProfileDetailsTab } from './ProfileDetailsTab.jsx';
import { AddressManagementTab } from './AddressManagementTab.jsx';
import { AccountSecurityTab } from './AccountSecurityTab.jsx';
import { EmailVerificationTab } from './EmailVerificationTab.jsx';

export function ProfilePage({ state, actions }) {
  const {
    user,
    tab,
    selectedProfileImage,
    showAddress,
    editingAddress,
    addressErrors,
    addresses,
    pendingEmail,
    securityValidationError,
    currentPasswordValue,
    newPasswordValue,
    showCurrentPassword,
    showNewPassword,
  } = state;
  const {
    go,
    setTab,
    saveProfile,
    setCropSource,
    setCropZoom,
    setCropOffset,
    notify,
    setEditingAddress,
    setAddressErrors,
    setShowAddress,
    saveAddress,
    lookupPostalCode,
    setDefault,
    deleteAddress,
    changePassword,
    setCurrentPasswordValue,
    setNewPasswordValue,
    setShowCurrentPassword,
    setShowNewPassword,
    beginEmailChange,
    deleteAccount,
    verifyEmail,
  } = actions;
  if (!user)
    return (
      <section className="narrow-page">
        <h1>Please sign in</h1>
        <button className="black-button" onClick={() => go('login')}>
          Go to login
        </button>
      </section>
    );
  return (
    <section className="account-page">
      <span className="eyebrow">YOUR ACCOUNT</span>
      <h1>Hello, {user.name.split(' ')[0]}</h1>
      <p className="muted">Manage your details, security, and delivery addresses.</p>
      <div className="tabs">
        <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>
          Profile
        </button>
        <button className={tab === 'addresses' ? 'active' : ''} onClick={() => setTab('addresses')}>
          Addresses
        </button>
        <button
          className={tab === 'security' || tab === 'email' ? 'active' : ''}
          onClick={() => setTab('security')}
        >
          Security
        </button>
      </div>
      {tab === 'profile' && (
        <ProfileDetailsTab
          user={user}
          selectedProfileImage={selectedProfileImage}
          saveProfile={saveProfile}
          setCropSource={setCropSource}
          setCropZoom={setCropZoom}
          setCropOffset={setCropOffset}
          notify={notify}
        />
      )}
      {tab === 'addresses' && (
        <AddressManagementTab
          showAddress={showAddress}
          setShowAddress={setShowAddress}
          setEditingAddress={setEditingAddress}
          setAddressErrors={setAddressErrors}
          editingAddress={editingAddress}
          addressErrors={addressErrors}
          saveAddress={saveAddress}
          lookupPostalCode={lookupPostalCode}
          addresses={addresses}
          setDefault={setDefault}
          deleteAddress={deleteAddress}
        />
      )}
      {tab === 'security' && (
        <AccountSecurityTab
          securityValidationError={securityValidationError}
          changePassword={changePassword}
          currentPasswordValue={currentPasswordValue}
          setCurrentPasswordValue={setCurrentPasswordValue}
          showCurrentPassword={showCurrentPassword}
          setShowCurrentPassword={setShowCurrentPassword}
          newPasswordValue={newPasswordValue}
          setNewPasswordValue={setNewPasswordValue}
          showNewPassword={showNewPassword}
          setShowNewPassword={setShowNewPassword}
          beginEmailChange={beginEmailChange}
          deleteAccount={deleteAccount}
        />
      )}
      {tab === 'email' && (
        <EmailVerificationTab
          pendingEmail={pendingEmail}
          verifyEmail={verifyEmail}
          setTab={setTab}
        />
      )}
    </section>
  );
}
