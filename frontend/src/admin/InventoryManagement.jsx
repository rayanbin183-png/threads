import { useEffect, useState } from 'react';
import { money } from '../storefront/catalogUtils.js';

const placeholder = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=120&q=70';
const operationStorageKey = 'threads-pending-inventory-adjustments';
const newOperationKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function readPendingOperations() {
  try { return JSON.parse(localStorage.getItem(operationStorageKey) || '{}'); }
  catch { return {}; }
}

function savePendingOperations(operations) {
  try { localStorage.setItem(operationStorageKey, JSON.stringify(operations)); }
  catch { /* browser storage may be unavailable */ }
}

export function InventoryManagement({ api, notify }) {
  const [products, setProducts] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [adjustments, setAdjustments] = useState({});
  const [operationKeys, setOperationKeys] = useState(readPendingOperations);
  const [busyId, setBusyId] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (search) params.set('search', search);
    if (lowStock) params.set('lowStock', 'true');
    api(`/admin/inventory?${params}`).then((data) => {
      setProducts(data.products || []);
      setTotal(data.total || 0);
      setPages(Math.max(1, data.pages || 1));
      if (page > Math.max(1, data.pages || 1)) setPage(Math.max(1, data.pages || 1));
    }).catch((error) => notify(error.message));
  }, [search, lowStock, page, refresh]);

  function submitSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchText.trim());
  }

  async function adjust(product) {
    const adjustment = Number(adjustments[product._id]);
    if (!Number.isInteger(adjustment) || adjustment === 0) return notify('Enter a whole-number adjustment, such as 5 or -2.');
    const operation = operationKeys[product._id]?.adjustment === adjustment
      ? operationKeys[product._id]
      : { adjustment, key: newOperationKey() };
    if (operationKeys[product._id] !== operation) {
      const next = { ...operationKeys, [product._id]: operation };
      setOperationKeys(next);
      savePendingOperations(next);
    }
    setBusyId(product._id);
    try {
      const result = await api(`/admin/inventory/${product._id}`, { method: 'PATCH', headers: { 'Idempotency-Key': operation.key }, body: JSON.stringify({ adjustment }) });
      setProducts((current) => current.map((item) => item._id === product._id ? result.product : item));
      setAdjustments((current) => ({ ...current, [product._id]: '' }));
      setOperationKeys((current) => { const next = { ...current }; delete next[product._id]; savePendingOperations(next); return next; });
      setRefresh((value) => value + 1);
      notify(result.message);
    } catch (error) { notify(error.message); }
    finally { setBusyId(''); }
  }

  return <section className="admin-catalog-module admin-inventory-module">
    <div className="admin-catalog-heading"><div><span className="eyebrow">STOCK CONTROL</span><h1>Inventory management</h1><p>Review on-hand quantities and record stock adjustments.</p></div></div>
    <form className="catalog-admin-search" onSubmit={submitSearch}>
      <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search inventory by product…" />
      <button className="black-button" type="submit">Search</button>
      <button type="button" className="outline-button" onClick={() => { setSearchText(''); setSearch(''); setPage(1); }}>Clear</button>
      <label className="inventory-low-filter"><input type="checkbox" checked={lowStock} onChange={(event) => { setLowStock(event.target.checked); setPage(1); }} /> Low stock (5 or fewer)</label>
      <span>{total} products · lowest stock first</span>
    </form>
    <div className="admin-catalog-table-wrap"><table className="admin-catalog-table"><thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>PRICE</th><th>ON HAND</th><th>STOCK STATUS</th><th>ADJUST STOCK</th></tr></thead><tbody>
      {products.map((product) => <tr key={product._id}>
        <td><span className="admin-product-cell"><img src={product.images?.[0] || placeholder} alt="" /><b>{product.name}</b></span></td>
        <td>{product.category?.name || 'Uncategorized'}</td><td>{money(product.price)}</td>
        <td><b>{product.stock}</b> units</td>
        <td><span className={`badge ${product.stock <= 5 ? 'blocked' : ''}`}>{product.stock === 0 ? 'Out of stock' : product.stock <= 5 ? 'Low stock' : 'In stock'}</span></td>
        <td><div className="inventory-adjust-control"><input aria-label={`Stock adjustment for ${product.name}`} type="number" step="1" value={adjustments[product._id] ?? ''} onChange={(event) => setAdjustments((current) => ({ ...current, [product._id]: event.target.value }))} placeholder="+ / −" /><button className="outline-button" type="button" disabled={busyId === product._id} onClick={() => adjust(product)}>{busyId === product._id ? 'Saving…' : 'Apply'}</button></div></td>
      </tr>)}
    </tbody></table>{!products.length && <p className="catalog-status">No inventory items found.</p>}</div>
    <div className="admin-orders-pagination"><small>Showing {total ? (page - 1) * 20 + 1 : 0}–{Math.min(page * 20, total)} of {total} products</small><div><button className="outline-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><span>Page {page} of {pages}</span><button className="outline-button" type="button" disabled={page >= pages} onClick={() => setPage((current) => Math.min(pages, current + 1))}>Next</button></div></div>
  </section>;
}
