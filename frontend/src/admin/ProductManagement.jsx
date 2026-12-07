import { useEffect, useState } from 'react';
import { uploadImageToCloudinary } from '../utils/cloudinaryUpload.js';

const placeholder =
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80';
const money = (value) => '₹' + Number(value || 0).toLocaleString('en-IN');
const shirtColors = [
  ['Black', '#000000'],
  ['White', '#ffffff'],
  ['Navy', '#172554'],
  ['Blue', '#2563eb'],
  ['Red', '#dc2626'],
  ['Green', '#15803d'],
  ['Yellow', '#facc15'],
  ['Grey', '#6b7280'],
  ['Beige', '#d6c2a1'],
  ['Pink', '#ec4899'],
  ['Purple', '#7e22ce'],
  ['Brown', '#78350f'],
];

async function resizeAndCrop(file) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw new Error('Choose a JPEG, PNG, or WebP image under 12 MB.');
  const imageUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('This image could not be opened.'));
    element.src = imageUrl;
  });
  const edge = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 900;
  const context = canvas.getContext('2d');
  context.drawImage(
    image,
    (image.naturalWidth - edge) / 2,
    (image.naturalHeight - edge) / 2,
    edge,
    edge,
    0,
    0,
    900,
    900
  );
  const result = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.76));
  if (!result) throw new Error('Could not resize this image. Please try another one.');
  return new File([result], 'product-image.jpg', { type: 'image/jpeg' });
}

export function ProductManagement({ api, notify }) {
  const [products, setProducts] = useState({ items: [], total: 0, page: 1, pages: 0, search: '' });
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [images, setImages] = useState([]);
  const [highlightsText, setHighlightsText] = useState('');
  const [productColor, setProductColor] = useState('#000000');
  const [busy, setBusy] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [searchText, setSearchText] = useState('');

  async function fetchProducts(page = products.page, search = products.search) {
    const data = await api(
      `/admin/catalog/products?page=${page}&limit=10&search=${encodeURIComponent(search)}`
    );
    setProducts({
      items: data.products,
      total: data.total,
      page: data.page,
      pages: data.pages,
      search,
    });
  }
  useEffect(() => {
    api('/catalog/categories')
      .then((data) => setCategoryOptions(data.categories))
      .catch(() => {});
    fetchProducts(1, '').catch((error) => notify(error.message));
  }, []);
  function resetProductForm(product = null) {
    setEditingProduct(product);
    setImages(product?.images || []);
    setHighlightsText((product?.highlights || []).join('\n'));
    setProductColor(/^#[0-9a-f]{6}$/i.test(product?.color || '') ? product.color : '#000000');
    setShowProductForm(Boolean(product) || !showProductForm);
  }
  async function readImages(event) {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (images.length + files.length > 5) return notify('You can upload up to 5 product images.');
    if (!files.length) return;
    setUploadingImages(true);
    try {
      const results = await Promise.allSettled(
        files.map(async (file) => {
          const resized = await resizeAndCrop(file);
          return uploadImageToCloudinary(resized, 'product', api, resized.name);
        })
      );
      const uploaded = results
        .filter((result) => result.status === 'fulfilled')
        .map((result) => result.value);
      if (uploaded.length) setImages((current) => [...current, ...uploaded]);
      const failed = results.find((result) => result.status === 'rejected');
      if (failed)
        throw new Error(
          `${uploaded.length} image${uploaded.length === 1 ? '' : 's'} uploaded. ${failed.reason.message}`
        );
      notify(`${uploaded.length} product image${uploaded.length === 1 ? '' : 's'} uploaded.`);
    } catch (error) {
      notify(error.message);
    } finally {
      setUploadingImages(false);
    }
  }
  async function saveProduct(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const payload = {
      ...values,
      price: Number(values.price),
      discount: Number(values.discount || 0),
      stock: Number(values.stock),
      category: values.category,
      images,
      highlights: highlightsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      isPublished: values.isPublished === 'on',
    };
    setBusy(true);
    try {
      await api(
        editingProduct
          ? `/admin/catalog/products/${editingProduct._id}`
          : '/admin/catalog/products',
        {
          method: editingProduct ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        }
      );
      setShowProductForm(false);
      setEditingProduct(null);
      await fetchProducts(1, products.search);
      notify(editingProduct ? 'Product updated.' : 'Product created.');
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function archiveProduct(productId) {
    if (!window.confirm('Archive this product? It will no longer appear in the store.')) return;
    try {
      await api(`/admin/catalog/products/${productId}`, { method: 'DELETE' });
      await fetchProducts();
      notify('Product archived.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function togglePublished(product) {
    try {
      await api(`/admin/catalog/products/${product._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...product,
          isPublished: !product.isPublished,
          category: product.category?._id || product.category,
        }),
      });
      await fetchProducts();
      notify(product.isPublished ? 'Product unpublished.' : 'Product published.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function toggleBlocked(product) {
    try {
      await api(`/admin/catalog/products/${product._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...product,
          isBlocked: !product.isBlocked,
          category: product.category?._id || product.category,
        }),
      });
      await fetchProducts();
      notify(product.isBlocked ? 'Product unblocked.' : 'Product blocked.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function submitSearch(event) {
    event.preventDefault();
    setProducts((current) => ({ ...current, search: searchText.trim(), page: 1 }));
    await fetchProducts(1, searchText.trim());
  }

  return (
    <section className="admin-catalog-module">
      <div className="admin-catalog-heading">
        <div>
          <span className="eyebrow">CATALOG MANAGEMENT</span>
          <h1>Products</h1>
          <p>Create and maintain the pieces customers can discover in the store.</p>
        </div>
        <button
          type="button"
          className="black-button"
          onClick={() => {
            setSearchText('');
            resetProductForm();
          }}
        >
          + Add product
        </button>
      </div>
      {showProductForm && (
        <form
          key={editingProduct?._id || 'new-product'}
          className="catalog-admin-form product-admin-form"
          onSubmit={saveProduct}
        >
          <h2>{editingProduct ? 'Edit product' : 'New product'}</h2>
          <div className="catalog-admin-fields">
            <label className="field">
              <span>Product name</span>
              <input
                name="name"
                required
                minLength="2"
                maxLength="120"
                defaultValue={editingProduct?.name || ''}
              />
            </label>
            <label className="field">
              <span>Category</span>
              <select
                name="category"
                required
                defaultValue={editingProduct?.category?._id || editingProduct?.category || ''}
              >
                <option value="">Select category</option>
                {categoryOptions
                  .filter((item) => !item.isDeleted)
                  .map((item) => (
                    <option value={item._id} key={item._id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span>Price (₹)</span>
              <input
                name="price"
                type="number"
                min="0.01"
                step="0.01"
                required
                defaultValue={editingProduct?.price || ''}
              />
            </label>
            <label className="field">
              <span>Discount (%)</span>
              <input
                name="discount"
                type="number"
                min="0"
                max="95"
                defaultValue={editingProduct?.discount || 0}
              />
            </label>
            <label className="field">
              <span>Stock quantity</span>
              <input
                name="stock"
                type="number"
                min="0"
                step="1"
                required
                defaultValue={editingProduct?.stock ?? 0}
              />
            </label>
            <label className="field">
              <span>Size</span>
              <input
                name="size"
                maxLength="40"
                value="S, M, L, XL, XXL"
                readOnly
              />
            </label>
            <label className="field">
              <span>Color</span>
              <input type="hidden" name="color" value={productColor} />
              <div className="shirt-color-picker" role="group" aria-label="Choose T-shirt color">
                {shirtColors.map(([name, hex]) => (
                  <button
                    key={name}
                    type="button"
                    className={productColor === hex ? 'selected' : ''}
                    aria-label={name}
                    aria-pressed={productColor === hex}
                    title={name}
                    onClick={() => setProductColor(hex)}
                  >
                    <i style={{ backgroundColor: hex }} />
                    <span>{name}</span>
                  </button>
                ))}
              </div>
            </label>
            <label className="field">
              <span>Product type</span>
              <input name="productType" maxLength="80" placeholder="e.g. Oversized T-shirt" defaultValue={editingProduct?.productType || ''} />
            </label>
            <label className="field">
              <span>Fit</span>
              <input name="fit" maxLength="80" placeholder="e.g. Oversized fit" defaultValue={editingProduct?.fit || ''} />
            </label>
            <label className="field">
              <span>Closure</span>
              <input name="closure" maxLength="80" placeholder="e.g. No closure" defaultValue={editingProduct?.closure || ''} />
            </label>
            <label className="field">
              <span>Length</span>
              <input name="length" maxLength="80" placeholder="e.g. Regular" defaultValue={editingProduct?.length || ''} />
            </label>
            <label className="field wide">
              <span>Fabric</span>
              <input name="fabric" maxLength="160" placeholder="e.g. 100% Cotton, 240 GSM" defaultValue={editingProduct?.fabric || ''} />
            </label>
            <label className="field wide">
              <span>Offer message</span>
              <input name="offerText" maxLength="120" placeholder="e.g. BUY 3 & GET 20% OFF" defaultValue={editingProduct?.offerText || 'BUY 3 & GET 20% OFF'} />
            </label>
            <label className="field wide">
              <span>Description</span>
              <textarea
                name="description"
                required
                minLength="5"
                maxLength="3000"
                defaultValue={editingProduct?.description || ''}
              />
            </label>
          </div>
          <label className="field">
            <span>Product highlights (one per line)</span>
            <textarea
              value={highlightsText}
              onChange={(event) => setHighlightsText(event.target.value)}
              maxLength="850"
            />
          </label>
          <label className="field image-upload-field">
            <span>Product images (up to 5)</span>
            <small>
              {uploadingImages
                ? 'Uploading images securely to Cloudinary…'
                : 'Images are center-cropped square, resized, and uploaded to Cloudinary.'}
            </small>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploadingImages}
              onChange={readImages}
            />
          </label>
          <div className="admin-image-strip">
            {images.map((image, index) => (
              <figure key={`${image.slice(-25)}-${index}`}>
                <img src={image} alt={`Product image ${index + 1}`} />
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={() => setImages((items) => items.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              </figure>
            ))}
          </div>
          <label className="check-row">
            <input
              name="isPublished"
              type="checkbox"
              defaultChecked={editingProduct?.isPublished || false}
            />{' '}
            Publish product in the store
          </label>
          <div className="catalog-form-actions">
            <button
              type="button"
              className="outline-button"
              onClick={() => {
                setShowProductForm(false);
                setEditingProduct(null);
              }}
            >
              Cancel
            </button>
            <button className="black-button" disabled={busy || uploadingImages || !images.length}>
              {busy ? 'Saving…' : 'Save product'}
            </button>
          </div>
        </form>
      )}
      <form className="catalog-admin-search" onSubmit={submitSearch}>
        <input
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search products…"
        />
        <button className="black-button">Search</button>
        <button
          type="button"
          className="outline-button"
          onClick={() => {
            setSearchText('');
            setProducts((current) => ({ ...current, search: '', page: 1 }));
            fetchProducts(1, '');
          }}
        >
          Clear
        </button>
        <span>{products.total} results · newest first</span>
      </form>
      <div className="admin-catalog-table-wrap">
        <table className="admin-catalog-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Store visibility</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.items.map((product) => (
              <tr key={product._id}>
                <td>
                  <span className="admin-product-cell">
                    <img src={product.images?.[0] || placeholder} alt="" />
                    <b>{product.name}</b>
                  </span>
                </td>
                <td>{product.category?.name || 'Archived category'}</td>
                <td>
                  {money(product.price)}
                  {product.discount ? <small>{product.discount}% off</small> : null}
                </td>
                <td>{product.stock}</td>
                <td>
                  <span
                    className={`badge ${product.isPublished && !product.isBlocked && product.stock > 0 ? '' : 'blocked'}`}
                  >
                    {product.isBlocked
                      ? 'Blocked'
                      : product.isPublished
                        ? product.stock > 0
                          ? 'Published'
                          : 'Out of stock'
                        : 'Unpublished'}
                  </span>
                </td>
                <td>
                  <button className="text-link" onClick={() => resetProductForm(product)}>
                    Edit
                  </button>
                  <button className="text-link" onClick={() => togglePublished(product)}>
                    {product.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button className="text-link" onClick={() => toggleBlocked(product)}>
                    {product.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                  <button className="text-link delete" onClick={() => archiveProduct(product._id)}>
                    Archive
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!products.items.length && <p className="catalog-status">No products found.</p>}
      </div>
      {products.pages > 1 && (
        <div className="catalog-pagination">
          <button disabled={products.page <= 1} onClick={() => fetchProducts(products.page - 1)}>
            Previous
          </button>
          <span>
            Page {products.page} of {products.pages}
          </span>
          <button
            disabled={products.page >= products.pages}
            onClick={() => fetchProducts(products.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
