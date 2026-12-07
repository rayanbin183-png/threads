import { SidebarIcon } from './SidebarIcon.jsx';

export function AdminSidebar({ adminSection, setAdminSection, go, signOut }) {
  const menu = [
    ['dashboard', 'Dashboard Overview'],
    ['products', 'Products'],
    ['inventory', 'Inventory'],
    ['orders', 'Orders'],
    ['coupons', 'Coupons', true],
    ['returns', 'Returns & Exchanges'],
    ['customers', 'Customers'],
    ['categories', 'Categories'],
  ];
  return (
    <aside className="admin-sidebar">
      <a
        className="sidebar-brand"
        href="/"
        onClick={(event) => {
          event.preventDefault();
          go('home');
        }}
      >
        THREADS <small>ADMIN</small>
      </a>
      <nav className="sidebar-menu" aria-label="Admin menu">
        {menu.map(([key, label, disabled]) => (
          <button
            key={key}
            disabled={disabled}
            onClick={() => setAdminSection(key)}
            aria-current={adminSection === key ? 'page' : undefined}
            className={`sidebar-item ${adminSection === key ? 'selected' : ''}`}
          >
            <SidebarIcon type={key === 'categories' ? 'coupons' : key} />
            {label}
          </button>
        ))}
      </nav>
      <button className="sidebar-logout" onClick={() => signOut()}>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10 17l5-5-5-5" />
          <path d="M15 12H3" />
          <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
        </svg>
        <span>Log out</span>
      </button>
    </aside>
  );
}
