import { useEffect, useState } from 'react';
import { addressFieldSchemas, addressSchema } from '../validation/authSchemas.js';
import { money, placeholder } from './catalogUtils.js';

const fields = ['label', 'recipient', 'phone', 'line1', 'line2', 'city', 'state', 'postalCode', 'country'];
const orderKeyStorage = (method, couponCode = '') => `threads-pending-order-key-${method}${couponCode ? `-${couponCode}` : ''}`;
let razorpayScriptPromise;

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayScriptPromise) razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { razorpayScriptPromise = null; reject(new Error('Razorpay Checkout could not be loaded. Check your connection and try again.')); };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}
const labels = {
  label: 'First name', recipient: 'Last name', phone: 'Phone number', line1: 'Address line 1',
  line2: 'Address line 2 (optional)', city: 'City / District', state: 'State', postalCode: 'PIN code', country: 'Country',
};

export function CheckoutPage({ api, user, go, notify, onAddressesChange, onOrderPlaced, items = [], quote, coupons = [] }) {
  const [addresses, setAddresses] = useState(user?.addresses || []);
  const [selected, setSelected] = useState(() => user?.addresses?.find((item) => item.isDefault)?._id || user?.addresses?.[0]?._id || '');
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [walletBalance, setWalletBalance] = useState(0);
  const [pinLookup, setPinLookup] = useState('');
  const [showCoupons, setShowCoupons] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponTotals, setCouponTotals] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      go('login');
      return;
    }
    api('/auth/me').then(({ user: fresh }) => {
      const saved = fresh?.addresses || [];
      setAddresses(saved);
      setSelected((current) => saved.some((item) => item._id === current)
        ? current : saved.find((item) => item.isDefault)?._id || saved[0]?._id || '');
    }).catch((error) => notify(error.message));
    api('/customer/wallet').then(({ balance }) => setWalletBalance(Number(balance || 0))).catch((error) => notify(error.message));
  }, []);

  if (!user) return <main className="catalog-page commerce-page"><p>Sign in to continue checkout.</p></main>;
  const subtotal = Number(quote?.subtotal ?? items.reduce((sum, item) => sum + Number(item.total || 0), 0));
  const delivery = Number(quote?.delivery || 0);
  const tax = Number(quote?.tax || 0);
  const payable = Number(couponTotals?.total ?? quote?.total ?? subtotal + delivery + tax);
  const couponDiscount = Number(couponTotals?.discount || 0);

  async function lookupPin(event) {
    const input = event.currentTarget;
    const code = input.value.trim();
    const country = String(input.form.elements.country?.value || '').trim();
    if (!/^\d{6}$/.test(code) || (country && !/^(india|in)$/i.test(country))) return;
    setPinLookup('loading');
    setErrors((current) => ({ ...current, postalCode: '' }));
    try {
      const { locations } = await api(`/profile/pincode/${encodeURIComponent(code)}`);
      const location = locations?.[0];
      if (!location) throw new Error('We could not find this Indian PIN code.');
      input.form.elements.city.value = location.city;
      input.form.elements.state.value = location.state;
      input.form.elements.country.value = location.country;
      setErrors((current) => ({ ...current, city: '', state: '', country: '', postalCode: '' }));
      setPinLookup('success');
    } catch (error) {
      setErrors((current) => ({ ...current, postalCode: error.message }));
      setPinLookup('error');
    }
  }

  async function saveAddress(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setLoading(true);
    const pinCode = String(form.elements.postalCode.value || '').trim();
    const country = String(form.elements.country.value || '').trim();
    if (/^\d{6}$/.test(pinCode) && (!country || /^(india|in)$/i.test(country))) {
      try {
        const { locations } = await api(`/profile/pincode/${encodeURIComponent(pinCode)}`);
        const location = locations?.[0];
        if (!location) throw new Error('We could not find this Indian PIN code.');
        form.elements.city.value = location.city;
        form.elements.state.value = location.state;
        form.elements.country.value = location.country;
      } catch (error) {
        setErrors({ postalCode: error.message });
        setLoading(false);
        return;
      }
    }
    const values = Object.fromEntries(new FormData(form));
    const result = addressSchema.safeParse(values);
    if (!result.success) {
      const next = {};
      result.error.issues.forEach(({ path, message }) => { if (!next[path[0]]) next[path[0]] = message; });
      setErrors(next);
      form.querySelector(`[name="${Object.keys(next)[0]}"]`)?.focus();
      setLoading(false);
      return;
    }
    try {
      const previousIds = new Set(addresses.map((address) => address._id));
      const response = await api(editing ? `/profile/addresses/${editing._id}` : '/profile/addresses', {
        method: editing ? 'PATCH' : 'POST', body: JSON.stringify(result.data),
      });
      setAddresses(response.addresses || []);
      onAddressesChange?.(response.addresses || []);
      const saved = editing ? response.addresses?.find((item) => item._id === editing._id) : response.addresses?.find((item) => !previousIds.has(item._id));
      setSelected(saved?._id || response.addresses?.[0]?._id || '');
      setEditing(null);
      setShowForm(false);
      setErrors({});
      notify(editing ? 'Address updated.' : 'Address saved.');
    } catch (error) { notify(error.message); }
    finally { setLoading(false); }
  }

  async function placeOrder() {
    if (!selected || placingOrder) return;
    setPlacingOrder(true);
    let awaitingPayment = false;
    const storageKey = orderKeyStorage(paymentMethod, appliedCoupon?.code || '');
    let operationKey = '';
    try {
      try {
        operationKey = localStorage.getItem(storageKey) || globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(storageKey, operationKey);
      } catch { operationKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
      if (paymentMethod === 'cod' || paymentMethod === 'wallet') {
        const result = await api('/customer/orders', { method: 'POST', headers: { 'Idempotency-Key': operationKey }, body: JSON.stringify({ addressId: selected, paymentMethod, couponCode: appliedCoupon?.code || '' }) });
        try { localStorage.removeItem(storageKey); } catch { /* storage can be unavailable */ }
        onOrderPlaced?.();
        notify(result.message || (paymentMethod === 'wallet' ? 'Order paid with your wallet.' : 'Order placed successfully.'));
        go('orders');
        return;
      }

      const checkout = await api('/customer/orders/razorpay', {
        method: 'POST',
        headers: { 'Idempotency-Key': operationKey },
        body: JSON.stringify({ addressId: selected, couponCode: appliedCoupon?.code || '' }),
      });
      if (checkout.alreadyPaid) {
        try { localStorage.removeItem(storageKey); } catch { /* storage can be unavailable */ }
        onOrderPlaced?.();
        go('payment-success');
        return;
      }
      await loadRazorpayCheckout();
      awaitingPayment = true;
      const checkoutModal = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: 'THREADS',
        description: `Order ${checkout.order.orderNumber}`,
        order_id: checkout.razorpayOrderId,
        prefill: { name: user.name || '', email: user.email || '', contact: addresses.find((address) => address._id === selected)?.phone || '' },
        theme: { color: '#0f3d3a' },
        handler: async (paymentResult) => {
          try {
            const result = await api(`/customer/orders/${checkout.internalOrderId}/razorpay/verify`, { method: 'POST', body: JSON.stringify(paymentResult) });
            try { localStorage.removeItem(storageKey); } catch { /* storage can be unavailable */ }
            onOrderPlaced?.();
            go('payment-success');
          } catch (error) {
            notify(error.message);
            go('payment-failure');
          }
          finally { setPlacingOrder(false); }
        },
        modal: { ondismiss: () => { setPlacingOrder(false); notify('Payment was not completed. You can retry checkout.'); go('payment-failure'); } },
      });
      checkoutModal.on('payment.failed', (failure) => {
        notify(failure.error?.description || 'Payment failed. You can retry checkout.');
        setPlacingOrder(false);
        go('payment-failure');
      });
      checkoutModal.open();
    } catch (error) {
      if (paymentMethod === 'razorpay' && operationKey) go('payment-failure');
      if (paymentMethod === 'razorpay' && /stock changed|payment window expired|payment attempt has ended/i.test(error.message)) {
        try { localStorage.removeItem(storageKey); } catch { /* storage can be unavailable */ }
      }
      notify(error.message);
    } finally { if (!awaitingPayment) setPlacingOrder(false); }
  }

  async function applyCoupon(event) {
    event.preventDefault();
    if (couponBusy) return;
    setCouponBusy(true);
    try {
      const result = await api('/customer/checkout/coupon', { method: 'POST', body: JSON.stringify({ code: couponInput }) });
      setAppliedCoupon(result.coupon);
      setCouponTotals(result);
      setCouponInput(result.couponCode);
      notify(`Coupon ${result.couponCode} applied. You save ${money(result.discount)}.`);
    } catch (error) { notify(error.message); }
    finally { setCouponBusy(false); }
  }

  function removeCoupon() {
    setAppliedCoupon(null);
    setCouponTotals(null);
    setCouponInput('');
    notify('Coupon removed.');
  }

  function useCouponCode(code) {
    setCouponInput(code);
    setAppliedCoupon(null);
    setCouponTotals(null);
    setShowCoupons(false);
  }

  return (
    <main className="catalog-page commerce-page checkout-page">
      <div className="catalog-page-heading"><div><span className="eyebrow">CHECKOUT · STEP 1</span><h1>Delivery address</h1><p className="muted">Enter an Indian PIN code to fill and verify the city/district, state, and country.</p></div></div>
      <div className="checkout-address-layout">
        <section className="checkout-addresses surface" aria-labelledby="saved-address-heading">
          <div className="section-title"><div><h2 id="saved-address-heading">Choose an address</h2><p className="muted">Select where you’d like your order delivered.</p></div>
            <button className="outline-button" type="button" onClick={() => { setEditing(null); setErrors({}); setShowForm((show) => !show); }}>{showForm ? 'Cancel' : '+ Add address'}</button>
          </div>
          {addresses.length ? <div className="checkout-address-list">{addresses.map((address) => (
            <article className={`checkout-address-card ${selected === address._id ? 'selected' : ''}`} key={address._id}>
              <label className="checkout-address-choice"><input type="radio" name="deliveryAddress" value={address._id} checked={selected === address._id} onChange={() => setSelected(address._id)} />
                <span><b>{address.label} {address.isDefault && <span className="badge">DEFAULT</span>}</b><small>{address.recipient} · {address.phone}</small><small>{address.line1}{address.line2 ? `, ${address.line2}` : ''}</small><small>{address.city}, {address.state} {address.postalCode}, {address.country}</small></span>
              </label>
              <button className="text-link" type="button" onClick={() => { setEditing(address); setShowForm(true); setErrors({}); }}>Edit</button>
            </article>
          ))}</div> : <p className="muted">No saved addresses yet. Add one to continue.</p>}
          {(showForm || !addresses.length) && <form key={editing?._id || 'new'} className="address-form checkout-address-form" onSubmit={saveAddress} noValidate>
            <h3>{editing ? 'Edit address' : 'Add a delivery address'}</h3>
            {fields.map((key) => <label className={`field ${['line1', 'line2'].includes(key) ? 'wide' : ''}`} key={key}><span>{labels[key]}</span>
              <input name={key} type={key === 'phone' ? 'tel' : 'text'} defaultValue={editing?.[key] || ''} placeholder={key === 'postalCode' ? '6-digit PIN code for India' : key === 'phone' ? '10-digit mobile number for India' : undefined} required={key !== 'line2'} maxLength={key === 'line1' || key === 'line2' ? 120 : key === 'phone' ? 20 : key === 'postalCode' ? 12 : key === 'label' ? 40 : 80}
                aria-invalid={Boolean(errors[key])} onChange={() => { if (key === 'postalCode') setPinLookup(''); }} onBlur={(event) => { const parsed = addressFieldSchemas[key].safeParse(event.target.value); setErrors((old) => ({ ...old, [key]: parsed.success ? '' : parsed.error.issues[0].message })); if (key === 'postalCode') lookupPin(event); }} />
              {key === 'postalCode' && pinLookup === 'loading' && <small className="muted">Looking up PIN code…</small>}
              {key === 'postalCode' && pinLookup === 'success' && <small className="postal-lookup-success">City/district, state, and country filled from the PIN code.</small>}
              {errors[key] && <small className="field-error" role="alert">{errors[key]}</small>}</label>)}
            <button className="black-button wide" disabled={loading}>{loading ? 'Saving…' : editing ? 'Save changes' : 'Save address'}</button>
          </form>}
          <section className="checkout-payment-method" aria-labelledby="payment-method-heading">
            <h2 id="payment-method-heading">Payment method</h2>
            <label><input type="radio" name="paymentMethod" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} /><span><b>Cash on Delivery</b><small>Pay when your order arrives.</small></span></label>
            <label><input type="radio" name="paymentMethod" value="razorpay" checked={paymentMethod === 'razorpay'} onChange={() => setPaymentMethod('razorpay')} /><span><b>Pay online with Razorpay</b><small>Cards, UPI, netbanking, and supported wallets.</small></span></label>
            <label><input type="radio" name="paymentMethod" value="wallet" checked={paymentMethod === 'wallet'} onChange={() => setPaymentMethod('wallet')} /><span><b>THREADS wallet · {money(walletBalance)}</b><small>{walletBalance >= payable ? 'Pay this order from your wallet balance.' : `You need ${money(Math.max(0, payable - walletBalance))} more to pay this full order with your wallet.`}</small></span></label>
          </section>
          <div className="checkout-address-actions"><button className="outline-button" type="button" onClick={() => go('cart')}>Back to bag</button><button className="black-button" type="button" disabled={!selected || !items.length || placingOrder || (paymentMethod === 'wallet' && walletBalance < payable)} onClick={placeOrder}>{placingOrder ? paymentMethod === 'razorpay' ? 'Opening secure checkout…' : 'Placing order…' : paymentMethod === 'razorpay' ? 'Pay securely' : paymentMethod === 'wallet' ? 'Pay with wallet' : 'Place COD order'}</button></div>
        </section>
        <aside className="checkout-order-summary surface" aria-labelledby="checkout-order-heading">
          <h2 id="checkout-order-heading">Your order</h2>
          <section className="checkout-coupons" aria-label="Available coupons">
            <button className="checkout-coupons-toggle" type="button" aria-expanded={showCoupons} onClick={() => setShowCoupons((visible) => !visible)}>
              <span>{showCoupons ? 'Hide available coupons' : 'View available coupons'}</span><span aria-hidden="true">{showCoupons ? '−' : '+'}</span>
            </button>
            {showCoupons && (coupons.length ? <div className="checkout-coupon-list">{coupons.map((coupon) => (
              <article className="checkout-coupon" key={coupon._id}>
                <div><b>{coupon.discountPercent}% OFF</b><p>{coupon.description || 'Save on your THREADS order.'}</p><small>{Number(coupon.minOrderAmount) ? `On orders above ${money(coupon.minOrderAmount)}` : 'No minimum order'} · Expires {new Date(coupon.expiresAt).toLocaleDateString()}</small></div>
                <button className="checkout-coupon-code" type="button" onClick={() => useCouponCode(coupon.code)} aria-label={`Use coupon code ${coupon.code}`}>Use {coupon.code}</button>
              </article>
            ))}</div> : <p className="muted checkout-coupons-empty">There are no active coupons right now.</p>)}
            <form className="checkout-coupon-entry" onSubmit={applyCoupon}>
              <label htmlFor="checkout-coupon-code">Coupon code</label>
              <div><input id="checkout-coupon-code" type="text" autoComplete="off" maxLength={30} value={couponInput} onChange={(event) => { const value = event.target.value; setCouponInput(value); if (appliedCoupon && value.trim().toUpperCase() !== appliedCoupon.code) { setAppliedCoupon(null); setCouponTotals(null); } }} placeholder="Enter coupon code" />
                <button className="black-button" type="submit" disabled={couponBusy || !couponInput.trim()}>{couponBusy ? 'Checking…' : 'Apply'}</button></div>
              {appliedCoupon && <p className="checkout-coupon-applied" role="status">{appliedCoupon.code} applied · You save {money(couponDiscount)} <button className="text-link" type="button" onClick={removeCoupon}>Remove</button></p>}
            </form>
          </section>
          {items.length ? <div className="checkout-order-items">{items.map((item) => (
            <article className="checkout-order-item" key={item.id}>
              <img src={item.product?.images?.[0] || placeholder} alt={item.product?.name || 'Unavailable product'} />
              <div><b>{item.product?.name || 'Product unavailable'}</b>{item.size && <small>Size: {item.size}</small>}<small>Quantity: {item.quantity}</small></div>
              <strong>{money(item.total)}</strong>
            </article>
          ))}</div> : <p className="muted">Your bag is empty.</p>}
          <div className="checkout-order-totals"><p><span>Items subtotal</span><b>{money(subtotal)}</b></p>{couponDiscount > 0 && <p className="checkout-discount-line"><span>Coupon discount{appliedCoupon ? ` (${appliedCoupon.code})` : ''}</span><b>−{money(couponDiscount)}</b></p>}<p><span>Shipping</span><span>{delivery === 0 ? 'Free' : money(delivery)}</span></p><p><span>Additional taxes</span><span>{tax === 0 ? 'None' : money(tax)}</span></p><p className="checkout-payable"><b>Final payable amount</b><b>{money(payable)}</b></p></div>
          {quote && <small className="checkout-verified">Prices and stock verified for this order.</small>}
        </aside>
      </div>
    </main>
  );
}
