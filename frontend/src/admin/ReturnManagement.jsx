import { useEffect, useState } from 'react';
import { money } from '../storefront/catalogUtils.js';

const states = ['pending', 'accepted', 'rejected'];

export function ReturnManagement({ api, notify }) {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    api(`/admin/returns?status=${filter}`).then(({ requests: rows }) => setRequests(rows || []))
      .catch((error) => notify(error.message));
  }, [filter, refresh]);

  async function review(request, order, status) {
    if (status === 'rejected' && !String(notes[request._id] || '').trim())
      return notify('Add a note explaining why the return request is rejected.');
    setBusyId(request._id);
    try {
      const result = await api(`/admin/returns/${request._id}`, { method: 'PATCH', body: JSON.stringify({ status, adminNote: notes[request._id] || '' }) });
      notify(result.message);
      setRefresh((value) => value + 1);
    } catch (error) { notify(error.message); }
    finally { setBusyId(''); }
  }

  return <section className="admin-orders admin-returns">
    <div className="admin-breadcrumb">ADMIN&nbsp; / &nbsp;<b>RETURNS &amp; EXCHANGES</b></div>
    <div className="admin-section-heading"><div><h1>Return requests</h1><p>Review requests and record a decision for each item.</p></div>
      <label className="field"><span>Request status</span><select value={filter} onChange={(event) => setFilter(event.target.value)}>{states.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select></label>
    </div>
    {requests.length ? <div className="return-request-list">{requests.map(({ request, order }) => <article className="return-request-card surface" key={request._id}>
      <header><div><b>{order.orderNumber}</b><small>{new Date(request.createdAt).toLocaleDateString()}</small></div><span className={`order-status status-${request.status}`}>{request.status}</span></header>
      <div className="return-request-summary"><b>{request.productName}{request.size ? ` · ${request.size}` : ''} × {request.quantity}</b><span>Order total: {money(order.total)}</span></div>
      {request.status === 'accepted' && request.refundStatus !== 'not_required' && <p className="return-admin-note"><b>{request.refundMethod === 'razorpay' ? 'Razorpay refund' : 'Wallet refund'}:</b> {money((order.items.find((item) => String(item._id) === String(request.item))?.unitPrice || 0) * request.quantity)} · <b>Status:</b> {request.refundStatus}</p>}
      <div className="return-customer-details"><b>{order.customer?.name || 'Customer'}</b><span>{order.customer?.email}</span><span>{order.customer?.phone}</span></div>
      <p className="return-reason"><b>Customer reason</b><br />{request.reason}</p>
      <div className="return-delivery-address"><b>Delivery address</b><br />{order.shippingAddress?.recipient}, {order.shippingAddress?.line1}, {order.shippingAddress?.city}, {order.shippingAddress?.state} {order.shippingAddress?.postalCode}</div>
      {request.status === 'pending' ? <div className="return-review-actions"><label className="field"><span>Review note</span><textarea maxLength="500" value={notes[request._id] || ''} onChange={(event) => setNotes((current) => ({ ...current, [request._id]: event.target.value }))} placeholder="Required when rejecting" /></label><div><button className="black-button" type="button" disabled={busyId === request._id} onClick={() => review(request, order, 'accepted')}>{busyId === request._id ? 'Saving…' : 'Accept return'}</button><button className="outline-button" type="button" disabled={busyId === request._id} onClick={() => review(request, order, 'rejected')}>Reject request</button></div></div> : <>{request.adminNote && <p className="return-admin-note"><b>Review note</b><br />{request.adminNote}</p>}{request.status === 'accepted' && (request.stockRestorationPending || (request.refundStatus === 'pending' && request.refundMethod !== 'razorpay')) && <button className="outline-button" type="button" disabled={busyId === request._id} onClick={() => review(request, order, 'accepted')}>{request.stockRestorationPending ? 'Retry stock restore' : 'Retry wallet refund'}</button>}</>}
    </article>)}</div> : <div className="catalog-empty"><h2>No {filter} return requests</h2><p>Customer return requests will appear here.</p></div>}
  </section>;
}
