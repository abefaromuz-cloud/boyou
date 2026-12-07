const crypto=require('crypto');const store=require('./store');
function hash(p){return crypto.createHash('sha256').update(String(p)).digest('hex')}
function login(email,password){const db=store.read();const a=db.admin;if(a.email!==email||a.passwordHash!==hash(password))return null;const token=crypto.randomBytes(24).toString('hex');db.sessions[token]={email:a.email,role:a.role,at:Date.now()};store.write(db);return token}
function user(token){const db=store.read();return db.sessions[token]||null}
function logout(token){const db=store.read();delete db.sessions[token];store.write(db)}
function requireAdmin(req){const h=req.headers.authorization||'';const token=h.startsWith('Bearer ')?h.slice(7):'';return user(token)}
module.exports={hash,login,user,logout,requireAdmin};
/* Черновой китайский перевод каталога (см. lib/i18n-seed.js) */
try{require('./i18n-seed')}catch(e){console.error('i18n-seed.js:',e.message)}
/* PDF-документы товаров (см. lib/docs.js) */
try{require('./docs')}catch(e){console.error('docs.js:',e.message)}
/* Уведомления о заказах в Telegram (см. lib/notify.js) */
try{require('./notify')}catch(e){console.error('notify.js:',e.message)}
/* Заявки на коммерческое предложение (см. lib/quotes.js) */
try{require('./quotes')}catch(e){console.error('quotes.js:',e.message)}
