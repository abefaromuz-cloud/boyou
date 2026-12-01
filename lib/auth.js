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

const ROLES = ['admin', 'manager', 'warehouse', 'accountant'];
const ROLE_LABELS = { admin: 'Директор', manager: 'Менеджер', warehouse: 'Склад', accountant: 'Бухгалтер' };

function getUsers() { return readJSON('admin_users', []); }
function saveUsers(list) { writeJSON('admin_users', list); }

function ensureAdminSeeded(defaultPassword) {
  const users = getUsers();
  if (!users.length) {
    users.push({
      id: 1, name: 'Директор', email: 'admin@boyou.ru',
      passwordHash: hashPassword(defaultPassword), role: 'admin',
      createdAt: new Date().toISOString(),
    });
    saveUsers(users);
    console.log('[auth] Default admin user seeded (admin@boyou.ru).');
  }
}

function findUserByEmail(email) {
  return getUsers().find((u) => u.email.toLowerCase() === String(email || '').toLowerCase());
}

function loginUser(email, password) {
  const users = getUsers();
  const user = email ? findUserByEmail(email) : users.find((u) => u.role === 'admin');
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new Error('Неверный email или пароль');
  }
  return user;
}

function publicUser(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return rest;
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function createSession(userId) {
  const sessions = readJSON('sessions', {});
  const token = crypto.randomBytes(32).toString('hex');
  sessions[token] = { userId, createdAt: Date.now(), expiresAt: Date.now() + SESSION_TTL_MS };
  writeJSON('sessions', sessions);
  return token;
}

function getSessionUser(token) {
  if (!token) return null;
  const sessions = readJSON('sessions', {});
  const s = sessions[token];
  if (!s) return null;
  if (Date.now() > s.expiresAt) { delete sessions[token]; writeJSON('sessions', sessions); return null; }
  return getUsers().find((u) => u.id === s.userId) || null;
}

function validateSession(token) {
  return !!getSessionUser(token);
}

function destroySession(token) {
  const sessions = readJSON('sessions', {});
  delete sessions[token];
  writeJSON('sessions', sessions);
}

module.exports = {
  hashPassword, verifyPassword,
  ROLES, ROLE_LABELS,
  getUsers, saveUsers, ensureAdminSeeded, findUserByEmail, loginUser, publicUser,
  createSession, getSessionUser, validateSession, destroySession,
};
