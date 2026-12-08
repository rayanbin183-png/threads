import { useEffect, useState } from 'react';
import { money } from './catalogUtils.js';
import { OrderDetails, OrderItemImage } from './OrderDetails.jsx';

const statusLabel = (status) => ({ payment_pending: 'Pending', processing: 'Confirmed', shipped: 'Shipped', out_for_delivery: 'Out for Delivery', delivered: 'Delivered', cancelled: 'Cancelled' }[status] || status);

export function OrdersPage({ api, go, notify }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [invoiceBusyId, setInvoiceBusyId] = useState('');
  useEffect(() => {
    api('/customer/orders').then(({ orders: saved }) => setOrders(saved || []))
      .catch((error) => notify(error.message)).finally(() => setLoading(false));
  }, [refresh]);
  const filteredOrders = orders.filter((order) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [order.orderNumber, order._id, order.status, statusLabel(order.status), new Date(order.createdAt).toLocaleDateString(), ...order.items.map((item) => item.name)]
      .some((value) => String(value || '').toLowerCase().includes(query));
  });

  async function downloadInvoice(order) {
    setInvoiceBusyId(order._id);
    try {
      const blob = await api(`/customer/orders/${order._id}/invoice`, { responseType: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${order.orderNumber}.pdf`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { notify(error.message); }
    finally { setInvoiceBusyId(''); }
  }

  return <main className="catalog-page commerce-page">
    <div className="catalog-page-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>Your orders</h1></div></div>
    {!loading && orders.length > 0 && <label className="field customer-order-search"><span>Search your orders</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Order ID, item, status, or date" /></label>}
    {loading ? <p className="muted">Loading your orders…</p> : filteredOrders.length ? <div className="customer-orders-list">
      {filteredOrders.map((order) => <article className="customer-order-card surface" key={order._id}>
        <header><div><button type="button" className="text-link" aria-expanded={expandedId === order._id} onClick={() => setExpandedId(expandedId === order._id ? '' : order._id)}>Order {order.orderNumber}</button><small>Order date · {new Date(order.createdAt).toLocaleDateString()}</small></div><span className={`order-status status-${order.status}`}>{statusLabel(order.status)}</span></header>
        <div className="customer-order-items">{order.items.map((item, index) => <div className="customer-order-item" key={`${order._id}-${index}`}><OrderItemImage image={item.image} name={item.name} className="order-item-image" /><span className="customer-order-item-name">{item.name}{item.size ? ` · ${item.size}` : ''} × {item.quantity}</span><b>{money(item.total)}</b></div>)}</div>
        <footer><span>Delivering to {order.shippingAddress?.recipient}, {order.shippingAddress?.city}</span><b>Total {money(order.total)}</b></footer>
        <button className="outline-button customer-invoice-button" type="button" disabled={invoiceBusyId === order._id} onClick={() => downloadInvoice(order)}>{invoiceBusyId === order._id ? 'Preparing invoice…' : 'Download invoice (PDF)'}</button>
        {(order.status === 'payment_pending' || order.status === 'processing') && <CancelOrderAction order={order} api={api} notify={notify} onSubmitted={() => setRefresh((value) => value + 1)} />}
        {expandedId === order._id && <><OrderDetails order={order} />{order.cancellationReason && <p className="customer-return-history"><b>Cancellation reason:</b> {order.cancellationReason}</p>}{order.returnRequests?.length > 0 && <div className="customer-return-history"><b>Return requests</b>{order.returnRequests.map((request) => <p key={request._id}>{request.productName} × {request.quantity} · <span className={`order-status status-${request.status}`}>{request.status}</span>{request.refundStatus && request.refundStatus !== 'not_required' && <small> · refund {request.refundStatus.replace('_', ' ')}</small>}{request.adminNote && <small> — {request.adminNote}</small>}</p>)}</div>}{order.status === 'delivered' && <OrderReturnForm order={order} api={api} notify={notify} onSubmitted={() => setRefresh((value) => value + 1)} />}</>}
      </article>)}
    </div> : orders.length ? <div className="catalog-empty"><h2>No matching orders</h2><p>Try a different order ID, item name, status, or date.</p></div> : <div className="catalog-empty"><h2>No orders yet</h2><p>When you place an order, you can follow its progress here.</p><button className="black-button" onClick={() => go('shop')}>Shop now</button></div>}
  </main>;
}

function CancelOrderAction({ order, api, notify, onSubmitted }) {
  const [expanded, setExpanded] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const result = await api(`/customer/orders/${order._id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      notify(result.message);
      onSubmitted();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  return <div className="customer-cancel-order">
    {!expanded ? <button type="button" className="text-link" onClick={() => setExpanded(true)}>Cancel order</button> : <form onSubmit={submit}>
      <label className="field"><span>Cancellation reason (optional)</span><textarea maxLength="500" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add a reason if you’d like" /></label>
      <div className="customer-cancel-actions"><button className="outline-button" type="button" disabled={busy} onClick={() => setExpanded(false)}>Keep order</button><button className="black-button" disabled={busy}>{busy ? 'Cancelling…' : 'Confirm cancellation'}</button></div>
    </form>}
  </div>;
}

function OrderReturnForm({ order, api, notify, onSubmitted }) {
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const returnableItems = order.items.map((item) => {
    const alreadyRequested = (order.returnRequests || [])
      .filter((request) => String(request.item) === String(item._id) && ['pending', 'accepted'].includes(request.status))
      .reduce((sum, request) => sum + request.quantity, 0);
    return { ...item.toObject?.() || item, remaining: item.quantity - alreadyRequested };
  }).filter((item) => item.remaining > 0);
  const selectedItem = returnableItems.find((item) => item._id === itemId) || returnableItems[0];

  async function submit(event) {
    event.preventDefault();
    if (!selectedItem) return;
    setBusy(true);
    try {
      const result = await api(`/customer/orders/${order._id}/returns`, { method: 'POST', body: JSON.stringify({ itemId: selectedItem._id, quantity: Number(quantity), reason }) });
      notify(result.message);
      setReason('');
      onSubmitted();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  if (!returnableItems.length) return null;
  return <form className="customer-return-form" onSubmit={submit}>
    <h3>Request a return</h3>
    <div className="customer-return-fields">
      <label className="field"><span>Item</span><select value={selectedItem._id} onChange={(event) => { setItemId(event.target.value); setQuantity('1'); }}>{returnableItems.map((item) => <option key={item._id} value={item._id}>{item.name}{item.size ? ` · ${item.size}` : ''} ({item.remaining} returnable)</option>)}</select></label>
      <label className="field"><span>Quantity</span><input type="number" min="1" max={selectedItem.remaining} step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
      <label className="field wide"><span>Reason</span><textarea minLength="5" maxLength="500" value={reason} onChange={(event) => setReason(event.target.value)} required placeholder="Tell us why you’re returning this item" /></label>
    </div>
    <button className="outline-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit return request'}</button>
  </form>;
}
