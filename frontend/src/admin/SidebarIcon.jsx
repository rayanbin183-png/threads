export function SidebarIcon({ type }) {
  const icons = {
    dashboard: (
      <>
        <rect x="3" y="3" width="6" height="6" />
        <rect x="15" y="3" width="6" height="6" />
        <rect x="3" y="15" width="6" height="6" />
        <rect x="15" y="15" width="6" height="6" />
      </>
    ),
    products: (
      <>
        <path d="M3 18h18" />
        <path d="M5 18l4-6h6l4 6" />
        <path d="M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
      </>
    ),
    inventory: (
      <>
        <path d="M4 7h16v14H4z" />
        <path d="M4 7l2-4h12l2 4" />
        <path d="M9 12h6" />
      </>
    ),
    orders: (
      <>
        <path d="M2 7h13v11H2z" />
        <path d="M15 11h4l3 3v4h-7z" />
        <circle cx="6" cy="19" r="2" />
        <circle cx="18" cy="19" r="2" />
      </>
    ),
    coupons: (
      <>
        <path d="M20 13 13 20 3 10V4h6l11 9Z" />
        <circle cx="7.5" cy="7.5" r="1" />
      </>
    ),
    returns: (
      <>
        <path d="M4 7h16l-4-4" />
        <path d="m20 7-4 4" />
        <path d="M20 17H4l4-4" />
        <path d="m4 17 4 4" />
      </>
    ),
    customers: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a6 6 0 0 1 12 0v1z" />
        <path d="M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1h-3" />
      </>
    ),
  };
  return (
    <svg
      className="side-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[type]}
    </svg>
  );
}
