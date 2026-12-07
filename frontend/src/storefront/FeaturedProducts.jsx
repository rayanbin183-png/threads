import { useEffect, useMemo, useState } from 'react';
import { ProductCard } from './ProductCard.jsx';

export function FeaturedProducts({ api, user, go, notify }) {
  const [products, setProducts] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    api('/catalog/products?limit=4&sort=latest')
      .then((data) => setProducts(data.products))
      .catch((error) => notify(error.message))
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!user) return setWishlist([]);
    api('/customer/wishlist')
      .then((data) => setWishlist(data.products))
      .catch(() => {});
  }, [user?.id]);
  const saved = useMemo(() => new Set(wishlist.map((item) => String(item._id))), [wishlist]);
  async function addToCart(product) {
    if (!user) return go('login');
    try {
      await api('/customer/cart', {
        method: 'POST',
        body: JSON.stringify({
          productId: product._id,
          size: 'S',
        }),
      });
      setWishlist((items) => items.filter((item) => item._id !== product._id));
      notify('Added to your cart.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function toggleWishlist(product) {
    if (!user) return go('login');
    try {
      if (saved.has(String(product._id))) {
        await api(`/customer/wishlist/${product._id}`, { method: 'DELETE' });
        setWishlist((items) => items.filter((item) => item._id !== product._id));
      } else {
        await api(`/customer/wishlist/${product._id}`, { method: 'POST' });
        const data = await api('/customer/wishlist');
        setWishlist(data.products);
      }
    } catch (error) {
      notify(error.message);
    }
  }
  if (!loaded) return <p className="catalog-status">Loading featured products…</p>;
  if (!products.length)
    return (
      <div className="catalog-empty home-catalog-empty">
        <p>New pieces are on their way.</p>
        <button className="text-link" onClick={() => go('shop')}>
          Explore the collection →
        </button>
      </div>
    );
  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard
          key={product._id}
          product={product}
          onOpen={(item) => go(`product-${item._id}`)}
          onCart={addToCart}
          onWishlist={toggleWishlist}
          wished={saved.has(String(product._id))}
        />
      ))}
    </div>
  );
}
