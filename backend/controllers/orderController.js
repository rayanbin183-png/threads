const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const WalletTransaction = require('../models/WalletTransaction');
const { adjustStockOnce, hasStockAdjustmentKey } = require('./inventoryController');
const { checkoutTotalsForCoupon } = require('../config/checkoutCoupons');
const { validatePostalAddress } = require('../config/postalCode');
const { validatePhoneForCountry } = require('../config/phoneValidation');
const { keyId, isConfigured, razorpayRequest, verifyCheckoutSignature, verifyWebhookSignature: verifyCheckoutWebhook } = require('../config/razorpay');

const availableFilter = { isDeleted: false, isPublished: true, isBlocked: false };
const PAYMENT_HOLD_MS = 15 * 60 * 1000;

async function creditApprovedReturnToWallet(orderId, requestId, actorId) {
  return withTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    const request = order?.returnRequests.id(requestId);
    if (!order || !request || request.status !== 'accepted')
      throw Object.assign(new Error('The approved return could not be found.'), { status: 404 });
    if (request.refundStatus === 'refunded') return { alreadyCredited: true };
    if (request.refundStatus !== 'pending') return { notOwed: true };
    if (request.refundMethod === 'razorpay')
      throw Object.assign(new Error('A Razorpay refund was already requested for this return. Check its status before issuing a wallet credit.'), { status: 409 });
    const item = order.items.id(request.item);
    if (!item) throw Object.assign(new Error('The returned order item could not be found.'), { status: 409 });
    const amount = Math.round(item.unitPrice * request.quantity * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0)
      throw Object.assign(new Error('The return refund amount is invalid.'), { status: 409 });
    const user = await User.findByIdAndUpdate(
      order.customer,
      { $inc: { walletBalance: amount } },
      { new: true, session }
    );
    if (!user) throw Object.assign(new Error('The customer account for this refund was not found.'), { status: 409 });
    request.refundStatus = 'refunded';
    request.refundMethod = 'wallet';
    request.refundProcessedAt = new Date();
    order.history.push({
      type: 'refund_processed', status: order.status, paymentStatus: order.paymentStatus,
      message: `Wallet refund of ₹${amount.toFixed(2)} credited for ${request.productName}.`,
      actorId, actorRole: actorId ? 'admin' : 'system',
    });
    await order.save({ session });
    await WalletTransaction.create([{
      customer: order.customer,
      type: 'credit',
      amount,
      balanceAfter: Number(user.walletBalance || 0),
      description: `Return refund for ${request.productName} (${order.orderNumber})`,
      order: order._id,
      returnRequest: request._id,
      idempotencyKey: `return:${request._id}`,
    }], { session });
    return { amount, balance: Number(user.walletBalance || 0) };
  });
}

async function refundCancelledWalletOrder(order) {
  return withTransaction(async (session) => {
    const fresh = await Order.findById(order._id).session(session);
    if (!fresh || fresh.status !== 'cancelled' || fresh.paymentMethod !== 'wallet' || !['paid', 'refund_pending'].includes(fresh.paymentStatus)) return;
    const user = await User.findByIdAndUpdate(fresh.customer, { $inc: { walletBalance: fresh.total } }, { new: true, session });
    if (!user) throw Object.assign(new Error('The customer account for this wallet refund was not found.'), { status: 409 });
    fresh.paymentStatus = 'refunded';
    fresh.history.push({ type: 'refund_processed', status: 'cancelled', paymentStatus: 'refunded', message: `Wallet refund of ₹${Number(fresh.total).toFixed(2)} issued for the cancelled order.`, actorRole: 'system' });
    await fresh.save({ session });
    await WalletTransaction.create([{
      customer: fresh.customer, type: 'credit', amount: fresh.total, balanceAfter: Number(user.walletBalance || 0),
      description: `Refund for cancelled order ${fresh.orderNumber}`, order: fresh._id,
      idempotencyKey: `cancel:${fresh._id}`,
    }], { session });
  });
}

async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } finally { await session.endSession(); }
}

function invoicePdf(lines) {
  const clean = (value) => String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7E]/g, '?');
  const pages = [];
  for (let index = 0; index < lines.length; index += 40) pages.push(lines.slice(index, index + 40));
  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  const pageIds = pages.map((_, index) => 4 + index * 2);
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pages.forEach((page, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const commands = ['BT', '/F1 10 Tf', '50 790 Td', '14 TL', ...page.flatMap((line, lineIndex) => [lineIndex ? 'T*' : '', `(${clean(line).slice(0, 110).replace(/[\\()]/g, '\\$&')}) Tj`]).filter(Boolean), 'ET'].join('\n');
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${Buffer.byteLength(commands, 'ascii') + 1} >>\nstream\n${commands}\nendstream`;
  });
  const parts = [Buffer.from('%PDF-1.4\n', 'ascii')];
  const offsets = [0];
  let position = parts[0].length;
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = position;
    const part = Buffer.from(`${id} 0 obj\n${objects[id]}\nendobj\n`, 'ascii');
    parts.push(part);
    position += part.length;
  }
  const xrefOffset = position;
  const xref = [`xref\n0 ${objects.length}\n`, '0000000000 65535 f \n', ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)].join('');
  parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`, 'ascii'));
  return Buffer.concat(parts);
}

async function orderItemsFromCart(cart, session = null) {
  if (!cart.length) throw Object.assign(new Error('Your cart is empty.'), { status: 400 });
  const ids = cart.map((item) => item.product);
  const productsQuery = Product.find({ _id: { $in: ids }, ...availableFilter }).populate('category', 'isDeleted');
  if (session) productsQuery.session(session);
  const products = await productsQuery;
  const byId = new Map(products.filter((product) => !product.category?.isDeleted).map((product) => [String(product._id), product]));
  const quantityByProduct = new Map();
  cart.forEach((line) => quantityByProduct.set(String(line.product), (quantityByProduct.get(String(line.product)) || 0) + line.quantity));
  return cart.map((cartItem) => {
    const product = byId.get(String(cartItem.product));
    if (!product || quantityByProduct.get(String(cartItem.product)) > product.stock)
      throw Object.assign(new Error('A cart item is unavailable or has insufficient stock. Please review your cart.'), { status: 409 });
    const unitPrice = Math.round(product.price * (1 - Number(product.discount || 0) / 100) * 100) / 100;
    return { product: product._id, name: product.name, image: product.images?.[0] || '', size: cartItem.size || '', unitPrice, quantity: cartItem.quantity, total: Math.round(unitPrice * cartItem.quantity * 100) / 100 };
  });
}

const reserveKey = (order, item) => `payment-reserve:${order._id}:${item._id}`;
const releaseKey = (order, item) => `payment-release:${order._id}:${item._id}`;

async function reservePaymentStock(order, session = null) {
  const reserve = async (activeSession) => {
    for (const item of order.items) {
      const reservation = await adjustStockOnce(item.product, -item.quantity, reserveKey(order, item), false, activeSession);
      if (!reservation.product)
        throw Object.assign(new Error('Stock changed before payment could start. Review your cart and try again.'), { status: 409 });
    }
  };
  if (session) return reserve(session);
  try { await withTransaction(reserve); }
  catch (error) {
    if (error.status === 409) await Order.updateOne(
      { _id: order._id, status: 'payment_pending', paymentStatus: 'pending' },
      { $set: { status: 'cancelled', paymentStatus: 'failed', stockRestorationPending: false }, $push: { history: { type: 'payment_failed', status: 'cancelled', paymentStatus: 'failed', message: error.message, actorRole: 'system' } } }
    );
    throw error;
  }
}

async function releasePaymentStock(order, session = null) {
  if (!order) return;
  if (!session) return withTransaction((activeSession) => releasePaymentStock(order, activeSession));
  for (const item of order.items) {
    if (!await hasStockAdjustmentKey(item.product, reserveKey(order, item), session)) continue;
    const released = await adjustStockOnce(item.product, item.quantity, releaseKey(order, item), true, session);
    if (!released.product) throw Object.assign(new Error('Could not release reserved stock for this payment.'), { status: 409 });
  }
  await Order.updateOne({ _id: order._id, stockRestorationPending: true }, { $set: { stockRestorationPending: false, stockRestoredAt: new Date() } }, { session });
}

async function restoreCommittedOrderStock(order) {
  return withTransaction(async (session) => {
    for (const item of order.items) {
      const restored = await adjustStockOnce(item.product, item.quantity, `cancel:${order._id}:${item._id}`, true, session);
      if (!restored.product) throw Object.assign(new Error('Could not restore stock for a cancelled order item.'), { status: 409 });
    }
    await Order.updateOne(
      { _id: order._id, status: 'cancelled', stockRestorationPending: true },
      { $set: { stockRestorationPending: false, stockRestoredAt: new Date() } },
      { session }
    );
  });
}

async function finishCancelledOrder(order) {
  if (order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid') {
    if (order.stockRestorationPending) await releasePaymentStock(order);
  } else if (order.stockRestorationPending) {
    await restoreCommittedOrderStock(order);
  }
  if (order.paymentMethod === 'wallet' && ['paid', 'refund_pending'].includes(order.paymentStatus)) await refundCancelledWalletOrder(order);
  if (order.paymentMethod === 'razorpay' && ['paid', 'refund_pending'].includes(order.paymentStatus) && order.razorpayPaymentId) {
    await refundCapturedPayment(order, { id: order.razorpayPaymentId, amount: Math.round(order.total * 100) });
  }
  return Order.findById(order._id);
}

async function createRazorpayProviderOrder(order) {
  if (order.razorpayOrderId) return order.razorpayOrderId;
  const providerOrder = await razorpayRequest('/orders', {
    method: 'POST',
    body: {
      amount: Math.round(order.total * 100),
      currency: 'INR',
      receipt: `${order.orderNumber}-${Date.now().toString(36)}`.slice(0, 40),
      notes: { store_order_id: String(order._id) },
    },
  });
  await Order.updateOne({ _id: order._id, razorpayOrderId: '' }, { $set: { razorpayOrderId: providerOrder.id } });
  const fresh = await Order.findById(order._id);
  return fresh?.razorpayOrderId || providerOrder.id;
}

async function refundCapturedPayment(order, payment) {
  await Order.updateOne(
    { _id: order._id },
    {
      $set: { status: 'cancelled', paymentStatus: 'refund_pending', razorpayPaymentId: payment.id },
      $push: { history: { type: 'refund_requested', status: 'cancelled', paymentStatus: 'refund_pending', message: 'Full Razorpay refund requested.', actorRole: 'system' } },
    }
  );
  const refund = await razorpayRequest(`/payments/${encodeURIComponent(payment.id)}/refund`, {
    method: 'POST',
    body: { amount: payment.amount, receipt: `refund-${order._id}`, notes: { store_order_id: String(order._id) } },
    headers: { 'X-Refund-Idempotency': `threads-order-refund-${order._id}` },
  });
  const paymentStatus = refund.status === 'processed' ? 'refunded' : 'refund_pending';
  await Order.updateOne(
    { _id: order._id },
    {
      $set: { paymentStatus, razorpayRefundId: refund.id },
      $push: { history: { type: paymentStatus === 'refunded' ? 'refund_processed' : 'refund_pending', status: 'cancelled', paymentStatus, message: `Razorpay refund ${refund.id}: ${paymentStatus}.`, actorRole: 'razorpay' } },
    }
  );
  return { message: paymentStatus === 'refunded' ? 'Payment arrived after the order expired; a refund was issued.' : 'Payment arrived after the order expired; the refund is being processed.' };
}

async function refundDuplicatePayment(order, payment) {
  const refund = await razorpayRequest(`/payments/${encodeURIComponent(payment.id)}/refund`, {
    method: 'POST',
    body: { amount: payment.amount, receipt: `duplicate-${payment.id}`, notes: { store_order_id: String(order._id), duplicate_payment_id: payment.id } },
    headers: { 'X-Refund-Idempotency': `threads-duplicate-refund-${payment.id}` },
  });
  return { order, message: refund.status === 'processed' ? 'A duplicate payment was refunded.' : 'A duplicate payment refund is being processed.' };
}

async function finalizeRazorpayPayment(order, payment) {
  if (payment.order_id !== order.razorpayOrderId || payment.currency !== 'INR' || payment.amount !== Math.round(order.total * 100))
    return { error: 'Razorpay payment details do not match this order.' };
  if (payment.status !== 'captured') return { error: 'Payment is not captured yet. Please wait and retry.' };
  if (order.paymentStatus === 'paid') {
    if (order.razorpayPaymentId === payment.id) return { order, message: 'Payment was already confirmed.' };
    return refundDuplicatePayment(order, payment);
  }
  if (order.status === 'payment_pending' && order.paymentExpiresAt && order.paymentExpiresAt <= new Date()) {
    await expireOnePendingPayment(order);
    order = await Order.findById(order._id);
  }
  if (order.status !== 'payment_pending') {
    const refund = await refundCapturedPayment(order, payment);
    return { order: await Order.findById(order._id), ...refund };
  }
  const result = await withTransaction(async (session) => {
    const paid = await Order.findOneAndUpdate(
      { _id: order._id, status: 'payment_pending', paymentStatus: 'pending' },
      {
        $set: { status: 'processing', paymentStatus: 'paid', razorpayPaymentId: payment.id, stockCommittedAt: new Date() },
        $push: { history: { type: 'payment_confirmed', status: 'processing', paymentStatus: 'paid', message: 'Razorpay reported captured payment and the server verified the amount and signature.', actorRole: 'razorpay' } },
      },
      { new: true, session }
    );
    if (!paid) return { paid: null, fresh: await Order.findById(order._id).session(session) };
    const user = await User.findById(order.customer).session(session);
    if (user) {
      for (const orderedItem of order.items) {
        const line = user.cart.find((entry) => String(entry.product) === String(orderedItem.product) && (entry.size || '') === orderedItem.size);
        if (!line) continue;
        if (line.quantity <= orderedItem.quantity) user.cart = user.cart.filter((entry) => String(entry._id) !== String(line._id));
        else line.quantity -= orderedItem.quantity;
      }
      await user.save({ session });
    }
    return { paid, fresh: null };
  });
  const paid = result.paid;
  if (!paid) {
    const fresh = result.fresh || await Order.findById(order._id);
    if (fresh?.paymentStatus === 'paid' && fresh.razorpayPaymentId === payment.id) return { order: fresh, message: 'Payment was already confirmed.' };
    if (fresh?.status === 'cancelled') {
      const refund = await refundCapturedPayment(fresh, payment);
      return { order: await Order.findById(fresh._id), ...refund };
    }
    return { error: 'Order status changed before payment could be confirmed.' };
  }
  return { order: paid, message: 'Payment confirmed and order placed.' };
}

exports.createOrder = async (req, res, next) => {
  const idempotencyKey = String(req.get('Idempotency-Key') || '').trim();
  try {
    const paymentMethod = String(req.body.paymentMethod || 'cod');
    if (!['cod', 'wallet'].includes(paymentMethod))
      return res.status(400).json({ message: 'Choose Cash on Delivery or wallet payment.' });
    if (idempotencyKey.length < 16 || idempotencyKey.length > 120)
      return res.status(400).json({ message: 'A valid Idempotency-Key header is required to place an order.' });
    const previousOrder = await Order.findOne({ customer: req.user._id, idempotencyKey });
    if (previousOrder) return previousOrder.paymentMethod === paymentMethod
      ? res.json({ order: previousOrder, message: 'This order was already placed.' })
      : res.status(409).json({ message: 'This checkout key is already linked to another payment method.' });
    const address = req.user.addresses.id(req.body.addressId);
    if (!address) return res.status(400).json({ message: 'Choose a saved delivery address.' });
    const postalCodeError = await validatePostalAddress(address);
    if (postalCodeError) return res.status(400).json({ message: postalCodeError });
    const phoneError = validatePhoneForCountry(address.phone, address.country);
    if (phoneError) return res.status(400).json({ message: phoneError });
    const result = await withTransaction(async (session) => {
      const previous = await Order.findOne({ customer: req.user._id, idempotencyKey }).session(session);
      if (previous) return { order: previous, duplicate: true };
      const orderItems = await orderItemsFromCart(req.user.cart, session);
      for (const item of orderItems) {
        const update = await Product.updateOne(
          { _id: item.product, ...availableFilter, stock: { $gte: item.quantity } },
          { $inc: { stock: -item.quantity } },
          { session }
        );
        if (!update.modifiedCount) throw Object.assign(new Error('Stock changed before the order could be placed. Please review your cart.'), { status: 409 });
      }
      const applied = await checkoutTotalsForCoupon(orderItems.reduce((sum, item) => sum + item.total, 0), req.body.couponCode, session);
      const { coupon, ...totals } = applied;
      let walletBalanceAfter = null;
      if (paymentMethod === 'wallet') {
        const debited = await User.findOneAndUpdate(
          { _id: req.user._id, walletBalance: { $gte: totals.total } },
          { $inc: { walletBalance: -totals.total } },
          { new: true, session }
        );
        if (!debited) throw Object.assign(new Error('Your wallet balance is too low for this order.'), { status: 409 });
        walletBalanceAfter = Number(debited.walletBalance || 0);
      }
      const paymentStatus = paymentMethod === 'wallet' ? 'paid' : 'not_required';
      const order = new Order({
        orderNumber: `TH-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        idempotencyKey,
        customer: req.user._id,
        items: orderItems,
        shippingAddress: address.toObject(),
        ...totals,
        couponCode: coupon?.code || '',
        stockCommittedAt: new Date(),
        paymentMethod,
        paymentStatus,
        history: [{ type: 'order_created', status: 'processing', paymentStatus, message: paymentMethod === 'wallet' ? 'Order paid from the customer wallet.' : 'Cash on Delivery order confirmed.', actorId: req.user._id, actorRole: 'customer' }],
      });
      await order.save({ session });
      if (paymentMethod === 'wallet') await WalletTransaction.create([{
        customer: req.user._id,
        type: 'debit',
        amount: totals.total,
        balanceAfter: walletBalanceAfter,
        description: `Payment for order ${order.orderNumber}`,
        order: order._id,
        idempotencyKey: `order:${order._id}`,
      }], { session });
      await User.updateOne({ _id: req.user._id }, { $set: { cart: [] } }, { session });
      return { order, duplicate: false };
    });
    if (result.duplicate && result.order.paymentMethod !== paymentMethod)
      return res.status(409).json({ message: 'This checkout key is already linked to another payment method.' });
    return res.status(result.duplicate ? 200 : 201).json({ order: result.order, message: result.duplicate ? 'This order was already placed.' : 'Order placed successfully.' });
  } catch (error) {
    if (error.code === 11000 && idempotencyKey) {
      const previousOrder = await Order.findOne({ customer: req.user._id, idempotencyKey });
      if (previousOrder) return res.json({ order: previousOrder, message: 'This order was already placed.' });
    }
    return next(error);
  }
};

exports.createRazorpayCheckout = async (req, res, next) => {
  try {
    if (!isConfigured()) return res.status(503).json({ message: 'Online payments are not configured. Choose Cash on Delivery or configure Razorpay keys.' });
    const idempotencyKey = String(req.get('Idempotency-Key') || '').trim();
    if (idempotencyKey.length < 16 || idempotencyKey.length > 120)
      return res.status(400).json({ message: 'A valid Idempotency-Key header is required to start payment.' });
    let order = await Order.findOne({ customer: req.user._id, idempotencyKey });
    if (order && order.paymentMethod !== 'razorpay')
      return res.status(409).json({ message: 'This checkout key is already linked to Cash on Delivery.' });
    if (order?.paymentStatus === 'paid') return res.json({ order, alreadyPaid: true, message: 'Payment was already confirmed.' });
    if (order && order.status !== 'payment_pending')
      return res.status(409).json({ message: 'This payment attempt has ended. Start checkout again.' });

    let createdAndReserved = false;
    if (!order) {
      const address = req.user.addresses.id(req.body.addressId);
      if (!address) return res.status(400).json({ message: 'Choose a saved delivery address.' });
      const postalCodeError = await validatePostalAddress(address);
      if (postalCodeError) return res.status(400).json({ message: postalCodeError });
      const phoneError = validatePhoneForCountry(address.phone, address.country);
      if (phoneError) return res.status(400).json({ message: phoneError });
      try {
        const result = await withTransaction(async (session) => {
          const previous = await Order.findOne({ customer: req.user._id, idempotencyKey }).session(session);
          if (previous) return { order: previous, created: false };
          const items = await orderItemsFromCart(req.user.cart, session);
          const applied = await checkoutTotalsForCoupon(items.reduce((sum, item) => sum + item.total, 0), req.body.couponCode, session);
          const { coupon, ...totals } = applied;
          const created = new Order({
            orderNumber: `TH-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
            idempotencyKey,
            customer: req.user._id,
            items,
            shippingAddress: address.toObject(),
            ...totals,
            couponCode: coupon?.code || '',
            status: 'payment_pending',
            paymentMethod: 'razorpay',
            paymentStatus: 'pending',
            paymentExpiresAt: new Date(Date.now() + PAYMENT_HOLD_MS),
            stockRestorationPending: false,
            history: [{ type: 'order_created', status: 'payment_pending', paymentStatus: 'pending', message: 'Online payment checkout created; inventory reserved.', actorId: req.user._id, actorRole: 'customer' }],
          });
          await created.save({ session });
          await reservePaymentStock(created, session);
          return { order: created, created: true };
        });
        order = result.order;
        createdAndReserved = result.created;
      } catch (error) {
        if (error.code !== 11000) throw error;
        order = await Order.findOne({ customer: req.user._id, idempotencyKey });
        if (!order || order.paymentMethod !== 'razorpay') throw error;
      }
    }

    if (order.paymentExpiresAt && order.paymentExpiresAt <= new Date()) {
      await expireOnePendingPayment(order);
      return res.status(409).json({ message: 'This payment window expired. Start checkout again.' });
    }
    if (!createdAndReserved) await reservePaymentStock(order);
    const razorpayOrderId = await createRazorpayProviderOrder(order);
    res.json({
      internalOrderId: String(order._id),
      razorpayOrderId,
      keyId: keyId(),
      amount: Math.round(order.total * 100),
      currency: 'INR',
      order,
    });
  } catch (error) { next(error); }
};

exports.verifyRazorpayPayment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found.' });
    const { razorpay_order_id: providerOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
    if (!order || order.paymentMethod !== 'razorpay') return res.status(404).json({ message: 'Online payment order not found.' });
    if (providerOrderId !== order.razorpayOrderId || !verifyCheckoutSignature(order.razorpayOrderId, paymentId, signature))
      return res.status(400).json({ message: 'Razorpay payment signature could not be verified.' });
    const payment = await razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`);
    const result = await finalizeRazorpayPayment(order, payment);
    if (result.error) return res.status(409).json({ message: result.error });
    res.json(result);
  } catch (error) { next(error); }
};

exports.handleRazorpayWebhook = async (req, res, next) => {
  try {
    if (!verifyCheckoutWebhook(req.rawBody, req.get('X-Razorpay-Signature')))
      return res.status(400).json({ message: 'Invalid Razorpay webhook signature.' });
    const event = req.body?.event;
    if (event === 'refund.processed') {
      const refund = req.body?.payload?.refund?.entity;
      const orderId = refund?.notes?.store_order_id;
      const returnRequestId = refund?.notes?.return_request_id;
      if (mongoose.isValidObjectId(orderId) && mongoose.isValidObjectId(returnRequestId)) {
        await Order.updateOne(
          { _id: orderId, returnRequests: { $elemMatch: { _id: returnRequestId } } },
          { $set: {
            'returnRequests.$.refundStatus': 'refunded',
            'returnRequests.$.refundMethod': 'razorpay',
            'returnRequests.$.refundProcessedAt': new Date(),
            'returnRequests.$.razorpayRefundId': refund.id,
          }, $push: { history: { type: 'refund_processed', status: 'delivered', paymentStatus: 'paid', message: `Razorpay return refund ${refund.id} processed.`, actorRole: 'razorpay' } } }
        );
      } else if (mongoose.isValidObjectId(orderId)) {
        await Order.updateOne(
          { _id: orderId, paymentStatus: 'refund_pending' },
          { $set: { paymentStatus: 'refunded', razorpayRefundId: refund.id }, $push: { history: { type: 'refund_processed', status: 'cancelled', paymentStatus: 'refunded', message: `Razorpay refund ${refund.id} processed.`, actorRole: 'razorpay' } } }
        );
      }
      return res.json({ received: true });
    }
    if (event === 'payment.failed') {
      const payment = req.body?.payload?.payment?.entity;
      if (payment?.order_id) await Order.updateOne(
        { razorpayOrderId: payment.order_id, paymentStatus: 'pending' },
        { $push: { history: { type: 'payment_failed', status: 'payment_pending', paymentStatus: 'pending', message: `Razorpay payment attempt failed${payment.error_description ? `: ${String(payment.error_description).slice(0, 200)}` : '.'}`, actorRole: 'razorpay' } } }
      );
      return res.json({ received: true });
    }
    if (event !== 'payment.captured') return res.json({ received: true });
    const payment = req.body?.payload?.payment?.entity;
    if (!payment?.order_id || !payment?.id) return res.json({ received: true });
    const order = await Order.findOne({ razorpayOrderId: payment.order_id });
    if (!order) return res.json({ received: true });
    const result = await finalizeRazorpayPayment(order, payment);
    if (result.error) return res.status(409).json({ message: result.error });
    res.json({ received: true });
  } catch (error) { next(error); }
};

async function expireOnePendingPayment(order) {
  const expired = await Order.findOneAndUpdate(
    { _id: order._id, status: 'payment_pending', paymentStatus: 'pending' },
    { $set: { status: 'cancelled', paymentStatus: 'failed', stockRestorationPending: true } },
    { new: true }
  );
  if (expired) await finishCancelledOrder(expired);
  else if (order.status === 'cancelled' && order.stockRestorationPending) await finishCancelledOrder(order);
}

exports.expirePendingRazorpayOrders = async () => {
  const now = new Date();
  const work = await Order.find({ $or: [
    { status: 'payment_pending', paymentStatus: 'pending', paymentExpiresAt: { $lte: now } },
    { status: 'cancelled', stockRestorationPending: true },
    { status: 'cancelled', paymentStatus: 'refund_pending' },
  ] }).sort({ updatedAt: 1 }).limit(100);
  for (const order of work) {
    try {
      if (order.status === 'payment_pending') await expireOnePendingPayment(order);
      else await finishCancelledOrder(order);
    }
    catch (error) {
      console.error('Razorpay payment expiry cleanup failed:', error.message);
      if (error.razorpayCode || error.razorpayStatus)
        console.error(`Razorpay response: HTTP ${error.razorpayStatus || 'unknown'}${error.razorpayCode ? `, ${error.razorpayCode}` : ''}${error.razorpayReason ? `, ${error.razorpayReason}` : ''}`);
    }
  }
};

exports.getCustomerOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ customer: req.user._id }).sort({ createdAt: -1, _id: -1 });
    res.json({ orders });
  } catch (error) { next(error); }
};

exports.downloadCustomerInvoice = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found.' });
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id }).populate('customer', 'name email phone');
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const address = order.shippingAddress || {};
    const lines = [
      'THREADS - INVOICE',
      `Invoice / Order ID: ${order.orderNumber}`,
      `Order date: ${new Date(order.createdAt).toISOString()}`,
      `Status: ${order.status.replaceAll('_', ' ')}`,
      `Customer: ${order.customer?.name || 'Customer'} | ${order.customer?.email || ''} | ${order.customer?.phone || ''}`,
      `Ship to: ${address.recipient || ''}, ${address.line1 || ''} ${address.line2 || ''}`,
      `${address.city || ''}, ${address.state || ''} ${address.postalCode || ''}, ${address.country || ''}`,
      `Payment: ${order.paymentMethod === 'razorpay' ? 'Razorpay' : order.paymentMethod === 'wallet' ? 'THREADS wallet' : 'Cash on Delivery'} | ${order.paymentStatus.replaceAll('_', ' ')}`,
      '',
      'ITEMS',
      ...order.items.map((item, index) => `${index + 1}. ${item.name}${item.size ? ` (${item.size})` : ''} x ${item.quantity} @ INR ${Number(item.unitPrice).toFixed(2)} = INR ${Number(item.total).toFixed(2)}`),
      '',
      `Subtotal: INR ${Number(order.subtotal).toFixed(2)}`,
      ...(Number(order.discount || 0) > 0 ? [`Coupon discount${order.couponCode ? ` (${order.couponCode})` : ''}: -INR ${Number(order.discount).toFixed(2)}`] : []),
      `Shipping: ${order.delivery ? `INR ${Number(order.delivery).toFixed(2)}` : 'Free'}`,
      `Tax: ${order.tax ? `INR ${Number(order.tax).toFixed(2)}` : 'None'}`,
      `TOTAL PAYABLE: INR ${Number(order.total).toFixed(2)}`,
    ];
    const pdf = invoicePdf(lines);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="invoice-${order.orderNumber}.pdf"`, 'Cache-Control': 'private, no-store' });
    res.send(pdf);
  } catch (error) { next(error); }
};

exports.cancelCustomerOrder = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found.' });
    const reason = String(req.body.reason || '').trim();
    if (reason.length > 500) return res.status(400).json({ message: 'Cancellation reason must be 500 characters or fewer.' });
    let existing = await Order.findOne({ _id: req.params.id, customer: req.user._id });
    if (!existing) return res.status(404).json({ message: 'Order not found.' });
    if (existing.status === 'cancelled') {
      if (existing.stockRestorationPending || existing.paymentStatus === 'refund_pending') {
        const recovered = await finishCancelledOrder(existing);
        return res.json({ order: recovered, message: 'Cancellation completed. Stock restoration and any refund were retried safely.' });
      }
      return res.json({ order: existing, message: 'This order was already cancelled.' });
    }
    let order;
    for (let attempt = 0; attempt < 3 && !order; attempt += 1) {
      if (!['payment_pending', 'processing'].includes(existing.status))
        return res.status(409).json({ message: 'This order can no longer be cancelled.' });
      const set = { status: 'cancelled', cancellationReason: reason, stockRestorationPending: true };
      if (existing.paymentStatus === 'pending') set.paymentStatus = 'failed';
      if (existing.paymentMethod === 'wallet' && existing.paymentStatus === 'paid') set.paymentStatus = 'refund_pending';
      order = await Order.findOneAndUpdate(
        { _id: existing._id, customer: req.user._id, status: existing.status, paymentStatus: existing.paymentStatus },
        {
          $set: set,
          $push: { history: {
            type: 'order_cancelled',
            status: 'cancelled',
            paymentStatus: set.paymentStatus || existing.paymentStatus,
            message: reason ? `Cancelled by customer: ${reason}` : 'Cancelled by customer.',
            actorId: req.user._id,
            actorRole: 'customer',
          } },
        },
        { new: true, runValidators: true }
      );
      if (!order) existing = await Order.findOne({ _id: req.params.id, customer: req.user._id });
      if (!existing) return res.status(404).json({ message: 'Order not found.' });
      if (!order && existing.status === 'cancelled') {
        if (existing.stockRestorationPending || existing.paymentStatus === 'refund_pending') {
          const recovered = await finishCancelledOrder(existing);
          return res.json({ order: recovered, message: 'Cancellation completed. Stock restoration and any refund were retried safely.' });
        }
        return res.json({ order: existing, message: 'This order was already cancelled.' });
      }
    }
    if (!order) return res.status(409).json({ message: 'The order changed during cancellation. Refresh and try again.' });
    const finished = await finishCancelledOrder(order);
    res.json({ order: finished, message: 'Order cancelled. Stock was restored and any captured payment will be refunded.' });
  } catch (error) { next(error); }
};

exports.createReturnRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.body.itemId))
      return res.status(400).json({ message: 'Choose a valid order item.' });
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.status !== 'delivered') return res.status(409).json({ message: 'Returns can be requested after an order is delivered.' });
    const item = order.items.id(req.body.itemId);
    if (!item) return res.status(404).json({ message: 'Order item not found.' });
    const quantity = Number(req.body.quantity);
    const reason = String(req.body.reason || '').trim();
    if (!Number.isInteger(quantity) || quantity < 1)
      return res.status(400).json({ message: 'Return quantity must be a whole number greater than zero.' });
    if (reason.length < 5 || reason.length > 500)
      return res.status(400).json({ message: 'Return reason must be from 5 to 500 characters.' });
    const reservedReturnQuantity = order.returnRequests
      .filter((request) => String(request.item) === String(item._id) && ['pending', 'accepted'].includes(request.status))
      .reduce((sum, request) => sum + request.quantity, 0);
    if (reservedReturnQuantity + quantity > item.quantity)
      return res.status(409).json({ message: 'Requested return quantity exceeds the quantity available for return.' });
    order.returnRequests.push({ item: item._id, productName: item.name, size: item.size, quantity, reason });
    order.history.push({ type: 'return_requested', status: order.status, paymentStatus: order.paymentStatus, message: `Return requested for ${item.name} x ${quantity}.`, actorId: req.user._id, actorRole: 'customer' });
    await order.save();
    res.status(201).json({ order, message: 'Return request submitted for review.' });
  } catch (error) { next(error); }
};

exports.getAdminReturnRequests = async (req, res, next) => {
  try {
    const status = ['pending', 'accepted', 'rejected'].includes(req.query.status) ? req.query.status : '';
    const orders = await Order.find(status
      ? { returnRequests: { $elemMatch: { status } } }
      : { 'returnRequests.0': { $exists: true } })
      .populate('customer', 'name email phone')
      .sort({ createdAt: -1, _id: -1 });
    const requests = orders.flatMap((order) => order.returnRequests
      .filter((request) => !status || request.status === status)
      .map((request) => ({ request, order })));
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    res.json({ requests: requests.slice((page - 1) * limit, page * limit), total: requests.length, page, pages: Math.ceil(requests.length / limit), limit });
  } catch (error) { next(error); }
};

exports.reviewReturnRequest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Return request not found.' });
    const decision = String(req.body.status || '');
    const adminNote = String(req.body.adminNote || '').trim();
    if (!['accepted', 'rejected'].includes(decision))
      return res.status(400).json({ message: 'Choose accept or reject for this return request.' });
    if (adminNote.length > 500) return res.status(400).json({ message: 'Admin note must be 500 characters or fewer.' });
    const order = await Order.findOne({ 'returnRequests._id': req.params.id }).populate('customer', 'name email phone');
    if (!order) return res.status(404).json({ message: 'Return request not found.' });
    const request = order.returnRequests.id(req.params.id);
    const item = order.items.id(request.item);
    if (!item) return res.status(409).json({ message: 'The order item is unavailable for review.' });
    if (request.status === 'pending') {
      const updated = await Order.updateOne(
        { _id: order._id, returnRequests: { $elemMatch: { _id: request._id, status: 'pending' } } },
        { $set: {
          'returnRequests.$.status': decision,
          'returnRequests.$.adminNote': adminNote,
          'returnRequests.$.reviewedAt': new Date(),
          'returnRequests.$.stockRestorationPending': decision === 'accepted',
          'returnRequests.$.refundStatus': decision === 'accepted' && (order.paymentMethod === 'cod' || order.paymentMethod === 'wallet' || (order.paymentMethod === 'razorpay' && order.paymentStatus === 'paid')) ? 'pending' : 'not_required',
        }, $push: { history: { type: 'return_reviewed', status: order.status, paymentStatus: order.paymentStatus, message: `Return request ${decision} by administrator.`, actorId: req.user._id, actorRole: 'admin' } } }
      );
      if (!updated.modifiedCount) return res.status(409).json({ message: 'This return request has already been reviewed.' });
    } else if (request.status === 'accepted' && decision === 'accepted' && order.paymentMethod === 'cod' && request.refundStatus === 'not_required') {
      await Order.updateOne(
        { _id: order._id, returnRequests: { $elemMatch: { _id: request._id, status: 'accepted', refundStatus: 'not_required' } } },
        { $set: { 'returnRequests.$.refundStatus': 'pending' } }
      );
      request.refundStatus = 'pending';
    } else if (request.status !== 'accepted' || decision !== 'accepted') {
      return res.status(409).json({ message: 'This return request has already been reviewed.' });
    }
    if (decision === 'accepted' && !request.stockRestoredAt) {
      await withTransaction(async (session) => {
        const fresh = await Order.findOne({ _id: order._id, returnRequests: { $elemMatch: { _id: request._id, status: 'accepted' } } }).session(session);
        const freshRequest = fresh?.returnRequests.id(request._id);
        if (!freshRequest || freshRequest.stockRestoredAt) return;
        const restored = await adjustStockOnce(item.product, request.quantity, `return:${request._id}`, true, session);
        if (!restored.product) throw Object.assign(new Error('The product record is unavailable; stock could not be returned.'), { status: 409 });
        await Order.updateOne(
          { _id: order._id, returnRequests: { $elemMatch: { _id: request._id, status: 'accepted', stockRestoredAt: { $exists: false } } } },
          {
            $set: { 'returnRequests.$.stockRestorationPending': false, 'returnRequests.$.stockRestoredAt': new Date() },
            $push: { history: { type: 'stock_restored', status: order.status, paymentStatus: order.paymentStatus, message: `Stock restored for returned item ${request.productName}.`, actorRole: 'system' } },
          },
          { session }
        );
      });
    }
    const refundDue = order.paymentMethod === 'cod' || order.paymentMethod === 'wallet' || (order.paymentMethod === 'razorpay' && order.paymentStatus === 'paid');
    if (decision === 'accepted' && refundDue) {
      await creditApprovedReturnToWallet(order._id, request._id, req.user._id);
    }
    const refreshed = await Order.findById(order._id);
    res.json({ request: refreshed.returnRequests.id(request._id), order: refreshed, message: decision === 'accepted' && refundDue ? 'Return approved and refund credited to the customer wallet.' : `Return request ${decision}.` });
  } catch (error) { next(error); }
};

exports.markManualReturnRefund = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Return request not found.' });
    const order = await Order.findOne({ 'returnRequests._id': req.params.id });
    if (!order) return res.status(404).json({ message: 'Return request not found.' });
    const request = order.returnRequests.id(req.params.id);
    if (request.status !== 'accepted') return res.status(409).json({ message: 'Accept the return before recording its refund.' });
    if (order.paymentMethod !== 'cod') return res.status(409).json({ message: 'Online refunds are processed through Razorpay.' });
    if (request.refundStatus === 'refunded') return res.json({ message: 'This refund was already recorded.', request, order });
    if (request.refundStatus !== 'pending') return res.status(409).json({ message: 'This return has no pending refund.' });
    const updated = await Order.updateOne(
      { _id: order._id, returnRequests: { $elemMatch: { _id: request._id, status: 'accepted', refundStatus: 'pending' } } },
      { $set: {
        'returnRequests.$.refundStatus': 'refunded',
        'returnRequests.$.refundMethod': 'manual',
        'returnRequests.$.refundProcessedAt': new Date(),
        }, $push: { history: { type: 'refund_processed', status: order.status, paymentStatus: order.paymentStatus, message: 'Manual COD return refund recorded.', actorId: req.user._id, actorRole: 'admin' } } }
    );
    if (!updated.modifiedCount) return res.status(409).json({ message: 'The refund status changed. Refresh and try again.' });
    const refreshed = await Order.findById(order._id);
    res.json({ message: 'Manual refund recorded.', order: refreshed, request: refreshed.returnRequests.id(request._id) });
  } catch (error) { next(error); }
};

exports.getAdminOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = {};
    const status = String(req.query.status || '');
    if (['payment_pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].includes(status)) filter.status = status;
    const search = String(req.query.search || '').trim().slice(0, 100);
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(escaped, 'i');
      const customers = await User.find({ $or: [{ name: pattern }, { email: pattern }, { phone: pattern }] }).select('_id').limit(500);
      filter.$or = [
        { orderNumber: pattern },
        { 'items.name': pattern },
        { customer: { $in: customers.map((customer) => customer._id) } },
        ...(mongoose.isValidObjectId(search) ? [{ _id: search }, { customer: search }] : []),
      ];
    }
    const sortOptions = {
      newest: { createdAt: -1, _id: -1 },
      oldest: { createdAt: 1, _id: 1 },
      'total-high': { total: -1, createdAt: -1, _id: -1 },
      'total-low': { total: 1, createdAt: -1, _id: -1 },
    };
    const sort = sortOptions[req.query.sort] || sortOptions.newest;
    const [orders, total] = await Promise.all([
      Order.find(filter).populate('customer', 'name email phone').sort(sort).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, total, page, pages: Math.ceil(total / limit), limit });
  } catch (error) { next(error); }
};

exports.updateAdminOrder = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found.' });
    const status = String(req.body.status || '');
    if (!['payment_pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].includes(status))
      return res.status(400).json({ message: 'Choose a valid order status.' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.status === 'cancelled' && status !== 'cancelled')
      return res.status(409).json({ message: 'Cancelled orders cannot be reopened.' });
    const nextStatuses = { payment_pending: ['payment_pending', 'cancelled'], processing: ['processing', 'shipped', 'cancelled'], shipped: ['shipped', 'out_for_delivery'], out_for_delivery: ['out_for_delivery', 'delivered'], delivered: ['delivered'], cancelled: ['cancelled'] };
    if (!nextStatuses[order.status]?.includes(status))
      return res.status(409).json({ message: 'That status change is not allowed for this order.' });
    if (status === 'cancelled') {
      let cancelled = order;
      if (order.status === 'payment_pending') {
        cancelled = await Order.findOneAndUpdate(
          { _id: order._id, status: 'payment_pending', paymentStatus: 'pending' },
          { $set: { status: 'cancelled', paymentStatus: 'failed', stockRestorationPending: true }, $push: { history: { type: 'order_cancelled', status: 'cancelled', paymentStatus: 'failed', message: 'Cancelled by administrator.', actorId: req.user._id, actorRole: 'admin' } } },
          { new: true }
        );
        if (!cancelled) {
          cancelled = await Order.findOne({ _id: order._id, status: 'cancelled', stockRestorationPending: true });
          if (!cancelled) return res.status(409).json({ message: 'This payment order has already changed.' });
        }
      } else if (order.status === 'processing') {
        cancelled = await Order.findOneAndUpdate(
          { _id: order._id, status: 'processing' },
          { $set: { status: 'cancelled', paymentStatus: order.paymentMethod === 'wallet' && order.paymentStatus === 'paid' ? 'refund_pending' : order.paymentStatus, stockRestorationPending: true }, $push: { history: { type: 'order_cancelled', status: 'cancelled', paymentStatus: order.paymentMethod === 'wallet' && order.paymentStatus === 'paid' ? 'refund_pending' : order.paymentStatus, message: 'Cancelled by administrator.', actorId: req.user._id, actorRole: 'admin' } } },
          { new: true }
        );
        if (!cancelled) {
          cancelled = await Order.findOne({ _id: order._id, status: 'cancelled', stockRestorationPending: true });
          if (!cancelled) return res.status(409).json({ message: 'This order has already changed. Refresh and try again.' });
        }
      } else if (order.status !== 'cancelled' || (!order.stockRestorationPending && order.paymentStatus !== 'refund_pending')) {
        return res.json({ order, message: 'Order status is unchanged.' });
      }
      const finished = await finishCancelledOrder(cancelled);
      const refundMessage = ['paid', 'refund_pending', 'refunded'].includes(finished?.paymentStatus)
        ? ` Payment status: ${finished.paymentStatus.replace('_', ' ')}.`
        : '';
      return res.json({ order: finished, message: `Order cancelled and stock restored.${refundMessage}` });
    }
    if (status === order.status) return res.json({ order, message: 'Order status is unchanged.' });
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      {
        $set: { status },
        $push: { history: { type: 'status_changed', status, paymentStatus: order.paymentStatus, message: `Status changed from ${order.status} to ${status}.`, actorId: req.user._id, actorRole: 'admin' } },
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: 'This order has already changed. Refresh and try again.' });
    res.json({ order: updated, message: 'Order status updated.' });
  } catch (error) { next(error); }
};
