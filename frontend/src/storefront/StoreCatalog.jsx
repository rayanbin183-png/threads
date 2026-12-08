import { useEffect, useMemo, useState } from 'react';
import { ProductCard } from './ProductCard.jsx';
import { finalPrice, money } from './catalogUtils.js';
import { ShopPage } from './ShopPage.jsx';
import { ProductDetailPage } from './ProductDetailPage.jsx';
import { CartPage } from './CartPage.jsx';
import { WishlistPage } from './WishlistPage.jsx';
import { CheckoutPage } from './CheckoutPage.jsx';
import { OrdersPage } from './OrdersPage.jsx';
import { WalletPage } from './WalletPage.jsx';

export function StoreCatalog({ api, page, user, go, notify, onAddressesChange }) {
  const [listing, setListing] = useState({ products: [], total: 0, page: 1, pages: 0 });
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    sort: 'latest',
    category: '',
    minPrice: '',
    maxPrice: '',
    page: 1,
  });
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [cart, setCart] = useState([]);
  const [checkoutQuote, setCheckoutQuote] = useState(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [recentViewed, setRecentViewed] = useState(() => {
    try { return JSON.parse(localStorage.getItem('recentlyViewedProducts') || '[]'); }
    catch { return []; }
  });
  const [zoomed, setZoomed] = useState(false);
  const maxCartItems = 5;

  const refreshCart = async () => {
    if (!user) return setCart([]);
    try {
      const data = await api('/customer/cart');
      setCart(data.items);
      setCheckoutQuote(null);
    } catch (error) {
      notify(error.message);
    }
  };
  const refreshWishlist = async () => {
    if (!user) return setWishlist([]);
    try {
      const data = await api('/customer/wishlist');
      setWishlist(data.products);
    } catch (error) {
      notify(error.message);
    }
  };
  useEffect(() => {
    if (page !== 'shop' && page !== 'checkout') return;
    api('/catalog/coupons').then((data) => setCoupons(data.coupons || [])).catch((error) => notify(error.message));
  }, [page]);
  useEffect(() => {
    api('/catalog/categories')
      .then((data) => setCategories(data.categories))
      .catch((error) => notify(error.message));
  }, []);
  useEffect(() => {
    if (!user) {
      setCart([]);
      setCheckoutQuote(null);
      setWishlist([]);
      return;
    }
    refreshCart();
    refreshWishlist();
  }, [user?.id]);
  useEffect(() => {
    if (page === 'cart') refreshCart();
    else if (page === 'wishlist') refreshWishlist();
    else if (page === 'shop') {
      setBusy(true);
      const query = new URLSearchParams(
        Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined)
      );
      api(`/catalog/products?${query}`)
        .then(setListing)
        .catch((error) => notify(error.message))
        .finally(() => setBusy(false));
    } else if (page.startsWith('product-')) {
      const id = page.slice('product-'.length);
      setDetail(null);
      setGalleryIndex(0);
      api(`/catalog/products/${id}`)
        .then((data) => {
          setDetail(data);
          setRecentViewed((items) => {
            const recentProduct = {
              _id: data.product._id,
              name: data.product.name,
              price: data.product.price,
              discount: data.product.discount,
              stock: data.product.stock,
              images: data.product.images?.slice(0, 1) || [],
              category: data.product.category,
            };
            const next = [recentProduct, ...items.filter((item) => item._id !== data.product._id)].slice(0, 4);
            try { localStorage.setItem('recentlyViewedProducts', JSON.stringify(next)); } catch { /* storage can be unavailable */ }
            return next;
          });
        })
        .catch((error) => {
          notify(error.message);
          go('shop');
        });
    }
  }, [page, filters, user?.id]);

  const wishedIds = useMemo(() => new Set(wishlist.map((item) => String(item._id))), [wishlist]);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  async function addToCart(product, requestedSize = '') {
    if (!user) {
      notify('Sign in to add items to your cart.');
      go('login');
      return;
    }
    if (cartCount >= maxCartItems) {
      notify(`Your cart can contain up to ${maxCartItems} items.`);
      return;
    }
    try {
      const data = await api('/customer/cart', {
        method: 'POST',
        body: JSON.stringify({
          productId: product._id,
          quantity: 1,
          size: requestedSize || 'S',
        }),
      });
      setCart(data.items);
      setCheckoutQuote(null);
      await refreshWishlist();
      notify('Added to your cart.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function toggleWishlist(product) {
    if (!user) {
      notify('Sign in to save items to your wishlist.');
      go('login');
      return;
    }
    try {
      if (wishedIds.has(String(product._id))) {
        await api(`/customer/wishlist/${product._id}`, { method: 'DELETE' });
        setWishlist((items) => items.filter((item) => item._id !== product._id));
      } else {
        await api(`/customer/wishlist/${product._id}`, { method: 'POST' });
        await refreshWishlist();
        notify('Saved to your wishlist.');
      }
    } catch (error) {
      notify(error.message);
    }
  }
  async function submitReview(productId, rating, comment) {
    await api(`/customer/products/${productId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    });
    const data = await api(`/catalog/products/${productId}`);
    setDetail(data);
    return data;
  }
  function openProduct(product) {
    go(`product-${product._id}`);
  }
  async function changeQuantity(productId, quantity) {
    const currentQuantity = cart.find((item) => item.id === productId)?.quantity || 0;
    if (cartCount - currentQuantity + quantity > maxCartItems) {
      notify(`Your cart can contain up to ${maxCartItems} items.`);
      return;
    }
    try {
      const data = await api(`/customer/cart/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      setCart(data.items);
      setCheckoutQuote(null);
    } catch (error) {
      notify(error.message);
      refreshCart();
    }
  }
  async function removeCart(productId) {
    try {
      const data = await api(`/customer/cart/${productId}`, { method: 'DELETE' });
      setCart(data.items);
      setCheckoutQuote(null);
    } catch (error) {
      notify(error.message);
    }
  }
  async function validateCheckout() {
    setCheckoutBusy(true);
    try {
      const data = await api('/customer/checkout/validate', { method: 'POST' });
      setCart(data.items);
      setCheckoutQuote(data.valid ? data : null);
      notify(data.message);
      if (data.valid) go('checkout');
    } catch (error) {
      notify(error.message);
      await refreshCart();
    } finally {
      setCheckoutBusy(false);
    }
  }

  if (page === 'shop') {
    return (
      <ShopPage
        listing={listing}
        coupons={coupons}
        searchText={searchText}
        setSearchText={setSearchText}
        setFilters={setFilters}
        filters={filters}
        categories={categories}
        busy={busy}
        openProduct={openProduct}
        addToCart={addToCart}
        toggleWishlist={toggleWishlist}
        wishedIds={wishedIds}
      />
    );
  }
  if (page.startsWith('product-')) {
    return (
      <ProductDetailPage
        detail={detail}
        galleryIndex={galleryIndex}
        setGalleryIndex={setGalleryIndex}
        zoomed={zoomed}
        setZoomed={setZoomed}
        go={go}
        addToCart={addToCart}
        toggleWishlist={toggleWishlist}
        wishedIds={wishedIds}
        openProduct={openProduct}
        recentViewed={recentViewed.filter((item) => item._id !== detail?.product?._id)}
        user={user}
        submitReview={submitReview}
        notify={notify}
      />
    );
  }
  if (page === 'cart') {
    return (
      <CartPage
        cart={cart}
        cartCount={cartCount}
        maxCartItems={maxCartItems}
        user={user}
        go={go}
        changeQuantity={changeQuantity}
        removeCart={removeCart}
        openProduct={openProduct}
        notify={notify}
        checkoutQuote={checkoutQuote}
        checkoutBusy={checkoutBusy}
        validateCheckout={validateCheckout}
      />
    );
  }
  if (page === 'checkout') {
    return <CheckoutPage api={api} user={user} go={go} notify={notify} onAddressesChange={onAddressesChange} onOrderPlaced={() => { setCart([]); setCheckoutQuote(null); }} items={cart} quote={checkoutQuote} coupons={coupons} />;
  }
  if (page === 'orders') {
    return user ? <OrdersPage api={api} go={go} notify={notify} /> : <main className="catalog-page commerce-page"><p>Sign in to view your orders.</p><button className="black-button" onClick={() => go('login')}>Sign in</button></main>;
  }
  if (page === 'wallet') {
    return user ? <WalletPage api={api} go={go} notify={notify} /> : <main className="catalog-page commerce-page"><p>Sign in to view your wallet.</p><button className="black-button" onClick={() => go('login')}>Sign in</button></main>;
  }
  if (page === 'wishlist') {
    return (
      <WishlistPage
        wishlist={wishlist}
        user={user}
        go={go}
        openProduct={openProduct}
        addToCart={addToCart}
        api={api}
        refreshWishlist={refreshWishlist}
      />
    );
  }
  return null;
}
