import { useEffect, useRef, useState } from 'react';
import { load, loadUser, getInitialPage } from './utils/session.js';
import { uploadImageToCloudinary } from './utils/cloudinaryUpload.js';
import { AuthPages } from './auth/AuthPages.jsx';
import { ProfilePage } from './profile/ProfilePage.jsx';
import { useProfileImageCrop } from './profile/useProfileImageCrop.js';
import { AdminPage } from './admin/AdminPage.jsx';
import { StoreCatalog } from './storefront/StoreCatalog.jsx';
import { Home } from './storefront/Home.jsx';
import { PaymentResultPage } from './storefront/PaymentResultPage.jsx';
import { SiteHeader, SiteFooter } from './components/SiteChrome.jsx';
import { AppDialogs } from './components/AppDialogs.jsx';
import {
  validateFullName,
  validateEmail,
  validateRegistrationPassword,
  validatePasswordConfirmation,
  addressSchema,
  addressFieldSchemas,
  signupSchema,
} from './validation/authSchemas.js';

export default function App({ googleEnabled }) {
  const [page, setPage] = useState(getInitialPage);
  const [tab, setTab] = useState('profile');
  const [user, setUser] = useState(loadUser);
  const [token, setToken] = useState(() => load('token'));
  const [authChecking, setAuthChecking] = useState(() => Boolean(load('token')));
  const lastAuthRefreshRef = useRef({ token: '', at: 0 });
  const [blockedNotice, setBlockedNotice] = useState(false);
  const [showSignOutConfirmation, setShowSignOutConfirmation] = useState(false);
  const [toast, setToast] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginPassword, setLoginPassword] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [confirmRegisterPassword, setConfirmRegisterPassword] = useState('');
  const [registerNameError, setRegisterNameError] = useState('');
  const [registerEmailError, setRegisterEmailError] = useState('');
  const [registerPasswordError, setRegisterPasswordError] = useState('');
  const [confirmRegisterPasswordError, setConfirmRegisterPasswordError] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmRegisterPassword, setShowConfirmRegisterPassword] = useState(false);
  const [resetPassword, setResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showConfirmResetPassword, setShowConfirmResetPassword] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');
  const [otpPurpose, setOtpPurpose] = useState('register');
  const [otpResendSeconds, setOtpResendSeconds] = useState(0);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [securityValidationError, setSecurityValidationError] = useState('');
  const [currentPasswordValue, setCurrentPasswordValue] = useState('');
  const [newPasswordValue, setNewPasswordValue] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [showAddress, setShowAddress] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [addressErrors, setAddressErrors] = useState({});
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [adminSection, setAdminSection] = useState('dashboard');
  const [pendingBlock, setPendingBlock] = useState(null);
  const [blockBusy, setBlockBusy] = useState(false);
  const [admin, setAdmin] = useState({ users: [], page: 1, pages: 1, total: 0, search: '' });
  const [adminError, setAdminError] = useState('');

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  };
  const profileImageCrop = useProfileImageCrop(notify);
  const {
    selectedProfileImage,
    setSelectedProfileImage,
    cropSource,
    setCropSource,
    cropZoom,
    setCropZoom,
    cropOffset,
    setCropOffset,
    cropStageRef,
    cropImageRef,
    applyProfileCrop,
    startCropDrag,
    moveCropDrag,
    endCropDrag,
  } = profileImageCrop;
  const go = (target) => {
    history.pushState({}, '', target === 'home' ? '/' : `/#${target}`);
    setPage(target);
    window.scrollTo(0, 0);
  };
  const goReplace = (target) => {
    history.replaceState({}, '', target === 'home' ? '/' : `/#${target}`);
    setPage(target);
    window.scrollTo(0, 0);
  };
  const api = async (path, options = {}) => {
    let response;
    const { responseType, ...fetchOptions } = options;
    try {
      response = await fetch(`/api${path}`, {
        ...fetchOptions,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {}),
        },
      });
    } catch {
      throw new Error(
        'Cannot reach the API server. Make sure the backend is running on port 5000.'
      );
    }
    const data = responseType === 'blob' && response.ok
      ? await response.blob()
      : await response.json().catch(() => ({}));
    if (!response.ok) {
      if (data.code === 'ACCOUNT_BLOCKED') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        setToken('');
        setUser(null);
        setBlockedNotice(true);
        go('login');
      } else if (
        response.status === 401 &&
        token &&
        !['/auth/login', '/auth/google'].includes(path)
      )
        signOut(false);
      const statusMessage =
        response.status === 404
          ? 'The API route was not found. Restart the backend and frontend.'
          : response.status === 429
            ? 'Too many attempts. Please wait and try again.'
            : `The server could not complete the request (HTTP ${response.status}). Check the backend terminal for details.`;
      throw new Error(data.message || statusMessage);
    }
    return data;
  };
  const saveSession = (data, remember = true) => {
    setUser(data.user);
    setToken(data.token);
    const keep = remember ? localStorage : sessionStorage,
      other = remember ? sessionStorage : localStorage;
    keep.setItem('token', data.token);
    keep.setItem('user', JSON.stringify(data.user));
    other.removeItem('token');
    other.removeItem('user');
  };
  const signOut = (show = true) => {
    if (show) {
      setShowSignOutConfirmation(true);
      return;
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    setUser(null);
    setToken('');
    go('login');
  };
  const confirmSignOut = () => {
    setShowSignOutConfirmation(false);
    signOut(false);
    notify('You are signed out.');
  };

  useEffect(() => {
    const onPop = () => setPage(getInitialPage());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    if (otpResendSeconds <= 0) return undefined;
    const timer = window.setTimeout(
      () => setOtpResendSeconds((seconds) => Math.max(0, seconds - 1)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [otpResendSeconds]);
  useEffect(() => {
    if (!token) {
      setAuthChecking(false);
      return;
    }
    let active = true;
    let requestPending = false;
    const refreshAccount = async () => {
      const now = Date.now();
      if (requestPending) return;
      if (lastAuthRefreshRef.current.token === token && now - lastAuthRefreshRef.current.at < 60000)
        return;
      requestPending = true;
      lastAuthRefreshRef.current = { token, at: now };
      try {
        const { user: fresh } = await api('/auth/me');
        if (!active) return;
        setUser(fresh);
        localStorage.setItem('user', JSON.stringify(fresh));
        sessionStorage.setItem('user', JSON.stringify(fresh));
        setAddresses(fresh.addresses || []);
      } catch {
        /* Blocked and expired sessions are handled by api(). */
      } finally {
        requestPending = false;
        if (active) setAuthChecking(false);
      }
    };
    const refreshWhenActive = () => {
      if (document.visibilityState === 'visible') refreshAccount();
    };
    refreshAccount();
    const timer = window.setInterval(refreshAccount, 60000);
    window.addEventListener('focus', refreshWhenActive);
    document.addEventListener('visibilitychange', refreshWhenActive);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshWhenActive);
      document.removeEventListener('visibilitychange', refreshWhenActive);
    };
    // Refresh account status while signed in so a block is surfaced promptly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  useEffect(() => {
    if (authChecking) return;

    if (page === 'profile' && (!token || !user)) {
      goReplace('login');
      return;
    }

    if (page === 'admin') {
      if (!token || !user) goReplace('login');
      else if (user.role !== 'admin') goReplace('home');
    }
  }, [page, token, user, authChecking]);
  useEffect(() => {
    if (user) setAddresses(user.addresses || []);
  }, [user]);
  useEffect(() => {
    if (page === 'admin' && !authChecking && token && user?.role === 'admin') fetchUsers();
  }, [page, authChecking, token, user?.role, admin.page, admin.search]);

  async function fetchUsers(page = admin.page, search = admin.search) {
    setAdminError('');
    try {
      const q = new URLSearchParams({ page: String(page), limit: '10', search });
      const data = await api(`/admin/users?${q}`);
      setAdmin((v) => ({ ...v, ...data }));
    } catch (error) {
      setAdminError(error.message);
      notify(error.message);
    }
  }
  async function submitLogin(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '')
      .trim()
      .toLowerCase();
    const password = String(form.get('password') || '');
    if (password.length < 8) return notify('Password must be at least 8 characters.');
    if (password !== password.trim())
      return notify('Remove spaces from the beginning or end of your password.');
    try {
      const data = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveSession(data, form.get('remember') === 'on');
      notify('Welcome back.');
      goReplace(data.user.role === 'admin' ? 'admin' : 'home');
    } catch (error) {
      notify(error.message);
    }
  }
  async function submitGoogleLogin(googleResponse) {
    try {
      if (!googleResponse?.credential)
        throw new Error('Google did not return a sign-in credential. Please try again.');
      const result = await api('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential: googleResponse.credential }),
      });
      saveSession(result);
      notify('Signed in with Google.');
      goReplace(result.user.role === 'admin' ? 'admin' : 'home');
    } catch (error) {
      notify(error.message);
    }
  }
  async function submitRegister(event) {
    event.preventDefault();
    const formData = Object.fromEntries(new FormData(event.currentTarget));
    const validation = signupSchema.safeParse(formData);
    const errors = {};
    for (const issue of validation.error?.issues || []) {
      const field = issue.path[0];
      if (field && !errors[field]) errors[field] = issue.message;
    }
    setRegisterNameError(errors.name || '');
    setRegisterEmailError(errors.email || '');
    setRegisterPasswordError(errors.password || '');
    setConfirmRegisterPasswordError(errors.confirmPassword || '');
    if (!validation.success) return;

    const data = validation.data;
    data.email = data.email.toLowerCase();
    delete data.confirmPassword;
    try {
      await api('/auth/register', { method: 'POST', body: JSON.stringify(data) });
      setOtpEmail(data.email);
      setOtpPurpose('register');
      setOtpResendSeconds(30);
      go('verify');
      notify('Verification email sent.');
    } catch (error) {
      if (error.message.toLowerCase().includes('already exists')) {
        setRegisterEmailError(error.message);
      } else {
        notify(error.message);
      }
    }
  }
  async function verifyCode(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = form.getAll('code').join('');
    if (page === 'reset' && form.get('password') !== form.get('confirmPassword'))
      return notify('Passwords do not match. Please enter the same password in both fields.');
    if (page === 'reset' && resetPassword !== confirmResetPassword)
      return notify('Passwords do not match. Please enter the same password in both fields.');
    try {
      if (page === 'verify') {
        await api('/auth/verify-registration', {
          method: 'POST',
          body: JSON.stringify({ email: otpEmail, code }),
        });
        go('login');
        notify('Your account is ready. Please sign in.');
      } else {
        await api('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: otpEmail, code, password: form.get('password') }),
        });
        go('login');
        notify('Password updated. Sign in to continue.');
      }
    } catch (error) {
      notify(error.message);
    }
  }
  async function sendReset(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      setOtpEmail(email);
      setOtpPurpose('reset');
      setOtpResendSeconds(30);
      go('reset');
      notify('If the account exists, a reset code has been sent.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function resendCode() {
    if (otpResendSeconds > 0 || resendingOtp) return;
    setResendingOtp(true);
    try {
      const data = await api('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: otpEmail, purpose: otpPurpose }),
      });
      setOtpResendSeconds(30);
      notify(data.message);
    } catch (error) {
      notify(error.message);
    } finally {
      setResendingOtp(false);
    }
  }
  async function saveProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    delete data.profileImage;
    try {
      if (selectedProfileImage)
        data.image = await uploadImageToCloudinary(
          selectedProfileImage,
          'profile',
          api,
          'profile-photo.jpg'
        );
      const result = await api('/profile', { method: 'PATCH', body: JSON.stringify(data) });
      updateUser(result.user);
      setSelectedProfileImage('');
      notify('Profile saved.');
    } catch (error) {
      notify(error.message);
    }
  }
  function updateUser(next) {
    setUser(next);
    localStorage.setItem('user', JSON.stringify(next));
    sessionStorage.setItem('user', JSON.stringify(next));
    setAddresses(next.addresses || addresses);
  }
  async function changePassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!data.currentPassword || !data.newPassword) {
      setSecurityValidationError('Enter your current password and a new password.');
      return;
    }
    if (data.newPassword.length < 8 || !/\d/.test(data.newPassword)) {
      setSecurityValidationError(
        'Your new password must be at least 8 characters and include a number.'
      );
      return;
    }
    if (data.newPassword !== data.newPassword.trim()) {
      setSecurityValidationError('Remove spaces from the beginning or end of your new password.');
      return;
    }
    setSecurityValidationError('');
    try {
      const result = await api('/profile/change-password', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      form.reset();
      setCurrentPasswordValue('');
      setNewPasswordValue('');
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      notify(result.message);
    } catch (error) {
      notify(error.message);
    }
  }
  async function deleteAccount() {
    const confirmed = window.confirm(
      'Delete your THREADS account permanently? This cannot be undone.'
    );
    if (!confirmed) return;
    try {
      const result = await api('/profile', { method: 'DELETE' });
      signOut(false);
      notify(result.message || 'Your account has been deleted.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function beginEmailChange(event) {
    event.preventDefault();
    const { email } = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api('/profile/change-email', { method: 'POST', body: JSON.stringify({ email }) });
      setPendingEmail(email);
      setTab('email');
      notify('Verification code sent.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function verifyEmail(event) {
    event.preventDefault();
    const { code } = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api('/profile/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email: pendingEmail, code }),
      });
      updateUser(result.user);
      setPendingEmail('');
      setTab('profile');
      notify(result.message);
    } catch (error) {
      notify(error.message);
    }
  }
  async function saveAddress(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const pinCode = String(form.elements.postalCode.value || '').trim();
    const country = String(form.elements.country.value || '').trim();
    if (/^\d{6}$/.test(pinCode) && (!country || /^(india|in)$/i.test(country))) {
      try {
        const { locations } = await lookupPostalCode(pinCode);
        const location = locations?.[0];
        if (!location) throw new Error('We could not find this Indian PIN code.');
        form.elements.city.value = location.city;
        form.elements.state.value = location.state;
        form.elements.country.value = location.country;
      } catch (error) {
        setAddressErrors({ postalCode: error.message });
        return;
      }
    }
    const values = Object.fromEntries(new FormData(form));
    values.isDefault = form.elements.isDefault.checked;
    const validation = addressSchema.safeParse(values);
    if (!validation.success) {
      const nextErrors = {};
      validation.error.issues.forEach((issue) => {
        const key = issue.path[0];
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      });
      setAddressErrors(nextErrors);
      form.querySelector(`[name="${Object.keys(nextErrors)[0]}"]`)?.focus();
      return;
    }
    setAddressErrors({});
    Object.assign(values, validation.data);
    try {
      const result = await api(
        editingAddress ? `/profile/addresses/${editingAddress._id}` : '/profile/addresses',
        { method: editingAddress ? 'PATCH' : 'POST', body: JSON.stringify(values) }
      );
      setAddresses(result.addresses);
      setShowAddress(false);
      setEditingAddress(null);
      setAddressErrors({});
      notify(editingAddress ? 'Address updated.' : 'Address saved.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function lookupPostalCode(pinCode) {
    return api(`/profile/pincode/${encodeURIComponent(pinCode)}`);
  }
  async function setDefault(id) {
    try {
      const result = await api(`/profile/addresses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isDefault: true }),
      });
      setAddresses(result.addresses);
    } catch (error) {
      notify(error.message);
    }
  }
  async function deleteAddress(id) {
    if (!window.confirm('Delete this address?')) return;
    try {
      const result = await api(`/profile/addresses/${id}`, { method: 'DELETE' });
      setAddresses(result.addresses);
    } catch (error) {
      notify(error.message);
    }
  }
  async function blockUser(id, blocked, name) {
    setPendingBlock({ id, blocked, name });
  }
  async function confirmBlockChange() {
    if (!pendingBlock || blockBusy) return;
    const { id, blocked } = pendingBlock;
    setBlockBusy(true);
    try {
      await api(`/admin/users/${id}/block`, { method: 'PATCH', body: JSON.stringify({ blocked }) });
      setPendingBlock(null);
      fetchUsers();
      notify(blocked ? 'Customer blocked.' : 'Customer unblocked.');
    } catch (error) {
      notify(error.message);
    } finally {
      setBlockBusy(false);
    }
  }
  async function createCustomer(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    try {
      const result = await api('/admin/users', { method: 'POST', body: JSON.stringify(values) });
      setShowCustomerForm(false);
      setAdmin((current) => ({ ...current, page: 1 }));
      await fetchUsers(1, admin.search);
      notify(result.message);
    } catch (error) {
      notify(error.message);
    }
  }

  const showAdminLayout =
    page === 'admin' && !authChecking && Boolean(token) && user?.role === 'admin';
  function exportCustomers() {
    const columns = ['Name', 'Email', 'Registered', 'Status'];
    const rows = admin.users.map((customer) => [
      customer.name,
      customer.email,
      new Date(customer.createdAt).toISOString(),
      customer.isBlocked ? 'Blocked' : 'Active',
    ]);
    const csv = [columns, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `threads-customers-page-${admin.page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  const authPageProps = {
    googleEnabled,
    submitGoogleLogin,
    notify,
    submitLogin,
    showLoginPassword,
    setShowLoginPassword,
    loginPassword,
    setLoginPassword,
    go,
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
    submitRegister,
    sendReset,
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
  };
  const profileState = {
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
  };
  const profileActions = {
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
  };
  const adminPageState = {
    user,
    admin,
    adminSection,
    showCustomerForm,
    adminError,
    pendingBlock,
    blockBusy,
  };
  const adminPageActions = {
    go,
    setAdminSection,
    signOut,
    exportCustomers,
    setShowCustomerForm,
    createCustomer,
    setAdmin,
    fetchUsers,
    blockUser,
    setPendingBlock,
    confirmBlockChange,
    api,
    notify,
  };

  let content;
  if (['login', 'register', 'forgot', 'verify', 'reset'].includes(page)) {
    content = <AuthPages page={page} {...authPageProps} />;
  } else if (page === 'profile') {
    content = authChecking ? (
      <section className="route-checking" role="status">
        Checking your account…
      </section>
    ) : token && user ? (
      <ProfilePage state={profileState} actions={profileActions} />
    ) : (
      <AuthPages page="login" {...authPageProps} />
    );
  } else if (page === 'payment-success' || page === 'payment-failure') {
    content = <PaymentResultPage successful={page === 'payment-success'} go={go} />;
  } else if (
    page === 'shop' ||
    page === 'cart' ||
    page === 'checkout' ||
    page === 'orders' ||
    page === 'wallet' ||
    page === 'wishlist' ||
    page.startsWith('product-')
  ) {
    content = <StoreCatalog api={api} page={page} user={user} go={go} notify={notify} onAddressesChange={setAddresses} />;
  } else if (page === 'admin') {
    content = authChecking ? (
      <section className="route-checking" role="status">
        Checking administrator access…
      </section>
    ) : !token || !user ? (
      <AuthPages page="login" {...authPageProps} />
    ) : user.role === 'admin' ? (
      <AdminPage state={adminPageState} actions={adminPageActions} />
    ) : (
      <Home api={api} user={user} go={go} notify={notify} />
    );
  } else {
    content = <Home api={api} user={user} go={go} notify={notify} />;
  }
  return (
    <>
      <SiteHeader
        adminMode={showAdminLayout}
        user={user}
        admin={admin}
        setAdmin={setAdmin}
        go={go}
        signOut={signOut}
      />
      {content}
      {!showAdminLayout && <SiteFooter />}
      <AppDialogs
        cropSource={cropSource}
        setCropSource={setCropSource}
        cropStageRef={cropStageRef}
        cropImageRef={cropImageRef}
        cropOffset={cropOffset}
        cropZoom={cropZoom}
        setCropZoom={setCropZoom}
        setCropOffset={setCropOffset}
        startCropDrag={startCropDrag}
        moveCropDrag={moveCropDrag}
        endCropDrag={endCropDrag}
        applyProfileCrop={applyProfileCrop}
        blockedNotice={blockedNotice}
        setBlockedNotice={setBlockedNotice}
        go={go}
        pendingBlock={pendingBlock}
        blockBusy={blockBusy}
        setPendingBlock={setPendingBlock}
        confirmBlockChange={confirmBlockChange}
        showSignOutConfirmation={showSignOutConfirmation}
        setShowSignOutConfirmation={setShowSignOutConfirmation}
        confirmSignOut={confirmSignOut}
      />
      `r`n{' '}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
