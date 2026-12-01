require('./lib/dotenv-lite')(); // tiny local .env loader — no npm dependency needed

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const { readJSON, writeJSON } = require('./lib/store');
const auth = require('./lib/auth');
const custAuth = require('./lib/customerAuth');
const { getDiscounts, computeLineTotal } = require('./lib/discounts');
const payment = require('./lib/payment');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
// Both persistent stores live under ./data so a SINGLE Railway volume mounted at
// /app/data covers everything (Railway currently allows only one volume per service).
const UPLOADS_SEED_DIR = path.join(__dirname, 'uploads'); // git-committed starter photos
const UPLOADS_DIR = path.join(__dirname, 'data', 'uploads'); // persists on the volume
const ADMIN_DEFAULT_PASSWORD = process.env.ADMIN_PASSWORD || 'boyou2025';

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
// First boot on a fresh volume: copy the seed photos in so the catalog isn't empty.
// Safe to re-run — only copies files that don't already exist at the destination,
// EXCEPT uploads/brand/ (logo, brand banner) which are exclusively managed via git
// (never uploaded through the live admin panel), so those always sync to the latest
// committed version on every boot instead of getting stuck on the first-seeded copy.
if (fs.existsSync(UPLOADS_SEED_DIR)) {
  (function copySeedUploads(srcDir, destDir, alwaysOverwrite) {
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      const srcPath = path.join(srcDir, entry.name);
      const destPath = path.join(destDir, entry.name);
      const isBrandDir = entry.isDirectory() && entry.name === 'brand';
      if (entry.isDirectory()) {
        fs.mkdirSync(destPath, { recursive: true });
        copySeedUploads(srcPath, destPath, alwaysOverwrite || isBrandDir);
      } else if (alwaysOverwrite || !fs.existsSync(destPath)) {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  })(UPLOADS_SEED_DIR, UPLOADS_DIR, false);
}
// Same shadowing issue applies to the real product catalog (data/products.json is
// committed to git, but a freshly-mounted empty volume at /app/data hides it).
// Keep a copy outside the volume path and seed it in on first boot only.
const PRODUCTS_SEED_FILE = path.join(__dirname, 'seed', 'products.json');
const PRODUCTS_LIVE_FILE = path.join(__dirname, 'data', 'products.json');
function isEmptyProductsFile(file) {
  if (!fs.existsSync(file)) return true;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return !Array.isArray(parsed) || parsed.length === 0;
  } catch (e) {
    return true;
  }
}
if (fs.existsSync(PRODUCTS_SEED_FILE) && isEmptyProductsFile(PRODUCTS_LIVE_FILE)) {
  fs.mkdirSync(path.dirname(PRODUCTS_LIVE_FILE), { recursive: true });
  fs.copyFileSync(PRODUCTS_SEED_FILE, PRODUCTS_LIVE_FILE);
}
auth.ensureAdminSeeded(ADMIN_DEFAULT_PASSWORD);

// ---------- tiny helpers ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Access-Control-Allow-Origin': '*', ...headers });
  res.end(body);
}

function sendJSON(res, status, obj) {
  send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8' });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 25 * 1024 * 1024) { // 25MB cap (covers a base64 photo)
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      data.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(data)));
    req.on('error', reject);
  });
}

async function readJSONBody(req) {
  const buf = await readBody(req);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch (e) { return {}; }
}

function serveStatic(req, res, rootDir, urlPath) {
  let filePath = path.join(rootDir, decodeURIComponent(urlPath));
  if (!filePath.startsWith(rootDir)) { send(res, 403, 'Forbidden'); return; }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { send(res, 404, 'Not found'); return; }
    const ext = path.extname(filePath).toLowerCase();
    send(res, 200, data, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  });
}

function requireAdmin(req) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  return auth.validateSession(token);
}
function currentUser(req) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  return auth.getSessionUser(token);
}

function saveBase64Image(dataUrl, prefix) {
  const match = /^data:(image\/\w+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const ext = match[1] === 'image/png' ? '.png' : '.jpg';
  const buf = Buffer.from(match[2], 'base64');
  const filename = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
  return '/uploads/' + filename;
}

function saveBase64Pdf(dataUrl, prefix) {
  const match = /^data:application\/pdf;base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const buf = Buffer.from(match[1], 'base64');
  const filename = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.pdf`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
  return '/uploads/' + filename;
}

// ---------- data access ----------
function computeExpiryDate(manufactureDate, shelfLifeMonths) {
  if (!manufactureDate || !shelfLifeMonths) return '';
  const d = new Date(manufactureDate);
  if (isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + Number(shelfLifeMonths));
  return d.toISOString().slice(0, 10);
}

function normalizeProduct(p) {
  const manufactureDate = p.manufactureDate || '';
  const shelfLifeMonths = p.shelfLifeMonths ? Number(p.shelfLifeMonths) : null;
  const expiryDate = computeExpiryDate(manufactureDate, shelfLifeMonths);
  return {
    id: p.id,
    category: p.category || 'Без категории',
    subcategory: p.subcategory || '',
    name: p.name || '',
    spec: p.spec || '',
    description: p.description || '',
    brand: p.brand || 'BOYOU',
    sku: p.sku || ('BY-' + String(p.id).padStart(3, '0')),
    barcode: p.barcode || '',
    cash: Number(p.cash) || 0,
    oldPrice: p.oldPrice ? Number(p.oldPrice) : null,
    vat: Number(p.vat) || 0,
    stock: Number(p.stock) || 0,
    reserved: Number(p.reserved) || 0,
    minStock: p.minStock !== undefined ? Number(p.minStock) : 5,
    featured: !!p.featured,
    isNew: !!p.isNew,
    published: p.published !== undefined ? !!p.published : true,
    weight: p.weight || '',
    dimensions: p.dimensions || '',
    metaTitle: p.metaTitle || '',
    metaDescription: p.metaDescription || '',
    metaKeywords: p.metaKeywords || '',
    characteristics: Array.isArray(p.characteristics) ? p.characteristics : [],
    images: Array.isArray(p.images) && p.images.length ? p.images : (p.img ? [p.img] : []),
    video: p.video || '',
    documents: Array.isArray(p.documents) ? p.documents : [],
    img: (Array.isArray(p.images) && p.images.length) ? p.images[0] : (p.img || ''),
    manufactureDate, shelfLifeMonths, expiryDate,
  };
}
function getProducts() { return readJSON('products', []).map(normalizeProduct); }
function saveProducts(list) { writeJSON('products', list.map(normalizeProduct)); }
function getOrders() { return readJSON('orders', []); }
function saveOrders(list) { writeJSON('orders', list); }
function saveDiscounts(list) { writeJSON('discounts', list); }
function getPages() { return readJSON('pages', DEFAULT_PAGES); }
function getBanners() { return readJSON('banners', DEFAULT_BANNERS); }
function saveBanners(list) { writeJSON('banners', list); }
function getSiteSettings() {
  return readJSON('site_settings', {
    metaTitle: 'BOYOU 博友 — магазин',
    metaDescription: 'Официальный интернет-магазин BOYOU 博友. Автогерметики, клеи, праймеры, активаторы и инструменты для вклейки автомобильных стёкол. Доставка по всей России, опт и розница.',
    metaKeywords: 'BOYOU, автогерметик, полиуретановый клей, вклейка автостекла, праймер, активатор, инструменты для вклейки стёкол',
  });
}
function saveSiteSettings(s) { writeJSON('site_settings', s); }
function getCategoryMeta() { return readJSON('category_meta', {}); }
function saveCategoryMeta(m) { writeJSON('category_meta', m); }
function getCompanyRequisites() {
  return readJSON('company_requisites', {
    name: 'ООО «Бою Автогерметик»',
    inn: 'ЗАПОЛНИТЕ',
    kpp: 'ЗАПОЛНИТЕ',
    legalAddress: 'ЗАПОЛНИТЕ',
    actualAddress: 'ЗАПОЛНИТЕ',
    phone: '+7 (993) 108-06-11',
    email: 'ЗАПОЛНИТЕ',
    bankName: 'ЗАПОЛНИТЕ',
    bankAccount: 'ЗАПОЛНИТЕ',
    bankBik: 'ЗАПОЛНИТЕ',
    bankCorrAccount: 'ЗАПОЛНИТЕ',
    directorName: 'ЗАПОЛНИТЕ',
    accountantName: 'ЗАПОЛНИТЕ',
  });
}
function saveCompanyRequisites(r) { writeJSON('company_requisites', r); }

function getCompanyStats() {
  return readJSON('company_stats', {
    yearsOnMarket: '10+',
    countriesCount: '50+',
    clientsCount: '5000+',
    // productsCount intentionally not stored here — always computed live from the real catalog
  });
}
function saveCompanyStats(s) { writeJSON('company_stats', s); }

function getCertificates() { return readJSON('certificates', []); }
function saveCertificates(list) { writeJSON('certificates', list); }

function getFaq() {
  return readJSON('faq', [
    { id: 1, question: 'Какие типы герметиков вы производите?', answer: 'Заполните реальный ответ в админке.' },
    { id: 2, question: 'Какой срок годности у герметиков?', answer: 'Заполните реальный ответ в админке.' },
  ]);
}
function saveFaq(list) { writeJSON('faq', list); }

function getPosts(section) { return readJSON('posts_' + section, []); }
function savePosts(section, list) { writeJSON('posts_' + section, list); }

function getDocuments() { return readJSON('documents', []); }
function saveDocuments(list) { writeJSON('documents', list); }

function getGalleryPhotos() { return readJSON('gallery', []); }
function saveGalleryPhotos(list) { writeJSON('gallery', list); }

function getVideos() { return readJSON('videos', []); }
function saveVideos(list) { writeJSON('videos', list); }

function getTestimonials() { return readJSON('testimonials', []); }
function saveTestimonials(list) { writeJSON('testimonials', list); }
function logSearch(query) {
  if (!query || query.trim().length < 2) return;
  const q = query.trim().toLowerCase();
  const searches = readJSON('searches', {});
  searches[q] = (searches[q] || 0) + 1;
  writeJSON('searches', searches);
}
function getPopularSearches(limit) {
  const searches = readJSON('searches', {});
  return Object.entries(searches).sort((a, b) => b[1] - a[1]).slice(0, limit || 5).map(([q]) => q);
}
function savePages(list) { writeJSON('pages', list); }

function getEvents() { return readJSON('events', []); }
function logEvent(type, text, productId, orderId) {
  const events = getEvents();
  events.push({ id: events.length ? Math.max(...events.map(e=>e.id))+1 : 1, type, text, productId: productId || null, orderId: orderId || null, at: new Date().toISOString() });
  writeJSON('events', events.slice(-500));
}

function getBrands() { return readJSON('brands', [{ id: 1, name: 'BOYOU', logo: '', description: 'Собственный бренд компании.' }]); }
function saveBrands(list) { writeJSON('brands', list); }
function getReviews() { return readJSON('reviews', []); }
function saveReviews(list) { writeJSON('reviews', list); }
function getExpenses() { return readJSON('expenses', []); }
function saveExpenses(list) { writeJSON('expenses', list); }
const DEFAULT_ATTRIBUTE_TEMPLATES = [
  { id: 1, name: 'Тип продукта' },
  { id: 2, name: 'Запах' },
  { id: 3, name: 'Объём' },
  { id: 4, name: 'Время схватывания' },
  { id: 5, name: 'Полное отверждение' },
  { id: 6, name: 'Цвет' },
  { id: 7, name: 'Применение' },
  { id: 8, name: 'Прочность на сдвиг' },
  { id: 9, name: 'Температурная стойкость' },
  { id: 10, name: 'Страна производства' },
  { id: 11, name: 'Гарантия' },
];
function getAttributeTemplates() { return readJSON('attribute_templates', DEFAULT_ATTRIBUTE_TEMPLATES); }
function saveAttributeTemplates(list) { writeJSON('attribute_templates', list); }

function nextId(list) {
  return list.length ? Math.max(...list.map((x) => x.id)) + 1 : 1;
}
function fmtNum(n) {
  return Number(n || 0).toLocaleString('ru-RU');
}

// ---------- request handler ----------

// ---------- Editable right-side promo cards ----------
const DEFAULT_PROMO_CARDS = [
  {
    id: 1,
    title: "Готовые комплекты",
    text: "Всё необходимое в одном наборе со скидкой",
    buttonText: "Смотреть комплекты",
    buttonUrl: "#grid",
    image: "/uploads/promo/kits.jpg",
    style: "kits",
    active: true
  },
  {
    id: 2,
    title: "Для профессионалов и бизнеса",
    text: "Особые условия для СТО, служб доставки и оптовых клиентов",
    buttonText: "Стать партнёром",
    buttonUrl: "tel:+79931080611",
    image: "/uploads/promo/partners.jpg",
    style: "partners",
    active: true
  },
  {
    id: 3,
    title: "Техническая поддержка",
    text: "Поможем с подбором материалов и решением любых вопросов",
    buttonText: "Связаться с нами",
    buttonUrl: "tel:+79931080611",
    image: "",
    style: "support",
    active: true
  }
];

function getPromoCards() {
  return readJSON("promo_cards", DEFAULT_PROMO_CARDS);
}

function savePromoCards(list) {
  writeJSON("promo_cards", list);
}

const LOREM = 'Это временный текст-заполнитель (lorem ipsum на русский лад) — замените его на реальное описание, когда будете готовы. Компания BOYOU (博友) специализируется на профессиональных материалах для замены и ремонта автомобильных стёкол: герметики, праймеры, активаторы, инструменты и расходные материалы. Мы работаем как с частными мастерами, так и с сервисными центрами и оптовыми покупателями по всей России.';

const DEFAULT_PAGES = [
  { slug: 'about', title: 'О компании', image: '/uploads/001.jpg',
    body: `<p>${LOREM}</p><p>Мы поставляем оригинальную продукцию напрямую от производителя, поддерживаем собственный склад и обеспечиваем быструю доставку по всей России. Текст на этой странице — временный, отредактируйте его в панели администратора в любой момент.</p>` },
  { slug: 'production', title: 'Производство', image: '/uploads/042.jpg',
    body: `<p>${LOREM}</p><p>Здесь можно рассказать о производственных мощностях, контроле качества на каждом этапе и технологиях, которые использует BOYOU. Замените этот текст и фото на реальные материалы о производстве.</p>` },
  { slug: 'certificates', title: 'Сертификаты', image: '/uploads/018.jpg',
    body: `<p>${LOREM}</p><p>На этой странице разместите сканы сертификатов соответствия, деклараций и other разрешительных документов на продукцию. Пока здесь временное фото и текст.</p>` },
  { slug: 'news', title: 'Новости', image: '/uploads/030.jpg',
    body: `<p>${LOREM}</p><p><b>Заголовок новости 1.</b> Краткий текст новости — замените на реальные события компании.</p><p><b>Заголовок новости 2.</b> Ещё один пример новостной записи для наполнения раздела.</p>` },
  { slug: 'blog', title: 'Блог', image: '/uploads/070.jpg',
    body: `<p>${LOREM}</p><p><b>Как выбрать герметик для автостекла.</b> Пример статьи блога — замените на полезные материалы для ваших клиентов.</p>` },
  { slug: 'partners', title: 'Партнёрам', image: '/uploads/promo/partners.jpg',
    body: `<p>${LOREM}</p><p>Опишите здесь условия партнёрской программы: оптовые цены, персональные скидки, поддержку для СТО и дилеров. Заявки на партнёрство можно принимать через контактную форму или по телефону.</p>` },
  { slug: 'delivery', title: 'Доставка и оплата', image: '/uploads/077.jpg',
    body: `<p>${LOREM}</p><p>Опишите здесь способы доставки (СДЭК, Boxberry, курьером, самовывоз) и способы оплаты (онлайн картой, наличными, для юрлиц по счёту). Пока текст временный.</p>` },
  { slug: 'contacts', title: 'Контакты', image: '/uploads/promo/kits.jpg',
    body: `<p>${LOREM}</p><p><b>Телефон:</b> <a href="tel:+79931080611">+7 (993) 108-06-11</a><br><b>Директор</b></p><p>Добавьте здесь адрес склада/офиса, карту проезда и режим работы.</p>` },
];

const DEFAULT_BANNERS = [
  {
    id: 1, active: true, order: 1,
    image: '/uploads/banners/hero-1.jpg',
    title: 'Официальное представительство<br><b>BOYOU（博友）</b> в России',
    lead: 'Полный ассортимент материалов, инструментов и оборудования для профессиональной замены и ремонта автомобильных стёкол.',
    stats: ['Более 1000<br>товаров в наличии', 'Оригинальная<br>продукция', 'Собственный<br>склад в России', 'Быстрая доставка<br>по всей России'],
    ctas: [
      { label: 'Перейти в каталог →', url: '#grid', style: 'primary' },
      { label: 'Стать партнёром →', url: 'tel:+79931080611', style: 'gold' },
    ],
  },
  {
    id: 2, active: true, order: 2,
    image: '/uploads/banners/hero-2.jpg',
    title: 'Профессиональные<br>автогерметики <b>BOYOU</b>',
    lead: 'Надёжная защита и герметизация в любых условиях эксплуатации — полиуретановые, силиконовые и MS Polymer составы.',
    stats: [],
    ctas: [
      { label: 'Перейти в каталог →', url: '#grid', style: 'primary' },
    ],
  },
];

// ---------- request handler ----------
const server = http.createServer(async (req, res) => {

  const parsed = new URL(req.url, `http://${req.headers.host}`);
  const p = parsed.pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    send(res, 204, '', {
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
    return;
  }

  try {
    // ---- static assets ----
    if (p.startsWith('/uploads/')) return serveStatic(req, res, UPLOADS_DIR, p.replace('/uploads', ''));
    if (!p.startsWith('/api/')) {
      const urlPath = p === '/' ? '/index.html' : p;
      return serveStatic(req, res, PUBLIC_DIR, urlPath);
    }

    // ================= PUBLIC API =================

    if (p === '/api/products' && method === 'GET') {
      const reviews = getReviews().filter(r => r.status === 'approved');
      const products = getProducts().filter(pp => pp.published).map(pp => {
        const prodReviews = reviews.filter(r => r.productId === pp.id);
        const reviewCount = prodReviews.length;
        const reviewAvg = reviewCount ? prodReviews.reduce((s, r) => s + r.rating, 0) / reviewCount : null;
        return { ...pp, reviewAvg, reviewCount };
      });
      return sendJSON(res, 200, products);
    }

    if (p.match(/^\/api\/products\/\d+$/) && method === 'GET') {
      const id = Number(p.split('/')[3]);
      const product = getProducts().find(pp => pp.id === id && pp.published);
      if (!product) return sendJSON(res, 404, { error: 'not found' });
      return sendJSON(res, 200, product);
    }

    if (p === '/api/discounts' && method === 'GET') {
      return sendJSON(res, 200, getDiscounts());
    }

    if (p === '/api/pages' && method === 'GET') {
      return sendJSON(res, 200, getPages());
    }
    if (p.match(/^\/api\/pages\/[\w-]+$/) && method === 'GET') {
      const slug = p.split('/')[3];
      const page = getPages().find((pg) => pg.slug === slug);
      if (!page) return sendJSON(res, 404, { error: 'not found' });
      return sendJSON(res, 200, page);
    }

    if (p === '/api/site-settings' && method === 'GET') {
      return sendJSON(res, 200, getSiteSettings());
    }
    if (p === '/api/company-requisites' && method === 'GET') {
      return sendJSON(res, 200, getCompanyRequisites());
    }
    if (p === '/api/company-stats' && method === 'GET') {
      const stats = getCompanyStats();
      const realProductsCount = getProducts().filter((pp) => pp.published).length;
      return sendJSON(res, 200, { ...stats, productsCount: realProductsCount });
    }
    if (p === '/api/certificates' && method === 'GET') {
      return sendJSON(res, 200, getCertificates());
    }
    if (p === '/api/faq' && method === 'GET') {
      return sendJSON(res, 200, getFaq());
    }
    if (p === '/api/documents' && method === 'GET') {
      return sendJSON(res, 200, getDocuments());
    }
    if (p === '/api/gallery' && method === 'GET') {
      return sendJSON(res, 200, getGalleryPhotos());
    }
    if (p === '/api/videos' && method === 'GET') {
      return sendJSON(res, 200, getVideos());
    }
    if (p === '/api/testimonials' && method === 'GET') {
      return sendJSON(res, 200, getTestimonials());
    }
    if (p.match(/^\/api\/posts\/(news|blog)$/) && method === 'GET') {
      const section = p.split('/')[3];
      return sendJSON(res, 200, getPosts(section).filter((post) => post.published).sort((a,b)=> new Date(b.date)-new Date(a.date)));
    }
    if (p.match(/^\/api\/posts\/(news|blog)\/\d+$/) && method === 'GET') {
      const section = p.split('/')[3];
      const id = Number(p.split('/')[4]);
      const post = getPosts(section).find((x) => x.id === id && x.published);
      if (!post) return sendJSON(res, 404, { error: 'not found' });
      return sendJSON(res, 200, post);
    }
    if (p === '/api/contact' && method === 'POST') {
      const body = await readJSONBody(req);
      if (!body.name || !body.message) return sendJSON(res, 400, { error: 'Укажите имя и сообщение' });
      logEvent('contact', `Сообщение с формы контактов от «${body.name}» (${body.email||''} ${body.phone||''}): ${body.message}`);
      return sendJSON(res, 200, { ok: true });
    }

    if (p === '/api/promo-cards' && method === 'GET') {
      return sendJSON(res, 200, getPromoCards().filter(card => card.active));
    }

    if (p === '/api/banners' && method === 'GET') {
      const banners = getBanners().filter(bn => bn.active).sort((a, b) => a.order - b.order);
      return sendJSON(res, 200, banners);
    }

    if (p === '/api/log-search' && method === 'POST') {
      const body = await readJSONBody(req);
      logSearch(body.query);
      return sendJSON(res, 200, { ok: true });
    }
    if (p === '/api/popular-searches' && method === 'GET') {
      return sendJSON(res, 200, getPopularSearches(6));
    }
    if (p === '/api/leads' && method === 'POST') {
      const body = await readJSONBody(req);
      logEvent('lead', `Заявка «не нашли товар»: запрос «${body.query || ''}», контакт: ${body.contact || 'не указан'}`);
      return sendJSON(res, 200, { ok: true });
    }

    if (p === '/api/categories' && method === 'GET') {
      const products = getProducts().filter((pp) => pp.published);
      const map = {};
      products.forEach((pp) => {
        if (!map[pp.category]) map[pp.category] = { name: pp.category, count: 0, subcategories: {} };
        map[pp.category].count++;
        if (pp.subcategory) {
          map[pp.category].subcategories[pp.subcategory] = (map[pp.category].subcategories[pp.subcategory] || 0) + 1;
        }
      });
      const meta = getCategoryMeta();
      const result = Object.values(map).map((c) => ({
        name: c.name, count: c.count, description: (meta[c.name] || {}).description || '',
        subcategories: Object.entries(c.subcategories).map(([name, count]) => ({ name, count })),
      }));
      return sendJSON(res, 200, result);
    }

    if (p === '/api/brands' && method === 'GET') {
      return sendJSON(res, 200, getBrands());
    }

    // Reviews — public read (approved only), write requires a logged-in customer
    if (p.match(/^\/api\/products\/\d+\/reviews$/) && method === 'GET') {
      const productId = Number(p.split('/')[3]);
      const reviews = getReviews().filter(r => r.productId === productId && r.status === 'approved');
      const avg = reviews.length ? reviews.reduce((s,r)=>s+r.rating,0)/reviews.length : null;
      return sendJSON(res, 200, { reviews, average: avg, count: reviews.length });
    }
    if (p.match(/^\/api\/products\/\d+\/reviews$/) && method === 'POST') {
      const customerToken = (req.headers['authorization'] || '').replace('Bearer ', '');
      const customer = custAuth.getCustomerBySession(customerToken);
      if (!customer) return sendJSON(res, 401, { error: 'Войдите в личный кабинет, чтобы оставить отзыв' });
      const productId = Number(p.split('/')[3]);
      const body = await readJSONBody(req);
      const rating = Math.max(1, Math.min(5, Number(body.rating) || 0));
      if (!rating) return sendJSON(res, 400, { error: 'Укажите оценку от 1 до 5' });
      // "verified purchase" check — real, based on actual paid/placed orders by this customer
      const hasOrdered = getOrders().some(o => o.customerId === customer.id && o.items.some(it => it.productId === productId));
      const reviews = getReviews();
      const review = {
        id: reviews.length ? Math.max(...reviews.map(r=>r.id))+1 : 1,
        productId, customerId: customer.id, customerName: customer.name || 'Покупатель',
        rating, text: (body.text || '').slice(0, 2000),
        verifiedPurchase: hasOrdered,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      reviews.push(review);
      saveReviews(reviews);
      logEvent('review', `Новый отзыв на товар №${productId} (${rating}★) — на модерации`, productId);
      return sendJSON(res, 201, review);
    }

    // ---- customer auth (личный кабинет) ----
    if (p === '/api/auth/register' && method === 'POST') {
      const body = await readJSONBody(req);
      if (!body.phone || !body.password) return sendJSON(res, 400, { error: 'Укажите телефон и пароль' });
      let customer;
      try { customer = custAuth.register(body.phone, body.password, body.name); }
      catch (e) { return sendJSON(res, 400, { error: e.message }); }
      const token = custAuth.createSession(customer.id);
      return sendJSON(res, 201, { token, customer: custAuth.publicCustomer(customer) });
    }
    if (p === '/api/auth/login' && method === 'POST') {
      const body = await readJSONBody(req);
      let customer;
      try { customer = custAuth.login(body.phone, body.password); }
      catch (e) { return sendJSON(res, 401, { error: e.message }); }
      const token = custAuth.createSession(customer.id);
      return sendJSON(res, 200, { token, customer: custAuth.publicCustomer(customer) });
    }
    if (p === '/api/auth/logout' && method === 'POST') {
      const tok = (req.headers['authorization'] || '').replace('Bearer ', '');
      custAuth.destroySession(tok);
      return sendJSON(res, 200, { ok: true });
    }
    if (p === '/api/auth/me' && method === 'GET') {
      const tok = (req.headers['authorization'] || '').replace('Bearer ', '');
      const customer = custAuth.getCustomerBySession(tok);
      if (!customer) return sendJSON(res, 401, { error: 'unauthorized' });
      return sendJSON(res, 200, custAuth.publicCustomer(customer));
    }

    // ---- everything below in this block requires a logged-in customer ----
    if (p.startsWith('/api/my/') || p === '/api/favorites' || p === '/api/favorites/toggle') {
      const tok = (req.headers['authorization'] || '').replace('Bearer ', '');
      const customer = custAuth.getCustomerBySession(tok);
      if (!customer) return sendJSON(res, 401, { error: 'unauthorized' });

      if (p === '/api/my/orders' && method === 'GET') {
        const orders = getOrders().filter(o => o.customerId === customer.id).slice().reverse();
        return sendJSON(res, 200, orders);
      }
      if (p.match(/^\/api\/my\/orders\/\d+\/timeline$/) && method === 'GET') {
        const orderId = Number(p.split('/')[4]);
        const order = getOrders().find(o => o.id === orderId && o.customerId === customer.id);
        if (!order) return sendJSON(res, 404, { error: 'not found' });
        const timeline = getEvents().filter(e => e.orderId === orderId).sort((a,b)=> new Date(a.at)-new Date(b.at));
        return sendJSON(res, 200, timeline);
      }

      if (p === '/api/favorites' && method === 'GET') {
        const products = getProducts();
        const favs = (customer.favorites || []).map(id => products.find(pp => pp.id === id)).filter(Boolean);
        return sendJSON(res, 200, favs);
      }
      if (p === '/api/favorites/toggle' && method === 'POST') {
        const body = await readJSONBody(req);
        const customers = custAuth.getCustomers();
        const me = customers.find(c => c.id === customer.id);
        const pid = Number(body.productId);
        me.favorites = me.favorites || [];
        const i = me.favorites.indexOf(pid);
        if (i === -1) me.favorites.push(pid); else me.favorites.splice(i, 1);
        custAuth.saveCustomers(customers);
        return sendJSON(res, 200, { favorites: me.favorites });
      }
      if (p === '/api/my/profile' && method === 'PUT') {
        const body = await readJSONBody(req);
        const customers = custAuth.getCustomers();
        const me = customers.find(c => c.id === customer.id);
        if (body.name !== undefined) me.name = body.name;
        if (body.email !== undefined) me.email = body.email;
        if (Array.isArray(body.addresses)) me.addresses = body.addresses;
        if (body.company !== undefined) me.company = body.company;
        custAuth.saveCustomers(customers);
        return sendJSON(res, 200, custAuth.publicCustomer(me));
      }
      if (p === '/api/my/change-password' && method === 'POST') {
        const body = await readJSONBody(req);
        const customers = custAuth.getCustomers();
        const me = customers.find(c => c.id === customer.id);
        if (!custAuth.verifyPassword(body.oldPassword || '', me.passwordHash)) {
          return sendJSON(res, 400, { error: 'Текущий пароль неверный' });
        }
        if (!body.newPassword || body.newPassword.length < 4) {
          return sendJSON(res, 400, { error: 'Новый пароль слишком короткий' });
        }
        me.passwordHash = custAuth.hashPassword(body.newPassword);
        custAuth.saveCustomers(customers);
        return sendJSON(res, 200, { ok: true });
      }
      return sendJSON(res, 404, { error: 'not found' });
    }

    if (p === '/sitemap.xml' && method === 'GET') {
      const origin = `${parsed.protocol}//${req.headers.host}`;
      const products = getProducts().filter(pp => pp.published);
      const pages = getPages();
      const urls = [
        `${origin}/`,
        ...pages.map(pg => `${origin}/page.html?slug=${pg.slug}`),
        ...products.map(pp => `${origin}/product.html?id=${pp.id}`),
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>`;
      return send(res, 200, xml, { 'Content-Type': 'application/xml; charset=utf-8' });
    }
    if (p === '/robots.txt' && method === 'GET') {
      const origin = `${parsed.protocol}//${req.headers.host}`;
      return send(res, 200, `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, { 'Content-Type': 'text/plain; charset=utf-8' });
    }

    // Compute a cart's totals with discounts applied (used live by the storefront cart)
    if (p === '/api/cart/quote' && method === 'POST') {
      const body = await readJSONBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      const priceField = body.priceField === 'vat' ? 'vat' : 'cash';
      const products = getProducts();
      const discounts = getDiscounts();
      let total = 0;
      const lines = items.map((it) => {
        const product = products.find((pp) => pp.id === it.productId);
        if (!product) return null;
        const calc = computeLineTotal(product, it.qty, priceField, discounts);
        total += calc.lineTotal;
        return {
          productId: product.id, name: product.name, qty: it.qty,
          unitPrice: calc.unitPrice, discountedUnit: calc.discountedUnit,
          percent: calc.percent, ruleLabel: calc.ruleLabel, lineTotal: calc.lineTotal,
        };
      }).filter(Boolean);
      return sendJSON(res, 200, { lines, total, priceField });
    }

    // Create an order (checkout). Body: { items:[{productId,qty}], priceField, customer:{name,phone,address}, paymentMethod: "online"|"cash" }
    if (p === '/api/orders' && method === 'POST') {
      const body = await readJSONBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      if (!items.length) return sendJSON(res, 400, { error: 'Корзина пуста' });
      const priceField = body.priceField === 'vat' ? 'vat' : 'cash';
      const products = getProducts();
      const discounts = getDiscounts();
      let total = 0;
      const lines = items.map((it) => {
        const product = products.find((pp) => pp.id === it.productId);
        if (!product) throw new Error('Товар не найден: ' + it.productId);
        const calc = computeLineTotal(product, it.qty, priceField, discounts);
        total += calc.lineTotal;
        return { productId: product.id, name: product.name, qty: it.qty, ...calc };
      });

      const orders = getOrders();
      const custToken = (req.headers['authorization'] || '').replace('Bearer ', '');
      const loggedInCustomer = custAuth.getCustomerBySession(custToken);
      const validPaymentMethods = ['card', 'invoice', 'sbp', 'cash'];
      const paymentMethod = validPaymentMethods.includes(body.paymentMethod) ? body.paymentMethod : 'cash';
      const order = {
        id: nextId(orders),
        createdAt: new Date().toISOString(),
        status: 'new', // new -> paid/confirmed -> shipped -> done / cancelled
        priceField,
        items: lines,
        total,
        customer: body.customer || {},
        customerId: loggedInCustomer ? loggedInCustomer.id : null,
        customerType: body.customerType === 'company' ? 'company' : 'individual',
        company: body.customerType === 'company' ? {
          name: (body.company && body.company.name) || '',
          inn: (body.company && body.company.inn) || '',
          kpp: (body.company && body.company.kpp) || '',
          contactName: (body.company && body.company.contactName) || '',
        } : null,
        delivery: {
          method: body.delivery && body.delivery.method || 'courier',
          address: body.delivery && body.delivery.address || (body.customer && body.customer.address) || '',
          note: 'Стоимость и сроки доставки уточнит менеджер после оформления заказа.',
        },
        paymentMethod,
        paymentId: null,
        paymentStatus: (paymentMethod === 'card' || paymentMethod === 'sbp') ? 'pending' : (paymentMethod === 'invoice' ? 'awaiting_invoice' : 'not_required'),
        carrier: '',
        trackingNumber: '',
        shippedAt: null,
      };
      orders.push(order);
      saveOrders(orders);

      // reserve stock immediately (simple model: decrement on order, not on payment)
      let stockLow = null;
      lines.forEach((line) => {
        const prod = products.find((pp) => pp.id === line.productId);
        if (prod) {
          prod.stock = Math.max(0, Number(prod.stock || 0) - line.qty);
          if (prod.stock <= 5) stockLow = prod;
        }
      });
      saveProducts(products);
      logEvent('order', `Новый заказ №${order.id} на ${fmtNum(total)} ₽`, null, order.id);
      if (stockLow) logEvent('stock', `Заканчивается товар «${stockLow.name}» — остаток ${stockLow.stock} шт`);

      if (order.paymentMethod === 'card' || order.paymentMethod === 'sbp') {
        const origin = `${parsed.protocol}//${req.headers.host}`;
        const { paymentId, confirmationUrl, demo } = await payment.createPayment({
          orderId: order.id,
          amountRub: total,
          description: `Заказ №${order.id} — BOYOU`,
          returnUrl: `${origin}/order-success.html?order=${order.id}`,
        });
        order.paymentId = paymentId;
        saveOrders(orders);
        return sendJSON(res, 201, { orderId: order.id, confirmationUrl, demo, order });
      }

      return sendJSON(res, 201, { orderId: order.id, order });
    }

    if (p.match(/^\/api\/orders\/\d+\/status$/) && method === 'GET') {
      const id = Number(p.split('/')[3]);
      const orders = getOrders();
      const order = orders.find((o) => o.id === id);
      if (!order) return sendJSON(res, 404, { error: 'not found' });
      return sendJSON(res, 200, { status: order.status, paymentStatus: order.paymentStatus, total: order.total });
    }

    // YooKassa webhook — marks order paid when the gateway notifies us
    if (p === '/api/payment/webhook' && method === 'POST') {
      const body = await readJSONBody(req);
      const obj = body.object || {};
      const orderId = obj.metadata && obj.metadata.orderId;
      if (orderId) {
        const orders = getOrders();
        const order = orders.find((o) => o.id === Number(orderId));
        if (order && body.event === 'payment.succeeded') {
          order.paymentStatus = 'paid';
          order.status = 'paid';
          saveOrders(orders);
          logEvent('payment', `Заказ №${order.id} оплачен онлайн`, null, order.id);
        }
        if (order && body.event === 'payment.canceled') {
          order.paymentStatus = 'canceled';
          saveOrders(orders);
          logEvent('payment', `Заказ №${order.id}: платёж отклонён`, null, order.id);
        }
      }
      return sendJSON(res, 200, { ok: true });
    }

    // Demo-mode manual confirmation (used when no real YooKassa keys are set)
    if (p.match(/^\/api\/orders\/\d+\/demo-confirm$/) && method === 'POST') {
      const id = Number(p.split('/')[3]);
      const orders = getOrders();
      const order = orders.find((o) => o.id === id);
      if (!order) return sendJSON(res, 404, { error: 'not found' });
      if (order.paymentMethod === 'card' || order.paymentMethod === 'sbp') { order.paymentStatus = 'paid'; order.status = 'paid'; logEvent('payment', `Заказ №${order.id} оплачен (демо-режим)`, null, order.id); }
      saveOrders(orders);
      return sendJSON(res, 200, { ok: true });
    }

    // ================= ADMIN AUTH =================

    if (p === '/api/admin/login' && method === 'POST') {
      const body = await readJSONBody(req);
      let user;
      try { user = auth.loginUser(body.email, body.password || ''); }
      catch (e) { return sendJSON(res, 401, { error: e.message }); }
      const token = auth.createSession(user.id);
      return sendJSON(res, 200, { token, user: auth.publicUser(user) });
    }

    if (p === '/api/admin/logout' && method === 'POST') {
      const tok = (req.headers['authorization'] || '').replace('Bearer ', '');
      auth.destroySession(tok);
      return sendJSON(res, 200, { ok: true });
    }

    if (p === '/api/admin/me' && method === 'GET') {
      const tok = (req.headers['authorization'] || '').replace('Bearer ', '');
      const user = auth.getSessionUser(tok);
      if (!user) return sendJSON(res, 401, { error: 'unauthorized' });
      return sendJSON(res, 200, auth.publicUser(user));
    }

    if (p === '/api/admin/change-password' && method === 'POST') {
      if (!requireAdmin(req)) return sendJSON(res, 401, { error: 'unauthorized' });
      const tok = (req.headers['authorization'] || '').replace('Bearer ', '');
      const me = auth.getSessionUser(tok);
      const body = await readJSONBody(req);
      if (!auth.verifyPassword(body.oldPassword || '', me.passwordHash)) {
        return sendJSON(res, 400, { error: 'Текущий пароль неверный' });
      }
      if (!body.newPassword || body.newPassword.length < 4) {
        return sendJSON(res, 400, { error: 'Новый пароль слишком короткий' });
      }
      const users = auth.getUsers();
      const u = users.find((x) => x.id === me.id);
      u.passwordHash = auth.hashPassword(body.newPassword);
      auth.saveUsers(users);
      return sendJSON(res, 200, { ok: true });
    }

    // ---- everything below requires admin session ----
    if (p.startsWith('/api/admin/')) {
      if (!requireAdmin(req)) return sendJSON(res, 401, { error: 'unauthorized' });

      // ORDERS (admin view)
      if (p === '/api/admin/orders' && method === 'GET') {
        return sendJSON(res, 200, getOrders().slice().reverse());
      }

      // DASHBOARD — real aggregates only, no fabricated numbers
      if (p === '/api/admin/dashboard' && method === 'GET') {
        const orders = getOrders();
        const products = getProducts();
        const events = getEvents();
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const ordersToday = orders.filter(o => new Date(o.createdAt) >= startOfToday);
        const revenueToday = ordersToday.reduce((s,o)=>s+o.total, 0);
        const paidTotal = orders.filter(o=>o.paymentStatus==='paid').reduce((s,o)=>s+o.total,0);
        const shippedCount = orders.filter(o=>['shipped','done'].includes(o.status)).length;
        const pendingPaymentCount = orders.filter(o=>(o.paymentMethod==='card'||o.paymentMethod==='sbp') && o.paymentStatus==='pending').length;
        const wholesaleCount = orders.filter(o => o.items.some(it => it.percent > 0)).length;

        // unique customers by phone, "new" = phone appears for the first time in the dataset (their earliest order is their only one so far)
        const phoneFirstSeen = {};
        orders.slice().sort((a,b)=> new Date(a.createdAt)-new Date(b.createdAt)).forEach(o=>{
          const phone = (o.customer && o.customer.phone) || null;
          if (phone && !(phone in phoneFirstSeen)) phoneFirstSeen[phone] = o.id;
        });
        const newClients30d = Object.keys(phoneFirstSeen).filter(phone => {
          const firstOrder = orders.find(o=>o.id===phoneFirstSeen[phone]);
          return firstOrder && (now - new Date(firstOrder.createdAt)) < 30*24*3600*1000;
        }).length;

        // last 7 days chart
        const days = [];
        for (let i=6;i>=0;i--){
          const d = new Date(startOfToday); d.setDate(d.getDate()-i);
          const next = new Date(d); next.setDate(d.getDate()+1);
          const dayOrders = orders.filter(o=> new Date(o.createdAt) >= d && new Date(o.createdAt) < next);
          days.push({
            date: d.toISOString().slice(0,10),
            revenue: dayOrders.reduce((s,o)=>s+o.total,0),
            count: dayOrders.length,
          });
        }

        // category breakdown by revenue (from order line items, mapped to current product category)
        const catRevenue = {};
        orders.forEach(o => o.items.forEach(it => {
          const prod = products.find(pp=>pp.id===it.productId);
          const cat = prod ? prod.category : 'Прочее';
          catRevenue[cat] = (catRevenue[cat]||0) + it.lineTotal;
        }));

        const lowStock = products.filter(p=>Number(p.stock)>=0 && Number(p.stock)<=10)
          .sort((a,b)=>a.stock-b.stock).slice(0,6);

        return sendJSON(res, 200, {
          ordersToday: ordersToday.length,
          revenueToday, paidTotal, shippedCount, pendingPaymentCount,
          newClients30d, wholesaleCount,
          totalProducts: products.length,
          newOrdersCount: orders.filter(o=>o.status==='new').length,
          chart: days,
          categoryRevenue: Object.entries(catRevenue).map(([category, revenue])=>({category, revenue})),
          recentOrders: orders.slice(-6).reverse(),
          lowStock,
          events: events.slice(-10).reverse(),
        });
      }

      // ANALYTICS (real data only — no fabricated geography map or conversion %)
      if (p === '/api/admin/analytics' && method === 'GET') {
        const orders = getOrders();
        const products = getProducts();
        const now = new Date();

        // 30-day revenue trend
        const days = [];
        for (let i=29;i>=0;i--){
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()-i);
          const next = new Date(d); next.setDate(d.getDate()+1);
          const dayOrders = orders.filter(o=> new Date(o.createdAt) >= d && new Date(o.createdAt) < next);
          days.push({ date: d.toISOString().slice(0,10), revenue: dayOrders.reduce((s,o)=>s+o.total,0), count: dayOrders.length });
        }

        // top products by real revenue and quantity sold
        const productAgg = {};
        orders.forEach(o => o.items.forEach(it => {
          if (!productAgg[it.productId]) productAgg[it.productId] = { productId: it.productId, name: it.name, revenue: 0, qty: 0 };
          productAgg[it.productId].revenue += it.lineTotal;
          productAgg[it.productId].qty += it.qty;
        }));
        const topProducts = Object.values(productAgg).sort((a,b)=>b.revenue-a.revenue).slice(0,8);

        // category breakdown
        const catRevenue = {};
        orders.forEach(o => o.items.forEach(it => {
          const prod = products.find(pp=>pp.id===it.productId);
          const cat = prod ? prod.category : 'Прочее';
          catRevenue[cat] = (catRevenue[cat]||0) + it.lineTotal;
        }));

        // real conversion funnel: how many orders reached each stage (based on actual status field)
        const funnel = {
          new: orders.length,
          paidOrConfirmed: orders.filter(o=>['paid','confirmed','shipped','done'].includes(o.status)).length,
          shipped: orders.filter(o=>['shipped','done'].includes(o.status)).length,
          done: orders.filter(o=>o.status==='done').length,
        };

        return sendJSON(res, 200, {
          chart: days,
          topProducts,
          categoryRevenue: Object.entries(catRevenue).map(([category, revenue])=>({category, revenue})),
          funnel,
          totalOrders: orders.length,
          totalRevenue: orders.reduce((s,o)=>s+o.total,0),
        });
      }

      // LOGISTICS (real shipment data from orders — carrier/tracking/status)
      if (p === '/api/admin/logistics' && method === 'GET') {
        const orders = getOrders();
        const shipments = orders
          .filter(o => o.status === 'shipped' || o.status === 'done' || o.trackingNumber)
          .map(o => ({
            id: o.id, status: o.status, carrier: o.carrier || '', trackingNumber: o.trackingNumber || '',
            deliveryMethod: o.delivery ? o.delivery.method : '', address: o.delivery ? o.delivery.address : '',
            customerName: (o.customer && o.customer.name) || (o.company && o.company.name) || '',
            total: o.total, createdAt: o.createdAt,
          }))
          .sort((a,b)=> new Date(b.createdAt)-new Date(a.createdAt));
        const carrierCounts = {};
        shipments.forEach(s => { if (s.carrier) carrierCounts[s.carrier] = (carrierCounts[s.carrier]||0)+1; });
        return sendJSON(res, 200, {
          shipments,
          stats: {
            shipped: orders.filter(o=>o.status==='shipped').length,
            done: orders.filter(o=>o.status==='done').length,
            pickup: orders.filter(o=>o.delivery && o.delivery.method==='pickup').length,
            courier: orders.filter(o=>o.delivery && o.delivery.method==='courier').length,
          },
          carrierCounts,
        });
      }

      if (p.match(/^\/api\/admin\/orders\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const orders = getOrders();
        const order = orders.find((o) => o.id === id);
        if (!order) return sendJSON(res, 404, { error: 'not found' });
        if (body.status) {
          order.status = body.status;
          if (body.status === 'shipped' && !order.shippedAt) order.shippedAt = new Date().toISOString();
          logEvent('status', `Заказ №${order.id} → статус «${body.status}»`, null, order.id);
        }
        if (body.carrier !== undefined) order.carrier = body.carrier;
        if (body.trackingNumber !== undefined) {
          order.trackingNumber = body.trackingNumber;
          if (body.trackingNumber) logEvent('shipping', `Заказ №${order.id}: трек-номер ${body.trackingNumber} (${order.carrier||'перевозчик не указан'})`, null, order.id);
        }
        if (body.markInvoicePaid && order.paymentMethod === 'invoice') {
          order.paymentStatus = 'paid';
          if (order.status === 'new') order.status = 'paid';
          logEvent('payment', `Заказ №${order.id}: оплата по счёту подтверждена вручную`, null, order.id);
        }
        saveOrders(orders);
        return sendJSON(res, 200, order);
      }

      // PRODUCTS (admin CRUD) — full listing including unpublished
      if (p === '/api/admin/products' && method === 'GET') {
        return sendJSON(res, 200, getProducts());
      }

      if (p === '/api/admin/products' && method === 'POST') {
        const body = await readJSONBody(req);
        const products = getProducts();
        const id = nextId(products);
        let images = [];
        if (body.imageDataUrl) {
          const img = saveBase64Image(body.imageDataUrl, 'p' + id);
          if (img) images = [img];
        }
        const product = normalizeProduct({
          id, category: body.category || 'Без категории', subcategory: body.subcategory || '',
          name: body.name || 'Без названия', spec: body.spec || '', description: body.description || '',
          brand: body.brand || 'BOYOU', sku: body.sku || '', barcode: body.barcode || '',
          cash: body.cash, vat: body.vat, stock: body.stock, minStock: body.minStock,
          featured: !!body.featured, isNew: !!body.isNew, published: body.published !== undefined ? !!body.published : true,
          weight: body.weight || '', dimensions: body.dimensions || '',
          metaTitle: body.metaTitle || '', metaDescription: body.metaDescription || '',
          manufactureDate: body.manufactureDate || '', shelfLifeMonths: body.shelfLifeMonths || null,
          images,
        });
        products.push(product);
        saveProducts(products);
        logEvent('product', `Создан товар «${product.name}»`, product.id);
        return sendJSON(res, 201, product);
      }

      if (p.match(/^\/api\/admin\/products\/\d+$/) && method === 'GET') {
        const id = Number(p.split('/')[4]);
        const product = getProducts().find((pp) => pp.id === id);
        if (!product) return sendJSON(res, 404, { error: 'not found' });
        return sendJSON(res, 200, product);
      }

      if (p.match(/^\/api\/admin\/products\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const products = getProducts();
        const product = products.find((pp) => pp.id === id);
        if (!product) return sendJSON(res, 404, { error: 'not found' });
        const changedFields = [];
        const simpleFields = ['name','spec','description','category','subcategory','brand','sku','barcode',
          'cash','vat','oldPrice','stock','reserved','minStock','featured','isNew','published','weight','dimensions','metaTitle','metaDescription','metaKeywords','video',
          'manufactureDate','shelfLifeMonths'];
        simpleFields.forEach((f) => {
          if (body[f] !== undefined) {
            const newVal = ['cash','vat','oldPrice','stock','reserved','minStock','shelfLifeMonths'].includes(f) ? Number(body[f]) : (['featured','isNew','published'].includes(f) ? !!body[f] : body[f]);
            if (JSON.stringify(product[f]) !== JSON.stringify(newVal)) changedFields.push(f);
            product[f] = newVal;
          }
        });
        if (Array.isArray(body.characteristics)) product.characteristics = body.characteristics;
        if (body.imageDataUrl) {
          const newImg = saveBase64Image(body.imageDataUrl, 'p' + id);
          if (newImg) { product.images = [newImg, ...(product.images||[]).slice(1)]; changedFields.push('фото'); }
        }
        const normalized = normalizeProduct(product);
        Object.assign(product, normalized);
        saveProducts(products);
        if (changedFields.length) logEvent('product', `Изменён товар «${product.name}»: ${changedFields.join(', ')}`, product.id);
        return sendJSON(res, 200, product);
      }

      if (p.match(/^\/api\/admin\/products\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let products = getProducts();
        const product = products.find(pp=>pp.id===id);
        products = products.filter((pp) => pp.id !== id);
        saveProducts(products);
        if (product) logEvent('product', `Удалён товар «${product.name}»`, id);
        return sendJSON(res, 200, { ok: true });
      }

      // duplicate a product (copies all fields, new id, appends "(копия)")
      if (p.match(/^\/api\/admin\/products\/\d+\/duplicate$/) && method === 'POST') {
        const id = Number(p.split('/')[4]);
        const products = getProducts();
        const source = products.find(pp=>pp.id===id);
        if (!source) return sendJSON(res, 404, { error: 'not found' });
        const newId = nextId(products);
        const copy = normalizeProduct({ ...source, id: newId, name: source.name + ' (копия)', sku: '', featured: false });
        products.push(copy);
        saveProducts(products);
        logEvent('product', `Товар «${source.name}» продублирован как «${copy.name}»`, newId);
        return sendJSON(res, 201, copy);
      }

      // add an image to the gallery
      if (p.match(/^\/api\/admin\/products\/\d+\/images$/) && method === 'POST') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const products = getProducts();
        const product = products.find(pp=>pp.id===id);
        if (!product) return sendJSON(res, 404, { error: 'not found' });
        const img = saveBase64Image(body.imageDataUrl, 'p' + id);
        if (img) { product.images = [...(product.images||[]), img]; }
        saveProducts(products);
        logEvent('product', `Добавлено фото в галерею товара «${product.name}»`, id);
        return sendJSON(res, 200, normalizeProduct(product));
      }

      // remove an image from the gallery by index
      if (p.match(/^\/api\/admin\/products\/\d+\/images\/\d+$/) && method === 'DELETE') {
        const parts = p.split('/');
        const id = Number(parts[4]); const idx = Number(parts[6]);
        const products = getProducts();
        const product = products.find(pp=>pp.id===id);
        if (!product) return sendJSON(res, 404, { error: 'not found' });
        product.images = (product.images||[]).filter((_,i)=>i!==idx);
        saveProducts(products);
        return sendJSON(res, 200, normalizeProduct(product));
      }

      // add a document (PDF, base64) to a product
      if (p.match(/^\/api\/admin\/products\/\d+\/documents$/) && method === 'POST') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const products = getProducts();
        const product = products.find(pp=>pp.id===id);
        if (!product) return sendJSON(res, 404, { error: 'not found' });
        const match = /^data:(application\/pdf);base64,(.+)$/.exec(body.fileDataUrl || '');
        if (match) {
          const buf = Buffer.from(match[2], 'base64');
          const filename = `doc_p${id}_${Date.now()}.pdf`;
          fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
          product.documents = [...(product.documents||[]), { name: body.name || filename, url: '/uploads/' + filename }];
          saveProducts(products);
          logEvent('product', `Добавлен документ «${body.name||filename}» к товару «${product.name}»`, id);
        }
        return sendJSON(res, 200, normalizeProduct(product));
      }

      if (p.match(/^\/api\/admin\/products\/\d+\/documents\/\d+$/) && method === 'DELETE') {
        const parts = p.split('/');
        const id = Number(parts[4]); const idx = Number(parts[6]);
        const products = getProducts();
        const product = products.find(pp=>pp.id===id);
        if (!product) return sendJSON(res, 404, { error: 'not found' });
        product.documents = (product.documents||[]).filter((_,i)=>i!==idx);
        saveProducts(products);
        return sendJSON(res, 200, normalizeProduct(product));
      }

      // per-product edit history
      if (p.match(/^\/api\/admin\/products\/\d+\/history$/) && method === 'GET') {
        const id = Number(p.split('/')[4]);
        const events = getEvents().filter(e => e.productId === id).slice().reverse();
        return sendJSON(res, 200, events);
      }


      // DISCOUNTS (admin CRUD)
      if (p === '/api/admin/discounts' && method === 'POST') {
        const body = await readJSONBody(req);
        const discounts = getDiscounts();
        const rule = {
          id: nextId(discounts),
          label: body.label || `От ${body.minQty} шт — ${body.percent}%`,
          minQty: Number(body.minQty) || 1,
          percent: Number(body.percent) || 0,
          scope: ['all', 'category', 'product'].includes(body.scope) ? body.scope : 'all',
          scopeValue: body.scopeValue || null,
        };
        discounts.push(rule);
        saveDiscounts(discounts);
        return sendJSON(res, 201, rule);
      }

      if (p.match(/^\/api\/admin\/discounts\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const discounts = getDiscounts();
        const rule = discounts.find((r) => r.id === id);
        if (!rule) return sendJSON(res, 404, { error: 'not found' });
        Object.assign(rule, {
          label: body.label ?? rule.label,
          minQty: body.minQty !== undefined ? Number(body.minQty) : rule.minQty,
          percent: body.percent !== undefined ? Number(body.percent) : rule.percent,
          scope: body.scope ?? rule.scope,
          scopeValue: body.scopeValue !== undefined ? body.scopeValue : rule.scopeValue,
        });
        saveDiscounts(discounts);
        return sendJSON(res, 200, rule);
      }

      if (p.match(/^\/api\/admin\/discounts\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let discounts = getDiscounts();
        discounts = discounts.filter((r) => r.id !== id);
        saveDiscounts(discounts);
        return sendJSON(res, 200, { ok: true });
      }

      // PAGES (admin edit — slugs are fixed, content is editable)
      if (p.match(/^\/api\/admin\/pages\/[\w-]+$/) && method === 'PUT') {
        const slug = p.split('/')[4];
        const body = await readJSONBody(req);
        const pages = getPages();
        const page = pages.find((pg) => pg.slug === slug);
        if (!page) return sendJSON(res, 404, { error: 'not found' });
        if (body.title !== undefined) page.title = body.title;
        if (body.body !== undefined) page.body = body.body;
        if (body.metaTitle !== undefined) page.metaTitle = body.metaTitle;
        if (body.metaDescription !== undefined) page.metaDescription = body.metaDescription;
        if (body.metaKeywords !== undefined) page.metaKeywords = body.metaKeywords;
        if (body.imageDataUrl) {
          const newImg = saveBase64Image(body.imageDataUrl, 'page_' + slug);
          if (newImg) page.image = newImg;
        }
        savePages(pages);
        return sendJSON(res, 200, page);
      }

      // SITE SETTINGS (homepage SEO)
      if (p === '/api/admin/site-settings' && method === 'GET') {
        return sendJSON(res, 200, getSiteSettings());
      }
      if (p === '/api/admin/site-settings' && method === 'PUT') {
        const body = await readJSONBody(req);
        const current = getSiteSettings();
        if (body.metaTitle !== undefined) current.metaTitle = body.metaTitle;
        if (body.metaDescription !== undefined) current.metaDescription = body.metaDescription;
        if (body.metaKeywords !== undefined) current.metaKeywords = body.metaKeywords;
        saveSiteSettings(current);
        return sendJSON(res, 200, current);
      }

      if (p === '/api/admin/company-requisites' && method === 'GET') {
        return sendJSON(res, 200, getCompanyRequisites());
      }
      if (p === '/api/admin/company-requisites' && method === 'PUT') {
        const body = await readJSONBody(req);
        const current = getCompanyRequisites();
        Object.keys(current).forEach((key) => { if (body[key] !== undefined) current[key] = body[key]; });
        saveCompanyRequisites(current);
        return sendJSON(res, 200, current);
      }

      // COMPANY STATS (placeholder numbers admin can edit; product count is always real/live)
      if (p === '/api/admin/company-stats' && method === 'GET') {
        return sendJSON(res, 200, getCompanyStats());
      }
      if (p === '/api/admin/company-stats' && method === 'PUT') {
        const body = await readJSONBody(req);
        const current = getCompanyStats();
        ['yearsOnMarket', 'countriesCount', 'clientsCount'].forEach((key) => { if (body[key] !== undefined) current[key] = body[key]; });
        saveCompanyStats(current);
        return sendJSON(res, 200, current);
      }

      // CERTIFICATES (admin uploads real certificate scans)
      if (p === '/api/admin/certificates' && method === 'GET') {
        return sendJSON(res, 200, getCertificates());
      }
      if (p === '/api/admin/certificates' && method === 'POST') {
        const body = await readJSONBody(req);
        const list = getCertificates();
        const image = body.imageDataUrl ? (saveBase64Image(body.imageDataUrl, 'cert') || '') : '';
        const cert = { id: nextId(list), name: body.name || 'Сертификат', description: body.description || '', image };
        list.push(cert);
        saveCertificates(list);
        return sendJSON(res, 201, cert);
      }
      if (p.match(/^\/api\/admin\/certificates\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const list = getCertificates();
        const cert = list.find((c) => c.id === id);
        if (!cert) return sendJSON(res, 404, { error: 'not found' });
        if (body.name !== undefined) cert.name = body.name;
        if (body.description !== undefined) cert.description = body.description;
        if (body.imageDataUrl) { const img = saveBase64Image(body.imageDataUrl, 'cert'); if (img) cert.image = img; }
        saveCertificates(list);
        return sendJSON(res, 200, cert);
      }
      if (p.match(/^\/api\/admin\/certificates\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        saveCertificates(getCertificates().filter((c) => c.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // FAQ
      if (p === '/api/admin/faq' && method === 'GET') {
        return sendJSON(res, 200, getFaq());
      }
      if (p === '/api/admin/faq' && method === 'POST') {
        const body = await readJSONBody(req);
        const list = getFaq();
        const item = { id: nextId(list), question: body.question || '', answer: body.answer || '' };
        list.push(item);
        saveFaq(list);
        return sendJSON(res, 201, item);
      }
      if (p.match(/^\/api\/admin\/faq\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const list = getFaq();
        const item = list.find((f) => f.id === id);
        if (!item) return sendJSON(res, 404, { error: 'not found' });
        if (body.question !== undefined) item.question = body.question;
        if (body.answer !== undefined) item.answer = body.answer;
        saveFaq(list);
        return sendJSON(res, 200, item);
      }
      if (p.match(/^\/api\/admin\/faq\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        saveFaq(getFaq().filter((f) => f.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // DOCUMENTS LIBRARY
      if (p === '/api/admin/documents' && method === 'GET') {
        return sendJSON(res, 200, getDocuments());
      }
      if (p === '/api/admin/documents' && method === 'POST') {
        const body = await readJSONBody(req);
        const list = getDocuments();
        const url = body.fileDataUrl ? (saveBase64Pdf(body.fileDataUrl, 'doc') || '') : '';
        if (!url) return sendJSON(res, 400, { error: 'Файл не загружен (нужен PDF)' });
        const sizeKb = Math.round((body.fileDataUrl.length * 0.75) / 1024);
        const doc = { id: nextId(list), name: body.name || 'Документ', category: body.category || 'Прочее', url, date: new Date().toISOString().slice(0,10), sizeKb };
        list.push(doc);
        saveDocuments(list);
        return sendJSON(res, 201, doc);
      }
      if (p.match(/^\/api\/admin\/documents\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        saveDocuments(getDocuments().filter((d) => d.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // PROJECT GALLERY
      if (p === '/api/admin/gallery' && method === 'GET') {
        return sendJSON(res, 200, getGalleryPhotos());
      }
      if (p === '/api/admin/gallery' && method === 'POST') {
        const body = await readJSONBody(req);
        const list = getGalleryPhotos();
        const image = body.imageDataUrl ? (saveBase64Image(body.imageDataUrl, 'gallery') || '') : '';
        if (!image) return sendJSON(res, 400, { error: 'Фото не загружено' });
        const photo = { id: nextId(list), caption: body.caption || '', category: body.category || 'Другое', image };
        list.push(photo);
        saveGalleryPhotos(list);
        return sendJSON(res, 201, photo);
      }
      if (p.match(/^\/api\/admin\/gallery\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        saveGalleryPhotos(getGalleryPhotos().filter((g) => g.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // VIDEOS
      if (p === '/api/admin/videos' && method === 'GET') {
        return sendJSON(res, 200, getVideos());
      }
      if (p === '/api/admin/videos' && method === 'POST') {
        const body = await readJSONBody(req);
        if (!body.embedUrl) return sendJSON(res, 400, { error: 'Укажите ссылку на видео (YouTube/Vimeo)' });
        const list = getVideos();
        const video = { id: nextId(list), title: body.title || 'Видео', category: body.category || 'Другое', embedUrl: body.embedUrl };
        list.push(video);
        saveVideos(list);
        return sendJSON(res, 201, video);
      }
      if (p.match(/^\/api\/admin\/videos\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        saveVideos(getVideos().filter((v) => v.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // B2B TESTIMONIALS (real client cases — admin-entered, no fabricated names/ratings)
      if (p === '/api/admin/testimonials' && method === 'GET') {
        return sendJSON(res, 200, getTestimonials());
      }
      if (p === '/api/admin/testimonials' && method === 'POST') {
        const body = await readJSONBody(req);
        if (!body.companyName || !body.text) return sendJSON(res, 400, { error: 'Укажите название компании и текст отзыва' });
        const list = getTestimonials();
        const item = { id: nextId(list), companyName: body.companyName, industry: body.industry || '', rating: Number(body.rating) || 5, text: body.text, date: body.date || new Date().toISOString().slice(0,10) };
        list.push(item);
        saveTestimonials(list);
        return sendJSON(res, 201, item);
      }
      if (p.match(/^\/api\/admin\/testimonials\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        saveTestimonials(getTestimonials().filter((t) => t.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // NEWS / BLOG POSTS
      if (p.match(/^\/api\/admin\/posts\/(news|blog)$/) && method === 'GET') {
        const section = p.split('/')[4];
        return sendJSON(res, 200, getPosts(section).sort((a,b)=> new Date(b.date)-new Date(a.date)));
      }
      if (p.match(/^\/api\/admin\/posts\/(news|blog)$/) && method === 'POST') {
        const section = p.split('/')[4];
        const body = await readJSONBody(req);
        const list = getPosts(section);
        const image = body.imageDataUrl ? (saveBase64Image(body.imageDataUrl, 'post') || '') : '';
        const post = {
          id: nextId(list), title: body.title || 'Без названия', excerpt: body.excerpt || '', body: body.body || '',
          image, date: body.date || new Date().toISOString().slice(0,10), published: body.published !== undefined ? !!body.published : true,
        };
        list.push(post);
        savePosts(section, list);
        return sendJSON(res, 201, post);
      }
      if (p.match(/^\/api\/admin\/posts\/(news|blog)\/\d+$/) && method === 'PUT') {
        const section = p.split('/')[4];
        const id = Number(p.split('/')[5]);
        const body = await readJSONBody(req);
        const list = getPosts(section);
        const post = list.find((x) => x.id === id);
        if (!post) return sendJSON(res, 404, { error: 'not found' });
        ['title','excerpt','body','date','published'].forEach((key) => { if (body[key] !== undefined) post[key] = body[key]; });
        if (body.imageDataUrl) { const img = saveBase64Image(body.imageDataUrl, 'post'); if (img) post.image = img; }
        savePosts(section, list);
        return sendJSON(res, 200, post);
      }
      if (p.match(/^\/api\/admin\/posts\/(news|blog)\/\d+$/) && method === 'DELETE') {
        const section = p.split('/')[4];
        const id = Number(p.split('/')[5]);
        savePosts(section, getPosts(section).filter((x) => x.id !== id));
        return sendJSON(res, 200, { ok: true });
      }

      // BANNERS (admin CRUD)
      if (p === '/api/admin/banners' && method === 'GET') {
        return sendJSON(res, 200, getBanners().sort((a, b) => a.order - b.order));
      }
      if (p === '/api/admin/banners' && method === 'POST') {
        const body = await readJSONBody(req);
        const banners = getBanners();
        const id = banners.length ? Math.max(...banners.map((b) => b.id)) + 1 : 1;
        let image = '/uploads/banners/hero-1.jpg';
        if (body.imageDataUrl) image = saveBase64Image(body.imageDataUrl, 'banner' + id) || image;
        const banner = {
          id, active: body.active !== undefined ? !!body.active : true,
          order: banners.length ? Math.max(...banners.map((b) => b.order)) + 1 : 1,
          image, title: body.title || '', lead: body.lead || '',
          stats: Array.isArray(body.stats) ? body.stats : [],
          ctas: Array.isArray(body.ctas) ? body.ctas : [],
        };
        banners.push(banner);
        saveBanners(banners);
        logEvent('banner', `Добавлен новый баннер слайдера (№${id})`);
        return sendJSON(res, 201, banner);
      }
      if (p.match(/^\/api\/admin\/banners\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const banners = getBanners();
        const banner = banners.find((b) => b.id === id);
        if (!banner) return sendJSON(res, 404, { error: 'not found' });
        if (body.title !== undefined) banner.title = body.title;
        if (body.lead !== undefined) banner.lead = body.lead;
        if (Array.isArray(body.stats)) banner.stats = body.stats;
        if (Array.isArray(body.ctas)) banner.ctas = body.ctas;
        if (body.active !== undefined) banner.active = !!body.active;
        if (body.order !== undefined) banner.order = Number(body.order);
        if (body.imageDataUrl) {
          const img = saveBase64Image(body.imageDataUrl, 'banner' + id);
          if (img) banner.image = img;
        }
        saveBanners(banners);
        logEvent('banner', `Изменён баннер слайдера №${id}`);
        return sendJSON(res, 200, banner);
      }
      if (p.match(/^\/api\/admin\/banners\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let banners = getBanners();
        banners = banners.filter((b) => b.id !== id);
        saveBanners(banners);
        logEvent('banner', `Удалён баннер слайдера №${id}`);
        return sendJSON(res, 200, { ok: true });
      }

      // BRANDS (admin CRUD)
      if (p === '/api/admin/brands' && method === 'GET') {
        return sendJSON(res, 200, getBrands());
      }
      if (p === '/api/admin/brands' && method === 'POST') {
        const body = await readJSONBody(req);
        const brands = getBrands();
        const brand = { id: nextId(brands), name: body.name || 'Без названия', logo: body.logoDataUrl ? (saveBase64Image(body.logoDataUrl, 'brand') || '') : '', description: body.description || '' };
        brands.push(brand);
        saveBrands(brands);
        return sendJSON(res, 201, brand);
      }
      if (p.match(/^\/api\/admin\/brands\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const brands = getBrands();
        const brand = brands.find((b) => b.id === id);
        if (!brand) return sendJSON(res, 404, { error: 'not found' });
        if (body.name !== undefined) brand.name = body.name;
        if (body.description !== undefined) brand.description = body.description;
        if (body.logoDataUrl) { const logo = saveBase64Image(body.logoDataUrl, 'brand'); if (logo) brand.logo = logo; }
        saveBrands(brands);
        return sendJSON(res, 200, brand);
      }
      if (p.match(/^\/api\/admin\/brands\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let brands = getBrands();
        brands = brands.filter((b) => b.id !== id);
        saveBrands(brands);
        return sendJSON(res, 200, { ok: true });
      }

      // CATEGORIES (derived from products, but rename/delete are first-class actions)
      if (p === '/api/admin/categories' && method === 'GET') {
        const products = getProducts();
        const map = {};
        products.forEach((pp) => { map[pp.category] = (map[pp.category] || 0) + 1; });
        const meta = getCategoryMeta();
        return sendJSON(res, 200, Object.entries(map).map(([name, count]) => ({ name, count, description: (meta[name] || {}).description || '' })));
      }
      if (p === '/api/admin/categories/description' && method === 'POST') {
        const body = await readJSONBody(req);
        if (!body.name) return sendJSON(res, 400, { error: 'Укажите категорию' });
        const meta = getCategoryMeta();
        meta[body.name] = { description: body.description || '' };
        saveCategoryMeta(meta);
        return sendJSON(res, 200, { ok: true });
      }
      if (p === '/api/admin/categories/rename' && method === 'POST') {
        const body = await readJSONBody(req);
        if (!body.oldName || !body.newName) return sendJSON(res, 400, { error: 'Укажите старое и новое название' });
        const products = getProducts();
        let count = 0;
        products.forEach((pp) => { if (pp.category === body.oldName) { pp.category = body.newName; count++; } });
        saveProducts(products);
        const meta = getCategoryMeta();
        if (meta[body.oldName]) { meta[body.newName] = meta[body.oldName]; delete meta[body.oldName]; saveCategoryMeta(meta); }
        logEvent('category', `Категория «${body.oldName}» переименована в «${body.newName}» (${count} товаров)`);
        return sendJSON(res, 200, { ok: true, affected: count });
      }
      if (p === '/api/admin/categories/delete' && method === 'POST') {
        const body = await readJSONBody(req);
        const products = getProducts();
        const affected = products.filter((pp) => pp.category === body.name);
        if (affected.length) {
          return sendJSON(res, 400, { error: `В категории «${body.name}» ещё ${affected.length} товаров. Сначала перенесите их в другую категорию.` });
        }
        return sendJSON(res, 200, { ok: true });
      }

      // ATTRIBUTE TEMPLATES (reusable characteristic names)
      if (p === '/api/admin/attributes' && method === 'GET') {
        return sendJSON(res, 200, getAttributeTemplates());
      }
      if (p === '/api/admin/attributes' && method === 'POST') {
        const body = await readJSONBody(req);
        const list = getAttributeTemplates();
        if (!body.name) return sendJSON(res, 400, { error: 'Укажите название атрибута' });
        const attr = { id: nextId(list), name: body.name };
        list.push(attr);
        saveAttributeTemplates(list);
        return sendJSON(res, 201, attr);
      }
      if (p.match(/^\/api\/admin\/attributes\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let list = getAttributeTemplates();
        list = list.filter((a) => a.id !== id);
        saveAttributeTemplates(list);
        return sendJSON(res, 200, { ok: true });
      }

      // REVIEWS (moderation)
      if (p === '/api/admin/reviews' && method === 'GET') {
        const products = getProducts();
        const reviews = getReviews().slice().reverse().map((r) => ({ ...r, productName: (products.find(pp=>pp.id===r.productId)||{}).name || '—' }));
        return sendJSON(res, 200, reviews);
      }
      if (p.match(/^\/api\/admin\/reviews\/\d+$/) && method === 'PUT') {
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const reviews = getReviews();
        const review = reviews.find((r) => r.id === id);
        if (!review) return sendJSON(res, 404, { error: 'not found' });
        if (body.status) review.status = body.status;
        saveReviews(reviews);
        return sendJSON(res, 200, review);
      }
      if (p.match(/^\/api\/admin\/reviews\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let reviews = getReviews();
        reviews = reviews.filter((r) => r.id !== id);
        saveReviews(reviews);
        return sendJSON(res, 200, { ok: true });
      }

      // USERS (admin accounts with roles) — only a director-role user may manage other users
      if (p === '/api/admin/users' && method === 'GET') {
        return sendJSON(res, 200, auth.getUsers().map(auth.publicUser));
      }
      if (p === '/api/admin/users' && method === 'POST') {
        const me = currentUser(req);
        if (!me || me.role !== 'admin') return sendJSON(res, 403, { error: 'Только директор может добавлять пользователей' });
        const body = await readJSONBody(req);
        if (!body.email || !body.password || !body.name) return sendJSON(res, 400, { error: 'Заполните имя, email и пароль' });
        const users = auth.getUsers();
        if (auth.findUserByEmail(body.email)) return sendJSON(res, 400, { error: 'Пользователь с таким email уже есть' });
        const user = {
          id: users.length ? Math.max(...users.map(u=>u.id))+1 : 1,
          name: body.name, email: body.email,
          passwordHash: auth.hashPassword(body.password),
          role: auth.ROLES.includes(body.role) ? body.role : 'manager',
          createdAt: new Date().toISOString(),
        };
        users.push(user);
        auth.saveUsers(users);
        return sendJSON(res, 201, auth.publicUser(user));
      }
      if (p.match(/^\/api\/admin\/users\/\d+$/) && method === 'PUT') {
        const me = currentUser(req);
        if (!me || me.role !== 'admin') return sendJSON(res, 403, { error: 'Только директор может изменять пользователей' });
        const id = Number(p.split('/')[4]);
        const body = await readJSONBody(req);
        const users = auth.getUsers();
        const user = users.find((u) => u.id === id);
        if (!user) return sendJSON(res, 404, { error: 'not found' });
        if (body.name !== undefined) user.name = body.name;
        if (body.role !== undefined && auth.ROLES.includes(body.role)) user.role = body.role;
        if (body.password) user.passwordHash = auth.hashPassword(body.password);
        auth.saveUsers(users);
        return sendJSON(res, 200, auth.publicUser(user));
      }
      if (p.match(/^\/api\/admin\/users\/\d+$/) && method === 'DELETE') {
        const me = currentUser(req);
        if (!me || me.role !== 'admin') return sendJSON(res, 403, { error: 'Только директор может удалять пользователей' });
        const id = Number(p.split('/')[4]);
        if (id === me.id) return sendJSON(res, 400, { error: 'Нельзя удалить самого себя' });
        let users = auth.getUsers();
        users = users.filter((u) => u.id !== id);
        auth.saveUsers(users);
        return sendJSON(res, 200, { ok: true });
      }

      // FINANCE — real revenue (from orders) + manually logged expenses
      if (p === '/api/admin/expenses' && method === 'GET') {
        return sendJSON(res, 200, getExpenses().slice().reverse());
      }
      if (p === '/api/admin/expenses' && method === 'POST') {
        const body = await readJSONBody(req);
        const expenses = getExpenses();
        const expense = {
          id: nextId(expenses),
          date: body.date || new Date().toISOString().slice(0,10),
          category: body.category || 'Прочее',
          amount: Number(body.amount) || 0,
          note: body.note || '',
        };
        expenses.push(expense);
        saveExpenses(expenses);
        return sendJSON(res, 201, expense);
      }
      if (p.match(/^\/api\/admin\/expenses\/\d+$/) && method === 'DELETE') {
        const id = Number(p.split('/')[4]);
        let expenses = getExpenses();
        expenses = expenses.filter((e) => e.id !== id);
        saveExpenses(expenses);
        return sendJSON(res, 200, { ok: true });
      }
      if (p === '/api/admin/finance' && method === 'GET') {
        const orders = getOrders();
        const expenses = getExpenses();
        const revenue = orders.filter(o=>o.paymentStatus==='paid' || o.paymentMethod==='cash').reduce((s,o)=>s+o.total,0);
        const expensesTotal = expenses.reduce((s,e)=>s+e.amount,0);
        const byMonth = {};
        orders.forEach(o=>{
          const m = o.createdAt.slice(0,7);
          byMonth[m] = byMonth[m] || {revenue:0, expenses:0};
          byMonth[m].revenue += o.total;
        });
        expenses.forEach(e=>{
          const m = (e.date||'').slice(0,7);
          byMonth[m] = byMonth[m] || {revenue:0, expenses:0};
          byMonth[m].expenses += e.amount;
        });
        return sendJSON(res, 200, {
          revenue, expensesTotal, profit: revenue - expensesTotal,
          byMonth: Object.entries(byMonth).sort().map(([month,v])=>({month, ...v})),
        });
      }

      if (p === '/api/admin/promo-cards' && method === 'GET') {
        return sendJSON(res, 200, getPromoCards());
      }

      if (p === '/api/admin/promo-cards' && method === 'PUT') {
        const body = await readJSONBody(req);
        const cards = getPromoCards();
        const card = cards.find(c => c.id === Number(body.id));

        if (!card) {
          return sendJSON(res, 404, { error: 'not found' });
        }

        if (body.title !== undefined) card.title = body.title;
        if (body.text !== undefined) card.text = body.text;
        if (body.buttonText !== undefined) card.buttonText = body.buttonText;
        if (body.buttonUrl !== undefined) card.buttonUrl = body.buttonUrl;
        if (body.style !== undefined) card.style = body.style;
        if (body.active !== undefined) card.active = !!body.active;

        if (body.imageDataUrl) {
          const img = saveBase64Image(body.imageDataUrl, 'promo' + card.id);
          if (img) card.image = '/' + img;
        }

        savePromoCards(cards);
        return sendJSON(res, 200, card);
      }

      return sendJSON(res, 404, { error: 'unknown admin route' });
    }

    return sendJSON(res, 404, { error: 'not found' });
  } catch (err) {
    console.error(err);
    return sendJSON(res, 500, { error: err.message || 'server error' });
  }
});

server.listen(PORT, () => {
  console.log(`BOYOU shop server running on http://localhost:${PORT}`);
  console.log(payment.DEMO_MODE
    ? '[payment] YooKassa keys not set — running in DEMO payment mode.'
    : '[payment] YooKassa keys detected — live payment mode.');
});
