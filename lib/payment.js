// Minimal YooKassa (yookassa.ru) REST integration using only Node's built-in https module.
// Docs: https://yookassa.ru/developers/api
//
// To go live:
//   1. Register a shop at yookassa.ru, get your shopId and secretKey (test or live mode).
//   2. Put them in .env as YOOKASSA_SHOP_ID and YOOKASSA_SECRET_KEY.
//   3. Point the shop's webhook (in the YooKassa dashboard) at:
//        https://your-domain.com/api/payment/webhook
//
// If no keys are configured, the app runs in DEMO mode: "online" payments are
// marked paid immediately so you can test the full checkout flow without a
// real merchant account.

const https = require('https');
const crypto = require('crypto');

const SHOP_ID = process.env.YOOKASSA_SHOP_ID || '';
const SECRET_KEY = process.env.YOOKASSA_SECRET_KEY || '';
const DEMO_MODE = !SHOP_ID || !SECRET_KEY;

function request(pathName, method, bodyObj, idempotenceKey) {
  return new Promise((resolve, reject) => {
    const body = bodyObj ? JSON.stringify(bodyObj) : null;
    const auth = Buffer.from(`${SHOP_ID}:${SECRET_KEY}`).toString('base64');
    const req = https.request({
      hostname: 'api.yookassa.ru',
      path: pathName,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`,
        'Idempotence-Key': idempotenceKey || crypto.randomUUID(),
        ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}),
      },
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(parsed);
          else reject(new Error(`YooKassa ${res.statusCode}: ${JSON.stringify(parsed)}`));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// Creates a payment and returns { paymentId, confirmationUrl, demo }
async function createPayment({ orderId, amountRub, description, returnUrl }) {
  if (DEMO_MODE) {
    // No real gateway configured — simulate an instantly-confirmed demo payment.
    return {
      paymentId: 'demo_' + orderId,
      confirmationUrl: returnUrl + (returnUrl.includes('?') ? '&' : '?') + 'demo_paid=1&order=' + orderId,
      demo: true,
    };
  }
  const resp = await request('/v3/payments', 'POST', {
    amount: { value: amountRub.toFixed(2), currency: 'RUB' },
    capture: true,
    confirmation: { type: 'redirect', return_url: returnUrl },
    description: description || `Заказ №${orderId}`,
    metadata: { orderId: String(orderId) },
  });
  return {
    paymentId: resp.id,
    confirmationUrl: resp.confirmation && resp.confirmation.confirmation_url,
    demo: false,
  };
}

async function getPaymentStatus(paymentId) {
  if (DEMO_MODE || String(paymentId).startsWith('demo_')) {
    return { status: 'succeeded', demo: true };
  }
  const resp = await request(`/v3/payments/${paymentId}`, 'GET');
  return { status: resp.status, demo: false };
}

module.exports = { createPayment, getPaymentStatus, DEMO_MODE };
