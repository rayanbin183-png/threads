import { useState } from 'react';
import { money } from './catalogUtils.js';

const statusLabel = (status) => ({ payment_pending: 'Pending', processing: 'Confirmed', out_for_delivery: 'Out for Delivery' }[status] || status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()));
const progressSteps = [
  ['payment_pending', 'Pending'], ['processing', 'Confirmed'], ['shipped', 'Shipped'],
  ['out_for_delivery', 'Out for Delivery'], ['delivered', 'Delivered'],
];
const historyLabel = (type) => ({
  order_created: 'Order created', payment_confirmed: 'Payment confirmed', payment_failed: 'Payment attempt failed',
  status_changed: 'Order status updated', order_cancelled: 'Order cancelled', refund_requested: 'Refund requested',
  refund_pending: 'Refund pending', refund_processed: 'Refund processed', return_requested: 'Return requested',
  return_reviewed: 'Return reviewed', stock_restored: 'Stock restored',
}[type] || type.replaceAll('_', ' '));

export function OrderDetails({ order, showCustomer = false }) {
  const address = order.shippingAddress || {};
  const currentStep = progressSteps.findIndex(([status]) => status === order.status);
  return <section className="order-detail-panel" aria-label={`Complete details for ${order.orderNumber}`}>
    <div className="order-detail-block order-tracking"><h3>Order tracking</h3>{order.status === 'cancelled' ? <p><span className="order-status status-cancelled">Cancelled</span>{order.cancellationReason && <small> {order.cancellationReason}</small>}</p> : <ol>{progressSteps.map(([status, label], index) => <li className={index <= currentStep ? 'is-complete' : ''} key={status}><span aria-hidden="true">{index < currentStep ? '✓' : index + 1}</span><small>{label}</small></li>)}</ol>}</div>
    {showCustomer && <div className="order-detail-block"><h3>Customer</h3><p><b>{order.customer?.name || 'Customer'}</b><br />{order.customer?.email || 'Email unavailable'}{order.customer?.phone ? <><br />{order.customer.phone}</> : null}</p></div>}
    <div className="order-detail-block"><h3>Delivery address</h3><p><b>{address.label || 'Delivery'}</b><br />{address.recipient}<br />{address.phone}<br />{address.line1}{address.line2 ? `, ${address.line2}` : ''}<br />{address.city}, {address.state} {address.postalCode}<br />{address.country}</p></div>
    <div className="order-detail-block order-detail-products"><h3>Items</h3>{order.items.map((item, index) => <article key={`${order._id}-${index}`}><OrderItemImage image={item.image} name={item.name} className="order-item-image" /><div><b>{item.name}</b><small>{item.size ? `Size ${item.size} · ` : ''}Qty ${item.quantity} · {money(item.unitPrice)} each</small></div><strong>{money(item.total)}</strong></article>)}</div>
    <div className="order-detail-block order-detail-amounts"><h3>Payment summary</h3><p><span>Subtotal</span><b>{money(order.subtotal)}</b></p>{order.discount > 0 && <p><span>Coupon discount{order.couponCode ? ` (${order.couponCode})` : ''}</span><b>−{money(order.discount)}</b></p>}<p><span>Shipping</span><b>{order.delivery ? money(order.delivery) : 'Free'}</b></p><p><span>Additional taxes</span><b>{order.tax ? money(order.tax) : 'None'}</b></p><p className="order-detail-grand-total"><span>Total amount</span><b>{money(order.total)}</b></p></div>
    {order.history?.length > 0 && <div className="order-detail-block order-history"><h3>Order and payment history</h3><ol>{[...order.history].reverse().map((event, index) => <li key={`${event.type}-${event.at}-${index}`}><b>{historyLabel(event.type)}</b><small>{event.message}</small><small>{new Date(event.at).toLocaleString()} · {event.actorRole || 'system'} · {event.status?.replaceAll('_', ' ') || ''}{event.paymentStatus ? ` / ${event.paymentStatus.replaceAll('_', ' ')}` : ''}</small></li>)}</ol></div>}
    <div className="order-detail-meta"><span>Order ID: {order.orderNumber}</span><span>Placed: {new Date(order.createdAt).toLocaleString()}</span><span>Status: {statusLabel(order.status)}</span><span>Payment: {order.paymentMethod === 'razorpay' ? 'Razorpay' : order.paymentMethod === 'wallet' ? 'THREADS wallet' : 'Cash on Delivery'} · {order.paymentStatus?.replaceAll('_', ' ') || 'not required'}</span></div>
  </section>;
}

export function OrderItemImage({ image, name, className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!image || failed) {
    return <span className={`${className} order-item-image-fallback`} role="img" aria-label={`${name} image unavailable`}>THREADS</span>;
  }
  return <img className={className} src={image} alt={name} loading="lazy" onError={() => setFailed(true)} />;
}
