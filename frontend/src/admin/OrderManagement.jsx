import { Fragment, useEffect, useState } from 'react';
import { money } from '../storefront/catalogUtils.js';
import { OrderDetails } from '../storefront/OrderDetails.jsx';

const statuses = ['payment_pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];
const statusLabels = { payment_pending: 'Pending', processing: 'Confirmed', out_for_delivery: 'Out for Delivery' };
const labelForStatus = (status) => statusLabels[status] || status[0].toUpperCase() + status.slice(1).replaceAll('_', ' ');

export function OrderManagement({ api, notify }) {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [busyId, setBusyId] = useState('');
  const [expandedId, setExpandedId] = useState('');
  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20', sort: sortBy });
    if (statusFilter) params.set('status', statusFilter);
    if (search) params.set('search', search);
    api(`/admin/orders?${params}`).then((data) => {
      setOrders(data.orders || []);
      setPages(Math.max(1, data.pages || 1));
      setTotal(data.total || 0);
      if (page > Math.max(1, data.pages || 1)) setPage(Math.max(1, data.pages || 1));
    })
      .catch((error) => notify(error.message));
  }, [statusFilter, search, sortBy, page, refresh]);

  function applySearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchText.trim());
  }

  async function changeStatus(order, status) {
    if ((order.status === 'cancelled' && !order.stockRestorationPending && order.paymentStatus !== 'refund_pending') || (status === order.status && !(status === 'cancelled' && (order.stockRestorationPending || order.paymentStatus === 'refund_pending')))) return;
    if (status === 'cancelled' && order.status !== 'cancelled' && !window.confirm(`Cancel order ${order.orderNumber}? Its stock will be returned.`)) return;
    setBusyId(order._id);
    try {
      const { message } = await api(`/admin/orders/${order._id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setRefresh((value) => value + 1);
      notify(message);
    } catch (error) { notify(error.message); }
    finally { setBusyId(''); }
  }

  return <section className="admin-orders">
    <div className="admin-breadcrumb">ADMIN&nbsp; / &nbsp;<b>ORDERS</b></div>
    <div className="admin-section-heading"><div><h1>Order management</h1><p>Review customer orders and update fulfillment status.</p></div></div>
    <form className="admin-order-controls" onSubmit={applySearch}>
      <label className="field admin-order-search"><span>Search orders</span><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Order ID, customer, email, phone, or item" /></label>
      <button className="black-button" type="submit">Search</button>
      <label className="field"><span>Filter status</span><select value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }}><option value="">All orders</option>{statuses.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1).replace('_', ' ')}</option>)}</select></label>
      <label className="field"><span>Sort by</span><select value={sortBy} onChange={(event) => { setPage(1); setSortBy(event.target.value); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="total-high">Total: high to low</option><option value="total-low">Total: low to high</option></select></label>
    </form>
    {orders.length ? <div className="admin-catalog-table-wrap"><table className="admin-catalog-table"><thead><tr><th>ORDER ID</th><th>CUSTOMER DETAILS</th><th>ITEMS</th><th>TOTAL AMOUNT</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>
      {orders.map((order) => <Fragment key={order._id}><tr><td><button type="button" className="text-link" aria-expanded={expandedId === order._id} onClick={() => setExpandedId(expandedId === order._id ? '' : order._id)}>{order.orderNumber}</button></td><td>{order.customer?.name || 'Customer'}<small>{order.customer?.email || ''}</small></td><td>{order.items.reduce((sum, item) => sum + item.quantity, 0)} items<small>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</small></td><td>{money(order.total)}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td><td><select aria-label={`Status for ${order.orderNumber}`} value={order.status} disabled={busyId === order._id || order.status === 'cancelled' || order.status === 'delivered'} onChange={(event) => changeStatus(order, event.target.value)}>{statuses.filter((status) => status === order.status || (order.status === 'payment_pending' && status === 'cancelled') || (order.status === 'processing' && ['shipped', 'cancelled'].includes(status)) || (order.status === 'shipped' && status === 'out_for_delivery') || (order.status === 'out_for_delivery' && status === 'delivered')).map((status) => <option key={status} value={status}>{labelForStatus(status)}</option>)}</select>{order.status === 'cancelled' && order.stockRestorationPending && <button className="text-link" type="button" disabled={busyId === order._id} onClick={() => changeStatus(order, 'cancelled')}>Retry stock restore</button>}{order.status === 'cancelled' && order.paymentStatus === 'refund_pending' && <button className="text-link" type="button" disabled={busyId === order._id} onClick={() => changeStatus(order, 'cancelled')}>Retry refund</button>}</td></tr>{expandedId === order._id && <tr className="order-detail-row"><td colSpan="6"><OrderDetails order={order} showCustomer /></td></tr>}</Fragment>)}
    </tbody></table></div> : <div className="catalog-empty"><h2>No orders found</h2><p>Try another search or filter.</p></div>}
    <div className="admin-orders-pagination"><small>Showing {total ? (page - 1) * 20 + 1 : 0}–{Math.min(page * 20, total)} of {total} orders</small><div><button className="outline-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><span>Page {page} of {pages}</span><button className="outline-button" type="button" disabled={page >= pages} onClick={() => setPage((current) => Math.min(pages, current + 1))}>Next</button></div></div>
  </section>;
}
