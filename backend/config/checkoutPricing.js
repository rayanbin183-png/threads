exports.calculateCheckoutTotals = (rawSubtotal) => {
  const subtotal = Math.round(Number(rawSubtotal || 0) * 100) / 100;
  const delivery = 0;
  const tax = 0;
  return { subtotal, delivery, tax, total: Math.round((subtotal + delivery + tax) * 100) / 100 };
};
