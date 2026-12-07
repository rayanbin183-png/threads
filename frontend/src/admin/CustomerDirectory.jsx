import { useRef } from 'react';
import { Field } from '../components/FormFields.jsx';

export function CustomerDirectory({ state, actions }) {
  const searchInputRef = useRef(null);
  const { admin, showCustomerForm, adminError } = state;
  const { exportCustomers, setShowCustomerForm, createCustomer, setAdmin, fetchUsers, blockUser } =
    actions;
  const activeCount = admin.users.filter((customer) => !customer.isBlocked).length;
  const blockedCount = admin.users.filter((customer) => customer.isBlocked).length;
  return (
    <>
      <div className="admin-breadcrumb">
        ADMIN&nbsp; / &nbsp;CUSTOMERS &amp; CRM&nbsp; / &nbsp;<b>CUSTOMER DIRECTORY</b>
      </div>
      <div className="admin-page-heading">
        <div>
          <h1>Customers</h1>
          <p>
            View customer profiles, order history, lifetime spend, and engagement across the store.
          </p>
        </div>
        <div className="admin-heading-actions">
          <button className="outline-button" onClick={exportCustomers}>
            ⇩ &nbsp;Export CSV
          </button>
          <button className="black-button" onClick={() => setShowCustomerForm(!showCustomerForm)}>
            {showCustomerForm ? 'Cancel' : '+ Add Customer'}
          </button>
        </div>
      </div>
      <div className="admin-metrics">
        <article>
          <span>TOTAL CUSTOMERS</span>
          <b>{admin.total.toLocaleString()}</b>
          <small>Registered accounts</small>
        </article>
        <article>
          <span>ACTIVE BUYERS</span>
          <b>{activeCount.toLocaleString()}</b>
          <small>Active on this page</small>
        </article>
        <article>
          <span>BLOCKED ACCOUNTS</span>
          <b>{blockedCount.toLocaleString()}</b>
          <small>On this page</small>
        </article>
        <article>
          <span>CURRENT PAGE</span>
          <b>
            {admin.page} <small className="of-pages">/ {Math.max(1, admin.pages)}</small>
          </b>
          <small>Newest registrations first</small>
        </article>
      </div>
      <div className="admin-insight">
        <span className="insight-mark">♧</span>
        <div>
          <b>Customer access management</b>
          <p>
            Blocked customers cannot use protected account features. You can restore access at any
            time.
          </p>
        </div>
        <span className="insight-tag">ACCOUNT CONTROLS</span>
      </div>
      <section className="customer-directory">
        <div className="directory-heading">
          <div>
            <span className="eyebrow">CUSTOMERS &amp; CRM</span>
            <h2>Customer Directory</h2>
            <p>{admin.total.toLocaleString()} customer accounts</p>
          </div>
        </div>
        {showCustomerForm && (
          <form className="customer-form" onSubmit={createCustomer}>
            <div className="customer-form-heading">
              <b>Add customer</b>
              <span>New accounts are created with customer access.</span>
            </div>
            <Field label="Customer name" name="name" />
            <Field label="Email address" name="email" type="email" />
            <Field
              label="Temporary password (8+ characters, include a number)"
              name="password"
              type="password"
            />
            <button className="black-button">Create customer</button>
          </form>
        )}
        <form
          className="directory-toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            const search = searchInputRef.current?.value || '';
            setAdmin((current) => ({
              ...current,
              search,
              page: 1,
            }));
          }}
        >
          <div className="directory-search">
            <span>⌕</span>
            <input
              ref={searchInputRef}
              name="search"
              defaultValue={admin.search}
              placeholder="Search customers by name or email…"
            />
            <button className="text-link">Search</button>
          </div>
          <button
            type="button"
            className="outline-button"
            onClick={() => {
              if (searchInputRef.current) searchInputRef.current.value = '';
              setAdmin((current) => ({ ...current, search: '', page: 1 }));
            }}
          >
            Clear
          </button>
          <span className="directory-sort">
            SORT: NEWEST FIRST <span>⌄</span>
          </span>
        </form>
        <div className="table-scroll">
          {adminError && (
            <div className="admin-load-error" role="alert">
              <span>Customer records could not be loaded: {adminError}</span>
              <button className="text-link" onClick={() => fetchUsers()}>
                Try again
              </button>
            </div>
          )}
          <table className="customer-table">
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>EMAIL</th>
                <th>REGISTERED</th>
                <th>STATUS</th>
                <th>ACCESS</th>
              </tr>
            </thead>
            <tbody>
              {admin.users.map((customer) => (
                <tr key={customer._id}>
                  <td>
                    <span className="customer-avatar">
                      {customer.name
                        .split(' ')
                        .map((part) => part[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                    <b>{customer.name}</b>
                  </td>
                  <td>{customer.email}</td>
                  <td>{new Date(customer.createdAt).toLocaleDateString()}</td>
                  <td>
                    <span className={`badge ${customer.isBlocked ? 'blocked' : ''}`}>
                      {customer.isBlocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td>
                    <button
                      className={`access-action ${customer.isBlocked ? 'restore' : ''}`}
                      onClick={() => blockUser(customer._id, !customer.isBlocked, customer.name)}
                    >
                      {customer.isBlocked ? 'Unblock' : 'Block'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!adminError && !admin.users.length && (
            <p className="empty-customers">No customers match this search.</p>
          )}
        </div>
        <div className="directory-footer">
          <span>
            Showing {admin.users.length ? (admin.page - 1) * 10 + 1 : 0}–
            {(admin.page - 1) * 10 + admin.users.length} of {admin.total.toLocaleString()} customers
          </span>
          <div className="pagination">
            <button
              className="outline-button"
              disabled={admin.page <= 1}
              onClick={() => setAdmin((current) => ({ ...current, page: current.page - 1 }))}
            >
              Previous
            </button>
            <span>
              Page {admin.page} of {Math.max(1, admin.pages)}
            </span>
            <button
              className="outline-button"
              disabled={admin.page >= admin.pages}
              onClick={() => setAdmin((current) => ({ ...current, page: current.page + 1 }))}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
