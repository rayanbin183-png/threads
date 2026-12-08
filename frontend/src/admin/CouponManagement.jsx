import { useEffect, useState } from 'react';
import { money } from '../storefront/catalogUtils.js';

const initialExpiry = () => {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return date.toISOString().slice(0, 10);
};

const couponState = (coupon) => {
  const now = Date.now();
  if (!coupon.isActive) return 'Inactive';
  if (new Date(coupon.startsAt).getTime() > now) return 'Scheduled';
  if (new Date(coupon.expiresAt).getTime() <= now) return 'Expired';
  return 'Active';
};

export function CouponManagement({ api, notify }) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountPercent, setDiscountPercent] = useState('10');
  const [minOrderAmount, setMinOrderAmount] = useState('0');
  const [expiresAt, setExpiresAt] = useState(initialExpiry);

  async function loadCoupons() {
    setLoading(true);
    try {
      const result = await api('/admin/coupons');
      setCoupons(result.coupons || []);
    } catch (error) { notify(error.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadCoupons(); }, []);

  async function createCoupon(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await api('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ code, description, discountPercent: Number(discountPercent), minOrderAmount: Number(minOrderAmount), expiresAt }),
      });
      setCoupons((items) => [result.coupon, ...items]);
      setCode('');
      setDescription('');
      setDiscountPercent('10');
      setMinOrderAmount('0');
      setExpiresAt(initialExpiry());
      notify(result.message);
    } catch (error) { notify(error.message); }
    finally { setSaving(false); }
  }

  async function toggleCoupon(coupon) {
    setBusyId(coupon._id);
    try {
      const result = await api(`/admin/coupons/${coupon._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      setCoupons((items) => items.map((item) => item._id === coupon._id ? result.coupon : item));
      notify(result.message);
    } catch (error) { notify(error.message); }
    finally { setBusyId(''); }
  }

  return <section className="admin-catalog-module coupon-admin-module">
    <div className="admin-catalog-heading">
      <div><span className="eyebrow">PROMOTIONS</span><h1>Coupons</h1><p>Create discount codes for customers to see in the shop.</p></div>
    </div>
    <form className="catalog-admin-form coupon-admin-form" onSubmit={createCoupon}>
      <h2>Add a coupon</h2>
      <div className="catalog-admin-fields">
        <label className="field"><span>Coupon code</span><input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} minLength="3" maxLength="30" pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,29}" placeholder="WELCOME10" required /></label>
        <label className="field"><span>Discount percent</span><input type="number" min="1" max="95" step="1" value={discountPercent} onChange={(event) => setDiscountPercent(event.target.value)} required /></label>
        <label className="field"><span>Minimum order amount</span><input type="number" min="0" max="10000000" step="0.01" value={minOrderAmount} onChange={(event) => setMinOrderAmount(event.target.value)} required /></label>
        <label className="field"><span>Expiry date</span><input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} required /></label>
        <label className="field coupon-description-field"><span>Customer message (optional)</span><input value={description} onChange={(event) => setDescription(event.target.value)} maxLength="180" placeholder="A little something for your next order" /></label>
      </div>
      <button className="black-button" type="submit" disabled={saving}>{saving ? 'Adding coupon…' : 'Add coupon'}</button>
    </form>
    <div className="coupon-admin-list">
      <div className="admin-catalog-heading"><div><h2>All coupons</h2><p>{coupons.length} coupon{coupons.length === 1 ? '' : 's'}</p></div></div>
      {loading ? <p className="catalog-status">Loading coupons…</p> : coupons.length ? <div className="admin-catalog-table-wrap"><table className="admin-catalog-table"><thead><tr><th>Code</th><th>Discount</th><th>Minimum order</th><th>Expires</th><th>Status</th><th>Store visibility</th></tr></thead><tbody>
        {coupons.map((coupon) => <tr key={coupon._id}>
          <td><b className="coupon-code">{coupon.code}</b>{coupon.description && <small>{coupon.description}</small>}</td>
          <td>{coupon.discountPercent}% off</td>
          <td>{Number(coupon.minOrderAmount) ? money(coupon.minOrderAmount) : 'No minimum'}</td>
          <td>{new Date(coupon.expiresAt).toLocaleDateString()}</td>
          <td><span className={`badge ${couponState(coupon) === 'Active' ? '' : 'blocked'}`}>{couponState(coupon)}</span></td>
          <td><button className="text-link" type="button" disabled={busyId === coupon._id || couponState(coupon) === 'Expired'} onClick={() => toggleCoupon(coupon)}>{busyId === coupon._id ? 'Saving…' : coupon.isActive ? 'Deactivate' : 'Activate'}</button></td>
        </tr>)}
      </tbody></table></div> : <div className="catalog-empty"><h2>No coupons yet</h2><p>Add a coupon to make it visible in the shop.</p></div>}
    </div>
  </section>;
}
