const crypto = require('crypto');

const keyId = () => String(process.env.RAZORPAY_KEY_ID || '').trim();
const keySecret = () => String(process.env.RAZORPAY_KEY_SECRET || '').trim();
const isConfigured = () => Boolean(keyId() && keySecret());

async function razorpayRequest(path, { method = 'GET', body, headers = {} } = {}) {
  if (!isConfigured()) throw Object.assign(new Error('Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env.'), { status: 503 });
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId()}:${keySecret()}`).toString('base64')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw Object.assign(new Error('Could not reach Razorpay. Try again in a moment.'), { status: 502 });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.error?.description === 'string' ? data.error.description : 'Razorpay could not process this request.';
    const code = typeof data.error?.code === 'string' ? data.error.code : '';
    const reason = typeof data.error?.reason === 'string' ? data.error.reason : '';
    const details = [code, reason].filter(Boolean).join(' / ');
    throw Object.assign(new Error(details ? `${message} (${details}; HTTP ${response.status})` : `${message} (HTTP ${response.status})`), {
      status: 502,
      razorpayStatus: response.status,
      razorpayCode: code,
      razorpayReason: reason,
    });
  }
  return data;
}

function safeSignatureEqual(expectedHex, suppliedHex) {
  if (!/^[a-f0-9]{64}$/i.test(String(suppliedHex || ''))) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const supplied = Buffer.from(suppliedHex, 'hex');
  return expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
}

function verifyCheckoutSignature(orderId, paymentId, signature) {
  if (!keySecret() || !orderId || !paymentId) return false;
  const expected = crypto.createHmac('sha256', keySecret()).update(`${orderId}|${paymentId}`).digest('hex');
  return safeSignatureEqual(expected, signature);
}

function verifyWebhookSignature(rawBody, signature) {
  const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!secret || !rawBody) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeSignatureEqual(expected, signature);
}

module.exports = { keyId, isConfigured, razorpayRequest, verifyCheckoutSignature, verifyWebhookSignature };
