export const placeholder =
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80';

export const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export const finalPrice = (product) =>
  Number(product.price) * (1 - Number(product.discount || 0) / 100);
