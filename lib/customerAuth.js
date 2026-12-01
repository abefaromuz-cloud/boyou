const crypto = require('crypto');
const { readJSON, writeJSON } = require('./store');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const check = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
}

function getCustomers() { return readJSON('customers', []); }
function saveCustomers(list) { writeJSON('customers', list); }

function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

function register(phone, password, name) {
  phone = normalizePhone(phone);
  const customers = getCustomers();
  if (customers.find((c) => c.phone === phone)) {
    throw new Error('Клиент с таким телефоном уже зарегистрирован');
  }
  const id = customers.length ? Math.max(...customers.map((c) => c.id)) + 1 : 1;
  const customer = {
    id, phone, name: name || '', email: '',
    passwordHash: hashPassword(password),
    favorites: [], addresses: [],
    createdAt: new Date().toISOString(),
  };
  customers.push(customer);
  saveCustomers(customers);
  return customer;
}

function login(phone, password) {
  phone = normalizePhone(phone);
  const customers = getCustomers();
  const customer = customers.find((c) => c.phone === phone);
  if (!customer || !verifyPassword(password, customer.passwordHash)) {
    throw new Error('Неверный телефон или пароль');
  }
  return customer;
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function createSession(customerId) {
  const sessions = readJSON('customer_sessions', {});
  const token = crypto.randomBytes(32).toString('hex');
  sessions[token] = { customerId, expiresAt: Date.now() + SESSION_TTL_MS };
  writeJSON('customer_sessions', sessions);
  return token;
}

function getCustomerBySession(token) {
  if (!token) return null;
  const sessions = readJSON('customer_sessions', {});
  const s = sessions[token];
  if (!s || Date.now() > s.expiresAt) return null;
  const customers = getCustomers();
  return customers.find((c) => c.id === s.customerId) || null;
}

function destroySession(token) {
  const sessions = readJSON('customer_sessions', {});
  delete sessions[token];
  writeJSON('customer_sessions', sessions);
}

function publicCustomer(c) {
  if (!c) return null;
  const { passwordHash, ...rest } = c;
  return rest;
}

module.exports = {
  getCustomers, saveCustomers, register, login,
  createSession, getCustomerBySession, destroySession,
  publicCustomer, normalizePhone, hashPassword, verifyPassword,
};
