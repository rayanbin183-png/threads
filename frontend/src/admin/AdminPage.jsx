import { AdminSidebar } from './AdminSidebar.jsx';
import CategoryManagement from './CategoryManagement.jsx';
import { CustomerDirectory } from './CustomerDirectory.jsx';
import { ProductManagement } from './ProductManagement.jsx';
import { OrderManagement } from './OrderManagement.jsx';
import { InventoryManagement } from './InventoryManagement.jsx';
import { ReturnManagement } from './ReturnManagement.jsx';
import { CouponManagement } from './CouponManagement.jsx';

export function AdminPage({ state, actions }) {
  const { user, admin, adminSection, showCustomerForm, adminError } = state;
  const { go, setAdminSection, signOut, api, notify, ...customerActions } = actions;

  if (!user || user.role !== 'admin') {
    return (
      <section className="account-page">
        <h1>Administrator sign in required</h1>
        <button className="black-button" onClick={() => go('login')}>
          Sign in
        </button>
      </section>
    );
  }

  return (
    <div className="admin-workspace">
      <AdminSidebar
        adminSection={adminSection}
        setAdminSection={setAdminSection}
        go={go}
        signOut={signOut}
      />
      <main className="admin-main">
        {adminSection === 'dashboard' && (
          <section className="admin-dashboard">
            <div className="admin-breadcrumb">ADMIN&nbsp; / &nbsp;<b>OVERVIEW</b></div>
            <div className="admin-welcome">
              <div>
                <span className="admin-welcome-kicker">THREADS · ADMIN CONSOLE</span>
                <h1>Good to see you, {user.name?.split(' ')[0] || 'Admin'}.</h1>
                <p>Your store at a glance. Choose a workspace to keep things moving.</p>
              </div>
              <div className="admin-welcome-orbit" aria-hidden="true"><span>t</span></div>
            </div>
            <div className="admin-dashboard-stats">
              <article><span>REGISTERED CUSTOMERS</span><b>{admin.total.toLocaleString()}</b><small>Customer accounts</small></article>
              <article><span>PRODUCT CATALOG</span><b>Manage</b><small>Review products and listings</small><button onClick={() => setAdminSection('products')}>Open products ↗</button></article>
              <article><span>SHOP CATEGORIES</span><b>Organize</b><small>Keep your collections current</small><button onClick={() => setAdminSection('categories')}>Open categories ↗</button></article>
            </div>
            <section className="admin-quick-actions">
              <div><span className="eyebrow">YOUR WORKSPACE</span><h2>What would you like to manage?</h2></div>
              <div className="admin-action-grid">
                <button onClick={() => setAdminSection('products')}><span className="admin-action-icon">✳</span><b>Products</b><small>Edit listings, pricing, and product details</small><i>↗</i></button>
                <button onClick={() => setAdminSection('categories')}><span className="admin-action-icon">▦</span><b>Categories</b><small>Shape the way shoppers browse your store</small><i>↗</i></button>
                <button onClick={() => setAdminSection('customers')}><span className="admin-action-icon">♧</span><b>Customers</b><small>View accounts and manage access</small><i>↗</i></button>
              </div>
            </section>
          </section>
        )}
        {adminSection === 'customers' && (
          <CustomerDirectory
            state={{ admin, showCustomerForm, adminError }}
            actions={customerActions}
          />
        )}
        {adminSection === 'categories' && <CategoryManagement api={api} notify={notify} />}
        {adminSection === 'products' && (
          <ProductManagement
            api={api}
            notify={notify}
            initialSection="products"
            showCategoryTab={false}
          />
        )}
        {adminSection === 'orders' && <OrderManagement api={api} notify={notify} />}
        {adminSection === 'inventory' && <InventoryManagement api={api} notify={notify} />}
        {adminSection === 'returns' && <ReturnManagement api={api} notify={notify} />}
        {adminSection === 'coupons' && <CouponManagement api={api} notify={notify} />}
      </main>
    </div>
  );
}
