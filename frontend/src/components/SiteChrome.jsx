export function SiteHeader({ adminMode, user, admin, setAdmin, go, signOut }) {
  if (adminMode) {
    return (
      <header className="admin-topbar">
        <a
          className="admin-wordmark"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            go('home');
          }}
        >
          THREADS <small>ADMIN</small>
        </a>
        <div className="portal-label">
          THREADS ADMIN PORTAL <span>/ V2.4</span>
        </div>
        <form
          className="portal-search"
          onSubmit={(event) => {
            event.preventDefault();
            const search = event.currentTarget.elements.q.value;
            setAdmin((current) => ({ ...current, search, page: 1 }));
          }}
        >
          <span>⌕</span>
          <input
            name="q"
            placeholder="Search orders, SKUs, customers…"
            defaultValue={admin.search}
          />
          <kbd>⌘K</kbd>
        </form>
        <div className="portal-actions">
          <button
            type="button"
            className="live-store"
            onClick={() => window.open('/', '_blank', 'noopener,noreferrer')}
          >
            View Live Store ↗
          </button>
          <button className="notification-button" aria-label="Notifications">
            ♧
          </button>
          <div className="portal-profile">
            <span className="profile-monogram">RM</span>
            <span>
              <b>Rayan Mehta</b>
              <small>Store Owner</small>
            </span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
    <div className="announcement-bar">
      <span>FREE DELIVERY ACROSS INDIA</span>
      <span>MADE FOR EVERY DAY&nbsp;&nbsp; | &nbsp;&nbsp;THREADS</span>
    </div>
    <header className="header">
      <a
        className="logo"
        href="/"
        onClick={(event) => {
          event.preventDefault();
          go('home');
        }}
      >
        THREADS
      </a>
      <nav>
        <button onClick={() => go('home')}>HOME</button>
        <button onClick={() => go('shop')}>SHOP</button>
        <button onClick={() => go('about')}>ABOUT</button>
        <button onClick={() => go('wishlist')}>WISHLIST</button>
        <button onClick={() => go('cart')}>CART</button>
        {user ? (
          <>
            {user.role !== 'admin' && <button onClick={() => go('orders')}>ORDERS</button>}
            {user.role !== 'admin' && <button onClick={() => go('wallet')}>WALLET</button>}
            <button onClick={() => go(user.role === 'admin' ? 'admin' : 'profile')}>
              {user.role === 'admin' ? 'ADMIN' : 'ACCOUNT'}
            </button>
            <button onClick={() => signOut()}>SIGN OUT</button>
          </>
        ) : (
          <button className="nav-login" onClick={() => go('login')}>
            LOGIN
          </button>
        )}
        <button
          className="bag profile-logo"
          aria-label={user ? 'Open profile' : 'Sign in'}
          title={user ? 'Profile' : 'Sign in'}
          onClick={() => go(user ? (user.role === 'admin' ? 'admin' : 'profile') : 'login')}
        >
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="14" r="6" />
            <path d="M9 32v-2.2c0-5.1 4.9-8.8 11-8.8s11 3.7 11 8.8V32H9Z" />
          </svg>
        </button>
      </nav>
    </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="footer">
      © 2026 THREADS{' '}
      <span>PRIVACY&nbsp;&nbsp;&nbsp; TERMS OF SERVICE&nbsp;&nbsp;&nbsp; ACCESSIBILITY</span>
    </footer>
  );
}
