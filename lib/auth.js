const crypto=require('crypto');const store=require('./store');
function hash(p){return crypto.createHash('sha256').update(String(p)).digest('hex')}
/* Новые пароли хранятся с солью (scrypt, формат s1$соль$хеш); старый sha256 без соли по-прежнему принимается при входе */
function hashNew(p){const s=crypto.randomBytes(16).toString('hex');return 's1$'+s+'$'+crypto.scryptSync(String(p),s,32).toString('hex')}
function verify(stored,p){if(typeof stored!=='string')return false;if(stored.indexOf('s1$')===0){const parts=stored.split('$');const x=crypto.scryptSync(String(p),parts[1],32),y=Buffer.from(parts[2]||'','hex');return x.length===y.length&&crypto.timingSafeEqual(x,y)}return stored===hash(p)}
function login(email,password){const db=store.read();const a=db.admin;if(a.email!==email||!verify(a.passwordHash,password))return null;const token=crypto.randomBytes(24).toString('hex');db.sessions[token]={email:a.email,role:a.role,at:Date.now()};store.write(db);return token}
function user(token){const db=store.read();return db.sessions[token]||null}
function logout(token){const db=store.read();delete db.sessions[token];store.write(db)}
function requireAdmin(req){const h=req.headers.authorization||'';const token=h.startsWith('Bearer ')?h.slice(7):'';return user(token)}
module.exports={hash,hashNew,verify,login,user,logout,requireAdmin};
/* Черновой китайский перевод каталога (см. lib/i18n-seed.js) */
try{require('./i18n-seed')}catch(e){console.error('i18n-seed.js:',e.message)}
/* PDF-документы товаров (см. lib/docs.js) */
try{require('./docs')}catch(e){console.error('docs.js:',e.message)}
/* Уведомления о заказах в Telegram (см. lib/notify.js) */
try{require('./notify')}catch(e){console.error('notify.js:',e.message)}
/* Заявки на коммерческое предложение (см. lib/quotes.js) */
try{require('./quotes')}catch(e){console.error('quotes.js:',e.message)}
/* Смена пароля администратора (см. lib/adminpass.js) */
try{require('./adminpass')}catch(e){console.error('adminpass.js:',e.message)}
/* Редактируемые блоки главной страницы (см. lib/home.js) */
try{require('./home')}catch(e){console.error('home.js:',e.message)}
/* Китайский перевод шапки и подвала (см. lib/layoutzh.js) */
try{require('./layoutzh')}catch(e){console.error('layoutzh.js:',e.message)}
/* SEO: robots.txt, sitemap.xml, теги страниц (см. lib/seo.js) */
try{require('./seo')}catch(e){console.error('seo.js:',e.message)}
/* Порядок категорий (см. lib/catorder.js) */
try{require('./catorder')}catch(e){console.error('catorder.js:',e.message)}
/* Китайский перевод страниц сайта (см. lib/pageszh.js) */
try{require('./pageszh')}catch(e){console.error('pageszh.js:',e.message)}
/* Цена с НДС для показа (см. lib/vat.js) */
try{require('./vat')}catch(e){console.error('vat.js:',e.message)}
