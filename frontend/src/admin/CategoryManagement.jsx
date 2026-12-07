import { useEffect, useState } from 'react';

export default function CategoryManagement({ api, notify }) {
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 0, search: '' });
  const [searchText, setSearchText] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingError, setLoadingError] = useState('');

  async function loadCategories(page = data.page, search = data.search) {
    setLoadingError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10', search });
      const result = await api(`/admin/catalog/categories?${params}`);
      setData({
        items: result.categories,
        total: result.total,
        page: result.page,
        pages: result.pages,
        search,
      });
    } catch (error) {
      setLoadingError(error.message);
      notify(error.message);
    }
  }

  useEffect(() => {
    loadCategories(1, '');
  }, []);

  function startNewCategory() {
    setEditing(null);
    setName('');
    setDescription('');
    setFormOpen(true);
  }

  function startEditing(category) {
    setEditing(category);
    setName(category.name);
    setDescription(category.description || '');
    setFormOpen(true);
  }

  async function saveCategory(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      notify('Category name must be 2 to 60 characters.');
      return;
    }
    if (trimmedDescription.length > 300) {
      notify('Category description must be 300 characters or fewer.');
      return;
    }
    setSaving(true);
    try {
      await api(
        editing ? `/admin/catalog/categories/${editing._id}` : '/admin/catalog/categories',
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify({ name: trimmedName, description: trimmedDescription }),
        }
      );
      const wasEditing = Boolean(editing);
      setSearchText('');
      await loadCategories(1, '');
      if (wasEditing) {
        setFormOpen(false);
        notify('Category updated.');
      } else {
        setName('');
        setDescription('');
        notify('Category created. Add another or close this form.');
      }
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function archive(category) {
    if (!window.confirm(`Archive “${category.name}”? Products in it will be unpublished.`)) return;
    try {
      await api(`/admin/catalog/categories/${category._id}`, { method: 'DELETE' });
      // If this was the last row on the current page, move back so the list
      // does not land on an empty page after the archive.
      const pageAfterArchive = data.items.length === 1 && data.page > 1 ? data.page - 1 : data.page;
      await loadCategories(pageAfterArchive, data.search);
      notify('Category archived.');
    } catch (error) {
      notify(error.message);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    loadCategories(1, searchText.trim());
  }

  return (
    <section className="admin-catalog-module">
      <div className="admin-catalog-heading">
        <div>
          <span className="eyebrow">CATALOG MANAGEMENT</span>
          <h1>Categories</h1>
          <p>Create and maintain the groups customers use to browse products.</p>
        </div>
        <button className="black-button" type="button" onClick={startNewCategory}>
          + Add category
        </button>
      </div>

      {formOpen && (
        <form className="catalog-admin-form category-admin-form" onSubmit={saveCategory} noValidate>
          <h2>{editing ? 'Edit category' : 'New category'}</h2>
          <label className="field">
            <span>Name</span>
            <input
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength="2"
              maxLength="60"
              required
              autoFocus
            />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              name="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength="300"
            />
          </label>
          <div className="catalog-form-actions">
            <button type="button" className="outline-button" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
            <button className="black-button" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Save category'}
            </button>
          </div>
        </form>
      )}

      <form className="catalog-admin-search" onSubmit={submitSearch}>
        <input
          aria-label="Search categories"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search categories…"
        />
        <button className="black-button">Search</button>
        <button
          type="button"
          className="outline-button"
          onClick={() => {
            setSearchText('');
            loadCategories(1, '');
          }}
        >
          Clear
        </button>
        <span>{data.total} results · newest first</span>
      </form>

      <div className="admin-catalog-table-wrap">
        {loadingError ? (
          <div className="admin-load-error" role="alert">
            <span>{loadingError}</span>
            <button className="text-link" type="button" onClick={() => loadCategories()}>
              Try again
            </button>
          </div>
        ) : (
          <table className="admin-catalog-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Description</th>
                <th>Added</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((category) => (
                <tr key={category._id}>
                  <td>
                    <b>{category.name}</b>
                  </td>
                  <td>{category.description || '—'}</td>
                  <td>{new Date(category.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button
                      className="text-link"
                      type="button"
                      onClick={() => startEditing(category)}
                    >
                      Edit
                    </button>
                    <button
                      className="text-link delete"
                      type="button"
                      onClick={() => archive(category)}
                    >
                      Archive
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loadingError && !data.items.length && (
          <p className="catalog-status">
            No categories found. Add one to start organizing products.
          </p>
        )}
      </div>

      {data.pages > 1 && (
        <div className="catalog-pagination">
          <button disabled={data.page <= 1} onClick={() => loadCategories(data.page - 1)}>
            Previous
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button disabled={data.page >= data.pages} onClick={() => loadCategories(data.page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
