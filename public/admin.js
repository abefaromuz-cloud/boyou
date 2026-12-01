let TOKEN = sessionStorage.getItem('boyou_admin_token') || null;
let PRODUCTS = [], DISCOUNTS = [], ORDERS = [], PAGES = [];
const CATS_FALLBACK = ["Клей и герметики","Скотч и лента","Праймеры и активаторы","Расходники для ДД","Пистолеты и присоски","Ножи и лезвия","Стамески","Съёмники и инструменты","Струна и инструменты","Молдинги и защита","Оборудование"];
const STATUS_LABELS = { new:'🟡 Новый', paid:'🔵 Оплачен', confirmed:'🟣 Подтверждён', shipped:'🚚 Отправлен', done:'✅ Доставлен', cancelled:'❌ Отменён' };
const CHART_COLORS = ['#D50000','#FFC72C','#2f6fed','#8a5cf6','#1a9e4e','#ef8b1c','#767e89'];

document.getElementById('todayDate').textContent = 'Сегодня: ' + new Date().toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'});

function api(path, opts={}){
  opts.headers = Object.assign({'Content-Type':'application/json'}, opts.headers||{}, TOKEN ? {'Authorization':'Bearer '+TOKEN} : {});
  return fetch(path, opts).then(async r => {
    if(r.status === 401){ doLogout(); throw new Error('unauthorized'); }
    const data = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(data.error || 'error');
    return data;
  });
}
function fmt(n){ return Number(n||0).toLocaleString('ru-RU'); }
function timeAgo(iso){
  const diff = (Date.now() - new Date(iso).getTime())/1000;
  if(diff < 60) return 'только что';
  if(diff < 3600) return Math.floor(diff/60)+' мин назад';
  if(diff < 86400) return Math.floor(diff/3600)+' ч назад';
  return Math.floor(diff/86400)+' дн назад';
}

/* ---------- login ---------- */
let CURRENT_USER = null;
document.getElementById('loginBtn').onclick = async () => {
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');
  errEl.textContent = '';
  try{
    const resp = await fetch('/api/admin/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({email, password}) });
    const data = await resp.json();
    if(!resp.ok) throw new Error(data.error || 'Ошибка входа');
    TOKEN = data.token; CURRENT_USER = data.user;
    sessionStorage.setItem('boyou_admin_token', TOKEN);
    showAdmin();
  }catch(e){ errEl.textContent = e.message; }
};
document.getElementById('loginPassword').addEventListener('keydown', e => { if(e.key==='Enter') document.getElementById('loginBtn').click(); });

function doLogout(){
  TOKEN = null;
  sessionStorage.removeItem('boyou_admin_token');
  document.getElementById('adminShell').classList.remove('on');
  document.getElementById('loginWrap').style.display = 'flex';
}
document.getElementById('logoutBtn').onclick = async () => { try{ await api('/api/admin/logout', {method:'POST'}); }catch(e){} doLogout(); };

async function showAdmin(){
  document.getElementById('loginWrap').style.display = 'none';
  document.getElementById('adminShell').classList.add('on');
  if(!CURRENT_USER){ try{ CURRENT_USER = await api('/api/admin/me'); }catch(e){} }
  applyRoleVisibility();
  await Promise.all([loadProducts(), loadDiscounts(), loadOrders(), loadPages(), loadBrands(), loadAttributes(), loadReviews(), loadUsers(), loadBanners(), loadCertificates(), loadFaqAdmin(), loadNewsAdmin(), loadBlogAdmin(), loadDocumentsAdmin(), loadGalleryAdmin(), loadVideosAdmin(), loadTestimonialsAdmin()]);
  await loadDashboard();
}
if(TOKEN){ showAdmin().catch(()=>doLogout()); }

function applyRoleVisibility(){
  if(!CURRENT_USER) return;
  const usersNav = document.querySelector('.nav-item[data-panel="users"]');
  if(usersNav) usersNav.style.display = CURRENT_USER.role === 'admin' ? 'flex' : 'none';
}

/* ---------- nav ---------- */
const PANEL_TITLES = { dashboard:'Dashboard', orders:'Заказы', products:'Каталог товаров', categories:'Категории', brands:'Бренды', attributes:'Атрибуты', discounts:'Акции и скидки', clients:'Клиенты', reviews:'Отзывы', stock:'Склад', finance:'Финансы', seo:'SEO', pages:'Страницы сайта', banners:'Баннеры слайдера', users:'Пользователи', settings:'Настройки' };
const SOON_TEXT = {
  'Партнёры': 'Отдельный статус «оптовый партнёр» с особыми условиями пока не реализован — сейчас все покупатели оформляются как обычные клиенты личного кабинета. Можно добавить отдельно, если нужно.',
};
document.querySelectorAll('.nav-item[data-panel]').forEach(item=>{
  item.onclick = () => {
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
    item.classList.add('active');
    document.getElementById('panel-'+item.dataset.panel).classList.add('active');
    document.getElementById('pageTitle').textContent = PANEL_TITLES[item.dataset.panel] || '';
  };
});
document.querySelectorAll('.nav-item[data-soon]').forEach(item=>{
  item.onclick = () => {
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
    document.getElementById('panel-soon').classList.add('active');
    document.getElementById('pageTitle').textContent = item.dataset.soon;
    document.getElementById('soonTitle').textContent = item.dataset.soon + ' — раздел в разработке';
    document.getElementById('soonText').textContent = SOON_TEXT[item.dataset.soon] || 'Скоро здесь появится реальный функционал.';
  };
});

/* ================= DASHBOARD ================= */
async function loadDashboard(){
  const d = await api('/api/admin/dashboard');
  const newBadge = document.getElementById('ordersBadge');
  if(d.newOrdersCount > 0){ newBadge.style.display='inline-block'; newBadge.textContent = d.newOrdersCount; } else { newBadge.style.display='none'; }

  const kpis = [
    {lbl:'Заказы сегодня', val:d.ordersToday, ic:'🛒', cls:'red'},
    {lbl:'Выручка сегодня', val:fmt(d.revenueToday)+' ₽', ic:'💰', cls:'amber'},
    {lbl:'Оплачено всего', val:fmt(d.paidTotal)+' ₽', ic:'✅', cls:'green'},
    {lbl:'Отправлено заказов', val:d.shippedCount, ic:'🚚', cls:'blue'},
    {lbl:'Ожидают оплаты', val:d.pendingPaymentCount, ic:'🕐', cls:'orange'},
    {lbl:'Новые клиенты (30 дн)', val:d.newClients30d, ic:'👤', cls:'purple'},
    {lbl:'Заказы со скидкой (опт)', val:d.wholesaleCount, ic:'📦', cls:'blue'},
    {lbl:'Товаров в каталоге', val:d.totalProducts, ic:'🗃', cls:'green'},
  ];
  document.getElementById('kpiGrid').innerHTML = kpis.map(k=>`
    <div class="kpi-card">
      <div><div class="lbl">${k.lbl}</div><div class="val">${k.val}</div></div>
      <div class="ic ${k.cls}">${k.ic}</div>
    </div>`).join('');

  drawSalesChart(d.chart);
  drawCatDonut(d.categoryRevenue);

  document.getElementById('recentOrdersTbody').innerHTML = d.recentOrders.map(o=>`
    <tr>
      <td>№${o.id}</td>
      <td>${(o.customer&&o.customer.name)||'—'}</td>
      <td>${fmt(o.total)} ₽</td>
      <td>${(o.paymentMethod==='card'||o.paymentMethod==='sbp') ? (o.paymentStatus==='paid'?'<span class="ok-dot">✓</span> Онлайн':'Онлайн') : (o.paymentMethod==='invoice'?'Счёт':'Наличные')}</td>
      <td><span class="pill status-${o.status}">${STATUS_LABELS[o.status]||o.status}</span></td>
    </tr>`).join('') || '<tr><td colspan="5" style="color:var(--muted); text-align:center;">Заказов пока нет</td></tr>';

  document.getElementById('activityFeed').innerHTML = d.events.map(e=>{
    const iconMap = {order:['🛒','red'], payment:['✅','green'], status:['🚚','blue'], stock:['⚠️','orange']};
    const [ic, cls] = iconMap[e.type] || ['•','red'];
    return `<div class="activity-item"><div class="ic ${cls}" style="display:flex;align-items:center;justify-content:center;">${ic}</div><div class="txt"><b>${e.text}</b><span>${timeAgo(e.at)}</span></div></div>`;
  }).join('') || '<p style="color:var(--muted); font-size:12.5px;">Событий пока нет</p>';

  document.getElementById('lowStockList').innerHTML = d.lowStock.length ? d.lowStock.map(p=>`
    <div class="low-stock-item">
      <img src="${p.img}">
      <div class="info"><b>${p.name}</b><br><span style="color:var(--muted);">№${String(p.id).padStart(3,'0')}</span></div>
      <div class="qty ${p.stock>3?'ok':''}">Остаток: ${p.stock} шт</div>
    </div>`).join('') : '<p style="color:var(--muted); font-size:12.5px;">Все товары в достаточном наличии</p>';
}

function drawSalesChart(days){
  const svg = document.getElementById('salesChart');
  const W=640,H=220,padL=40,padB=26,padT=10,padR=10;
  const maxRev = Math.max(1, ...days.map(d=>d.revenue));
  const stepX = (W-padL-padR)/(days.length-1);
  const pts = days.map((d,i)=>{
    const x = padL + i*stepX;
    const y = padT + (H-padT-padB) * (1 - d.revenue/maxRev);
    return [x,y];
  });
  const path = pts.map((p,i)=> (i===0?'M':'L')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const area = path + ` L${pts[pts.length-1][0]},${H-padB} L${pts[0][0]},${H-padB} Z`;
  let svgContent = `
    <defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D50000" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#D50000" stop-opacity="0"/>
    </linearGradient></defs>
    <path d="${area}" fill="url(#areaGrad)"/>
    <path d="${path}" fill="none" stroke="#D50000" stroke-width="2.5"/>
  `;
  pts.forEach((p,i)=>{
    svgContent += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#D50000"/>`;
    svgContent += `<text x="${p[0]}" y="${H-8}" font-size="10" fill="#767e89" text-anchor="middle" font-family="JetBrains Mono, monospace">${days[i].date.slice(5)}</text>`;
  });
  svg.innerHTML = svgContent;
}

function drawCatDonut(catRevenue){
  const svg = document.getElementById('catDonut');
  const legend = document.getElementById('catLegend');
  if(!catRevenue.length){
    svg.innerHTML = `<circle cx="100" cy="100" r="70" fill="none" stroke="#e7e9ec" stroke-width="26"/>`;
    legend.innerHTML = '<p style="color:var(--muted); font-size:12px;">Пока нет данных по продажам</p>';
    return;
  }
  const total = catRevenue.reduce((s,c)=>s+c.revenue,0) || 1;
  const sorted = catRevenue.slice().sort((a,b)=>b.revenue-a.revenue);
  let angle = -90;
  const r = 70, cx=100, cy=100;
  let content = '';
  sorted.forEach((c,i)=>{
    const frac = c.revenue/total;
    const sweep = frac*360;
    const x1 = cx + r*Math.cos(angle*Math.PI/180);
    const y1 = cy + r*Math.sin(angle*Math.PI/180);
    const endAngle = angle+sweep;
    const x2 = cx + r*Math.cos(endAngle*Math.PI/180);
    const y2 = cy + r*Math.sin(endAngle*Math.PI/180);
    const largeArc = sweep>180?1:0;
    content += `<path d="M${cx},${cy} L${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${largeArc} 1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${CHART_COLORS[i%CHART_COLORS.length]}"/>`;
    angle = endAngle;
  });
  content += `<circle cx="${cx}" cy="${cy}" r="42" fill="#fff"/>`;
  content += `<text x="${cx}" y="${cy-4}" text-anchor="middle" font-size="13" font-weight="700" font-family="Oswald, sans-serif" fill="#1c2024">${fmt(total)} ₽</text>`;
  content += `<text x="${cx}" y="${cy+13}" text-anchor="middle" font-size="9" font-family="JetBrains Mono, monospace" fill="#767e89">всего</text>`;
  svg.innerHTML = content;
  legend.innerHTML = sorted.map((c,i)=>`
    <div class="li"><span class="dot" style="background:${CHART_COLORS[i%CHART_COLORS.length]}"></span>
    <span class="name">${c.category}</span><span class="pct">${Math.round(c.revenue/total*100)}%</span></div>`).join('');
}

/* ================= ORDERS ================= */
async function loadOrders(){ ORDERS = await api('/api/admin/orders'); renderOrders(); }
function renderOrders(){
  const tbody = document.getElementById('ordersTbody');
  tbody.innerHTML = '';
  if(!ORDERS.length){ tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted); text-align:center; padding:24px;">Заказов пока нет</td></tr>'; return; }
  ORDERS.forEach(o=>{
    const tr = document.createElement('tr');
    const date = new Date(o.createdAt).toLocaleString('ru-RU');
    tr.innerHTML = `
      <td>№${o.id}</td><td>${date}</td>
      <td>${o.customer.name||'—'}<br><span style="color:var(--muted);">${o.customer.phone||''}</span></td>
      <td>${fmt(o.total)} ₽</td>
      <td>${(o.paymentMethod==='card'||o.paymentMethod==='sbp') ? 'Онлайн' : (o.paymentMethod==='invoice'?'Счёт':'Наличные')}${o.paymentStatus==='paid'?' ✓':''}</td>
      <td><select class="status-select" data-id="${o.id}">${Object.keys(STATUS_LABELS).map(s=>`<option value="${s}" ${s===o.status?'selected':''}>${STATUS_LABELS[s]}</option>`).join('')}</select></td>
      <td>
        <input type="text" class="carrier-input" placeholder="Перевозчик" value="${o.carrier||''}" style="width:90px; font-size:11px; border:1px solid var(--line); border-radius:5px; padding:4px 6px; margin-bottom:3px;"><br>
        <input type="text" class="track-input" placeholder="Трек-номер" value="${o.trackingNumber||''}" style="width:90px; font-size:11px; border:1px solid var(--line); border-radius:5px; padding:4px 6px;">
        <button class="btn small" data-act="save-track">✓</button>
      </td>
    `;
    tr.querySelector('select').addEventListener('change', async function(){
      await api('/api/admin/orders/'+o.id, {method:'PUT', body: JSON.stringify({status:this.value})});
      await loadOrders(); await loadDashboard();
    });
    tr.querySelector('[data-act="save-track"]').onclick = async () => {
      const carrier = tr.querySelector('.carrier-input').value;
      const trackingNumber = tr.querySelector('.track-input').value;
      await api('/api/admin/orders/'+o.id, {method:'PUT', body: JSON.stringify({carrier, trackingNumber})});
      await loadOrders();
    };
    tbody.appendChild(tr);
  });
}

/* ================= PRODUCTS ================= */
async function loadProducts(){ PRODUCTS = await fetch('/api/products').then(r=>r.json()); renderProducts(); renderCategories(); renderStock(); }
function renderProducts(){
  const q = (document.getElementById('productSearch').value||'').toLowerCase();
  const tbody = document.getElementById('productsTbody');
  tbody.innerHTML = '';
  PRODUCTS.filter(p => !q || (p.name+p.category).toLowerCase().includes(q)).forEach(p=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><img class="thumb" src="${p.img}"></td>
      <td>№${String(p.id).padStart(3,'0')}</td><td>${p.name}</td><td>${p.category}</td>
      <td>${fmt(p.cash)} ₽</td><td>${fmt(p.vat)} ₽</td>
      <td>${p.stock<=10 ? '<span style="color:var(--red);">'+p.stock+'</span>' : p.stock}</td>
      <td>${p.featured ? '<span class="pill gold">ТОП</span>' : ''}</td>
      <td><div class="row-actions"><button data-act="edit">✎</button><button data-act="del">×</button></div></td>
    `;
    tr.querySelector('[data-act="edit"]').onclick = () => { location.href = '/product-edit.html?id='+p.id; };
    tr.querySelector('[data-act="del"]').onclick = async () => {
      if(!confirm('Удалить товар «'+p.name+'»?')) return;
      await api('/api/admin/products/'+p.id, {method:'DELETE'});
      await loadProducts();
    };
    tbody.appendChild(tr);
  });
}
document.getElementById('productSearch').addEventListener('input', renderProducts);

/* ================= CATEGORIES (derived, but rename/delete are real actions) ================= */
async function renderCategories(){
  const tbody = document.getElementById('categoriesTbody');
  if(!tbody) return;
  const cats = await api('/api/admin/categories');
  tbody.innerHTML = cats.map(c=>`
    <tr>
      <td style="vertical-align:top;">${c.name}</td>
      <td style="vertical-align:top;">${c.count}</td>
      <td style="min-width:280px;">
        <textarea data-desc="${c.name}" placeholder="Описание категории для страницы каталога (необязательно)" style="width:100%; min-height:50px; background:#fbfbfc; border:1px solid var(--line); border-radius:6px; padding:6px 8px; font-size:12px; font-family:'Inter',sans-serif;">${c.description||''}</textarea>
        <button class="btn small" data-act="save-desc" data-cat="${c.name}" style="margin-top:4px;">Сохранить описание</button>
      </td>
      <td style="vertical-align:top;"><div class="row-actions"><button data-act="rename" data-cat="${c.name}">✎</button><button data-act="del" data-cat="${c.name}">×</button></div></td>
    </tr>
  `).join('');
  tbody.querySelectorAll('[data-act="save-desc"]').forEach(btn=>{
    btn.onclick = async () => {
      const name = btn.dataset.cat;
      const description = tbody.querySelector(`textarea[data-desc="${name}"]`).value;
      await api('/api/admin/categories/description', {method:'POST', body: JSON.stringify({name, description})});
      btn.textContent = 'Сохранено ✓';
      setTimeout(()=>{ btn.textContent = 'Сохранить описание'; }, 1500);
    };
  });
  tbody.querySelectorAll('[data-act="rename"]').forEach(btn=>{
    btn.onclick = async () => {
      const oldName = btn.dataset.cat;
      const newName = prompt('Новое название категории:', oldName);
      if(!newName || newName===oldName) return;
      const r = await api('/api/admin/categories/rename', {method:'POST', body: JSON.stringify({oldName, newName})});
      alert(`Переименовано. Затронуто товаров: ${r.affected}`);
      await loadProducts();
      await renderCategories();
    };
  });
  tbody.querySelectorAll('[data-act="del"]').forEach(btn=>{
    btn.onclick = async () => {
      const name = btn.dataset.cat;
      if(!confirm(`Удалить категорию «${name}»? Это возможно только если в ней не осталось товаров.`)) return;
      try{
        await api('/api/admin/categories/delete', {method:'POST', body: JSON.stringify({name})});
        await loadProducts();
        await renderCategories();
      }catch(e){ alert(e.message); }
    };
  });
}

/* ================= BRANDS ================= */
let BRANDS = [];
async function loadBrands(){ BRANDS = await api('/api/admin/brands'); renderBrands(); }
function renderBrands(){
  const tbody = document.getElementById('brandsTbody');
  if(!tbody) return;
  tbody.innerHTML = BRANDS.map(b=>`
    <tr><td>${b.name}</td><td>${b.description||''}</td>
      <td><div class="row-actions"><button data-act="edit" data-id="${b.id}">✎</button><button data-act="del" data-id="${b.id}">×</button></div></td></tr>
  `).join('');
  tbody.querySelectorAll('[data-act="edit"]').forEach(btn=>{ btn.onclick = () => openBrandModal(BRANDS.find(b=>b.id==btn.dataset.id)); });
  tbody.querySelectorAll('[data-act="del"]').forEach(btn=>{
    btn.onclick = async () => { if(!confirm('Удалить бренд?')) return; await api('/api/admin/brands/'+btn.dataset.id, {method:'DELETE'}); await loadBrands(); };
  });
}
let editingBrandId = null;
function openBrandModal(b){
  editingBrandId = b ? b.id : null;
  document.getElementById('brandModalTitle').textContent = b ? 'Редактировать бренд' : 'Новый бренд';
  document.getElementById('bfName').value = b ? b.name : '';
  document.getElementById('bfDescription').value = b ? (b.description||'') : '';
  document.getElementById('brandDeleteBtn').style.display = b ? 'inline-block' : 'none';
  document.getElementById('brandModalBg').classList.add('on');
}
document.getElementById('addBrandBtn').onclick = () => openBrandModal(null);
document.getElementById('brandCancelBtn').onclick = () => document.getElementById('brandModalBg').classList.remove('on');
document.getElementById('brandSaveBtn').onclick = async () => {
  const payload = { name: document.getElementById('bfName').value.trim(), description: document.getElementById('bfDescription').value.trim() };
  if(!payload.name){ alert('Укажите название'); return; }
  if(editingBrandId){ await api('/api/admin/brands/'+editingBrandId, {method:'PUT', body:JSON.stringify(payload)}); }
  else { await api('/api/admin/brands', {method:'POST', body:JSON.stringify(payload)}); }
  document.getElementById('brandModalBg').classList.remove('on');
  await loadBrands();
};
document.getElementById('brandDeleteBtn').onclick = async () => {
  if(!editingBrandId) return;
  await api('/api/admin/brands/'+editingBrandId, {method:'DELETE'});
  document.getElementById('brandModalBg').classList.remove('on');
  await loadBrands();
};

/* ================= ATTRIBUTES (reusable characteristic name templates) ================= */
let ATTRIBUTES = [];
async function loadAttributes(){ ATTRIBUTES = await api('/api/admin/attributes'); renderAttributes(); }
function renderAttributes(){
  const wrap = document.getElementById('attributesList');
  if(!wrap) return;
  wrap.innerHTML = ATTRIBUTES.length ? ATTRIBUTES.map(a=>`
    <span class="pill" style="display:inline-flex; align-items:center; gap:6px; padding:6px 10px;">${a.name} <button data-id="${a.id}" style="border:none; background:none; cursor:pointer; color:var(--muted);">×</button></span>
  `).join('') : '<p style="color:var(--muted); font-size:12.5px;">Пока нет шаблонов — добавьте часто используемые названия характеристик.</p>';
  wrap.querySelectorAll('button').forEach(btn=>{
    btn.onclick = async () => { await api('/api/admin/attributes/'+btn.dataset.id, {method:'DELETE'}); await loadAttributes(); };
  });
}
document.getElementById('addAttrBtn').onclick = async () => {
  const name = document.getElementById('newAttrName').value.trim();
  if(!name) return;
  await api('/api/admin/attributes', {method:'POST', body: JSON.stringify({name})});
  document.getElementById('newAttrName').value = '';
  await loadAttributes();
};

/* ================= REVIEWS (moderation) ================= */
let REVIEWS = [];
async function loadReviews(){
  REVIEWS = await api('/api/admin/reviews');
  const badge = document.getElementById('reviewsBadge');
  const pending = REVIEWS.filter(r=>r.status==='pending').length;
  if(pending>0){ badge.style.display='inline-block'; badge.textContent = pending; } else { badge.style.display='none'; }
  renderReviews();
}
function renderReviews(){
  const tbody = document.getElementById('reviewsTbody');
  if(!tbody) return;
  if(!REVIEWS.length){ tbody.innerHTML = '<tr><td colspan="6" style="color:var(--muted); text-align:center; padding:24px;">Отзывов пока нет</td></tr>'; return; }
  tbody.innerHTML = REVIEWS.map(r=>`
    <tr>
      <td>${r.productName}</td>
      <td>${r.customerName}${r.verifiedPurchase?' ✓':''}</td>
      <td>${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</td>
      <td style="max-width:260px;">${r.text||''}</td>
      <td><span class="pill status-${r.status}">${r.status==='pending'?'На модерации':r.status==='approved'?'Опубликован':'Отклонён'}</span></td>
      <td><div class="row-actions">
        ${r.status!=='approved'?`<button data-act="approve" data-id="${r.id}" title="Одобрить">✓</button>`:''}
        ${r.status!=='rejected'?`<button data-act="reject" data-id="${r.id}" title="Отклонить">✕</button>`:''}
        <button data-act="del" data-id="${r.id}" title="Удалить">🗑</button>
      </div></td>
    </tr>`).join('');
  tbody.querySelectorAll('[data-act="approve"]').forEach(b=>b.onclick=async()=>{ await api('/api/admin/reviews/'+b.dataset.id,{method:'PUT',body:JSON.stringify({status:'approved'})}); await loadReviews(); });
  tbody.querySelectorAll('[data-act="reject"]').forEach(b=>b.onclick=async()=>{ await api('/api/admin/reviews/'+b.dataset.id,{method:'PUT',body:JSON.stringify({status:'rejected'})}); await loadReviews(); });
  tbody.querySelectorAll('[data-act="del"]').forEach(b=>b.onclick=async()=>{ if(!confirm('Удалить отзыв?'))return; await api('/api/admin/reviews/'+b.dataset.id,{method:'DELETE'}); await loadReviews(); });
}

/* ================= FINANCE ================= */
async function loadFinance(){
  const f = await api('/api/admin/finance');
  document.getElementById('financeKpi').innerHTML = [
    {lbl:'Выручка (всего)', val:fmt(f.revenue)+' ₽', cls:'green'},
    {lbl:'Расходы (всего)', val:fmt(f.expensesTotal)+' ₽', cls:'red'},
    {lbl:'Прибыль', val:fmt(f.profit)+' ₽', cls: f.profit>=0?'green':'red'},
  ].map(k=>`<div class="kpi-card"><div><div class="lbl">${k.lbl}</div><div class="val">${k.val}</div></div></div>`).join('');
  document.getElementById('financeByMonthTbody').innerHTML = f.byMonth.map(m=>`
    <tr><td>${m.month}</td><td>${fmt(m.revenue)} ₽</td><td>${fmt(m.expenses)} ₽</td></tr>
  `).join('') || '<tr><td colspan="3" style="color:var(--muted);">Пока нет данных</td></tr>';

  const expenses = await api('/api/admin/expenses');
  document.getElementById('expensesTbody').innerHTML = expenses.length ? expenses.map(e=>`
    <tr><td>${e.date}</td><td>${e.category}</td><td>${fmt(e.amount)} ₽</td><td>${e.note||''}</td>
      <td><button class="btn small" data-id="${e.id}">Удалить</button></td></tr>
  `).join('') : '<tr><td colspan="5" style="color:var(--muted); text-align:center;">Расходов пока нет</td></tr>';
  document.querySelectorAll('#expensesTbody button').forEach(btn=>{
    btn.onclick = async () => { await api('/api/admin/expenses/'+btn.dataset.id, {method:'DELETE'}); await loadFinance(); };
  });
}
document.getElementById('addExpenseBtn').onclick = async () => {
  const payload = {
    date: document.getElementById('expDate').value.trim() || new Date().toISOString().slice(0,10),
    amount: Number(document.getElementById('expAmount').value)||0,
    category: document.getElementById('expCategory').value.trim() || 'Прочее',
    note: document.getElementById('expNote').value.trim(),
  };
  if(!payload.amount){ alert('Укажите сумму'); return; }
  await api('/api/admin/expenses', {method:'POST', body: JSON.stringify(payload)});
  document.getElementById('expDate').value=''; document.getElementById('expAmount').value=''; document.getElementById('expCategory').value=''; document.getElementById('expNote').value='';
  await loadFinance();
};
document.querySelector('.nav-item[data-panel="finance"]').addEventListener('click', loadFinance);

/* ================= USERS (roles) ================= */
const ROLE_LABELS = { admin:'Директор', manager:'Менеджер', warehouse:'Склад', accountant:'Бухгалтер' };
let USERS = [];
async function loadUsers(){ try{ USERS = await api('/api/admin/users'); renderUsers(); }catch(e){} }
function renderUsers(){
  const tbody = document.getElementById('usersTbody');
  if(!tbody) return;
  tbody.innerHTML = USERS.map(u=>`
    <tr><td>${u.name}</td><td>${u.email}</td><td>${ROLE_LABELS[u.role]||u.role}</td>
      <td><div class="row-actions"><button data-act="edit" data-id="${u.id}">✎</button>${(CURRENT_USER&&u.id!==CURRENT_USER.id)?`<button data-act="del" data-id="${u.id}">×</button>`:''}</div></td></tr>
  `).join('');
  tbody.querySelectorAll('[data-act="edit"]').forEach(btn=>{ btn.onclick = () => openUserModal(USERS.find(u=>u.id==btn.dataset.id)); });
  tbody.querySelectorAll('[data-act="del"]').forEach(btn=>{
    btn.onclick = async () => { if(!confirm('Удалить пользователя?')) return; await api('/api/admin/users/'+btn.dataset.id, {method:'DELETE'}); await loadUsers(); };
  });
}
let editingUserId = null;
function openUserModal(u){
  editingUserId = u ? u.id : null;
  document.getElementById('userModalTitle').textContent = u ? 'Редактировать пользователя' : 'Новый пользователь';
  document.getElementById('ufName').value = u ? u.name : '';
  document.getElementById('ufEmail').value = u ? u.email : '';
  document.getElementById('ufEmail').disabled = !!u;
  document.getElementById('ufPassword').value = '';
  document.getElementById('ufPasswordHint').textContent = u ? '(оставьте пустым, чтобы не менять)' : '';
  document.getElementById('ufRole').value = u ? u.role : 'manager';
  document.getElementById('userDeleteBtn').style.display = (u && CURRENT_USER && u.id!==CURRENT_USER.id) ? 'inline-block' : 'none';
  document.getElementById('userModalBg').classList.add('on');
}
document.getElementById('addUserBtn').onclick = () => openUserModal(null);
document.getElementById('userCancelBtn').onclick = () => document.getElementById('userModalBg').classList.remove('on');
document.getElementById('userSaveBtn').onclick = async () => {
  const payload = { name: document.getElementById('ufName').value.trim(), role: document.getElementById('ufRole').value };
  const password = document.getElementById('ufPassword').value;
  try{
    if(editingUserId){
      if(password) payload.password = password;
      await api('/api/admin/users/'+editingUserId, {method:'PUT', body: JSON.stringify(payload)});
    } else {
      payload.email = document.getElementById('ufEmail').value.trim();
      payload.password = password;
      if(!payload.email || !password){ alert('Укажите email и пароль'); return; }
      await api('/api/admin/users', {method:'POST', body: JSON.stringify(payload)});
    }
    document.getElementById('userModalBg').classList.remove('on');
    await loadUsers();
  }catch(e){ alert(e.message); }
};
document.getElementById('userDeleteBtn').onclick = async () => {
  if(!editingUserId) return;
  await api('/api/admin/users/'+editingUserId, {method:'DELETE'});
  document.getElementById('userModalBg').classList.remove('on');
  await loadUsers();
};


/* ================= STOCK (real, editable) ================= */
function renderStock(){
  const tbody = document.getElementById('stockTbody');
  tbody.innerHTML = PRODUCTS.slice().sort((a,b)=>a.stock-b.stock).map(p=>`
    <tr>
      <td><img class="thumb" src="${p.img}"></td>
      <td>${p.name}</td><td>${p.category}</td>
      <td><input type="number" data-id="${p.id}" value="${p.stock}" style="width:80px; border:1px solid var(--line); border-radius:6px; padding:5px 8px;"></td>
      <td><button class="btn small" data-id="${p.id}" data-act="save-stock">Сохранить</button></td>
    </tr>`).join('');
  tbody.querySelectorAll('[data-act="save-stock"]').forEach(btn=>{
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const input = tbody.querySelector(`input[data-id="${id}"]`);
      await api('/api/admin/products/'+id, {method:'PUT', body: JSON.stringify({stock: Number(input.value)||0})});
      await loadProducts(); await loadDashboard();
    };
  });
}

/* ================= DISCOUNTS ================= */
async function loadDiscounts(){ DISCOUNTS = await fetch('/api/discounts').then(r=>r.json()); renderDiscounts(); }
function renderDiscounts(){
  const tbody = document.getElementById('discountsTbody');
  if(!DISCOUNTS.length){ tbody.innerHTML = '<tr><td colspan="5" style="color:var(--muted); text-align:center; padding:24px;">Пока нет ни одного правила скидки</td></tr>'; return; }
  tbody.innerHTML = '';
  DISCOUNTS.forEach(d=>{
    const scopeLabel = d.scope==='all' ? 'Все товары' : d.scope==='category' ? ('Категория: '+d.scopeValue) : ('Товар №'+d.scopeValue);
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${d.label}</td><td>от ${d.minQty} шт</td><td>−${d.percent}%</td><td>${scopeLabel}</td>
      <td><div class="row-actions"><button data-act="edit">✎</button><button data-act="del">×</button></div></td>`;
    tr.querySelector('[data-act="edit"]').onclick = () => openDiscountModal(d);
    tr.querySelector('[data-act="del"]').onclick = async () => {
      if(!confirm('Удалить правило «'+d.label+'»?')) return;
      await api('/api/admin/discounts/'+d.id, {method:'DELETE'}); await loadDiscounts();
    };
    tbody.appendChild(tr);
  });
}
let editingDiscountId = null;
function openDiscountModal(d){
  editingDiscountId = d ? d.id : null;
  document.getElementById('discountModalTitle').textContent = d ? 'Редактировать правило' : 'Новое правило скидки';
  document.getElementById('dfLabel').value = d ? d.label : '';
  document.getElementById('dfMinQty').value = d ? d.minQty : 10;
  document.getElementById('dfPercent').value = d ? d.percent : 5;
  document.getElementById('dfScope').value = d ? d.scope : 'all';
  document.getElementById('dfScopeValue').value = d && d.scopeValue ? d.scopeValue : '';
  toggleScopeValue();
  document.getElementById('discountDeleteBtn').style.display = d ? 'inline-block' : 'none';
  document.getElementById('discountModalBg').classList.add('on');
}
function toggleScopeValue(){
  const scope = document.getElementById('dfScope').value;
  document.getElementById('dfScopeValueWrap').style.display = scope==='all' ? 'none' : 'block';
  document.getElementById('dfScopeValueLabel').textContent = scope==='category' ? 'Название категории' : 'ID товара';
}
document.getElementById('dfScope').addEventListener('change', toggleScopeValue);
document.getElementById('addDiscountBtn').onclick = () => openDiscountModal(null);
document.getElementById('discountCancelBtn').onclick = () => document.getElementById('discountModalBg').classList.remove('on');
document.getElementById('discountSaveBtn').onclick = async () => {
  const payload = {
    label: document.getElementById('dfLabel').value.trim() || undefined,
    minQty: Number(document.getElementById('dfMinQty').value)||1,
    percent: Number(document.getElementById('dfPercent').value)||0,
    scope: document.getElementById('dfScope').value,
    scopeValue: document.getElementById('dfScopeValue').value.trim() || null,
  };
  if(editingDiscountId){ await api('/api/admin/discounts/'+editingDiscountId, {method:'PUT', body:JSON.stringify(payload)}); }
  else { await api('/api/admin/discounts', {method:'POST', body:JSON.stringify(payload)}); }
  document.getElementById('discountModalBg').classList.remove('on');
  await loadDiscounts();
};
document.getElementById('discountDeleteBtn').onclick = async () => {
  if(!editingDiscountId) return;
  await api('/api/admin/discounts/'+editingDiscountId, {method:'DELETE'});
  document.getElementById('discountModalBg').classList.remove('on');
  await loadDiscounts();
};

/* ================= CLIENTS (derived from real orders) ================= */
function renderClients(){
  const map = {};
  ORDERS.forEach(o=>{
    const phone = (o.customer&&o.customer.phone) || 'без телефона';
    if(!map[phone]) map[phone] = { name: o.customer.name||'—', phone, count:0, total:0, last:o.createdAt };
    map[phone].count += 1;
    map[phone].total += o.total;
    if(new Date(o.createdAt) > new Date(map[phone].last)) map[phone].last = o.createdAt;
  });
  const list = Object.values(map).sort((a,b)=> new Date(b.last)-new Date(a.last));
  const tbody = document.getElementById('clientsTbody');
  tbody.innerHTML = list.length ? list.map(c=>`
    <tr><td>${c.name}</td><td>${c.phone}</td><td>${c.count}</td><td>${fmt(c.total)} ₽</td><td>${new Date(c.last).toLocaleDateString('ru-RU')}</td></tr>
  `).join('') : '<tr><td colspan="5" style="color:var(--muted); text-align:center; padding:24px;">Клиентов пока нет</td></tr>';
}
document.querySelector('.nav-item[data-panel="clients"]').addEventListener('click', renderClients);

/* ================= HOMEPAGE SEO ================= */
async function loadSeoHome(){
  try{
    const s = await api('/api/admin/site-settings');
    document.getElementById('seoHomeTitle').value = s.metaTitle || '';
    document.getElementById('seoHomeDescription').value = s.metaDescription || '';
    document.getElementById('seoHomeKeywords').value = s.metaKeywords || '';
  }catch(e){}
}
document.querySelector('.nav-item[data-panel="seo"]').addEventListener('click', loadSeoHome);
document.getElementById('saveSeoHomeBtn').onclick = async () => {
  const payload = {
    metaTitle: document.getElementById('seoHomeTitle').value.trim(),
    metaDescription: document.getElementById('seoHomeDescription').value.trim(),
    metaKeywords: document.getElementById('seoHomeKeywords').value.trim(),
  };
  const msg = document.getElementById('seoHomeMsg');
  try{
    await api('/api/admin/site-settings', {method:'PUT', body: JSON.stringify(payload)});
    msg.style.color = 'var(--green)'; msg.textContent = 'Сохранено';
  }catch(e){ msg.style.color = 'var(--red)'; msg.textContent = e.message; }
};

/* ================= PAGES ================= */
async function loadPages(){ PAGES = await fetch('/api/pages').then(r=>r.json()); renderPages(); }
function renderPages(){
  document.getElementById('pagesGrid').innerHTML = PAGES.map(pg=>`
    <div class="cat-card" style="cursor:pointer; padding:0; overflow:hidden;" data-slug="${pg.slug}">
      <img src="${pg.image}" style="width:100%; aspect-ratio:16/8; object-fit:cover; display:block;">
      <div style="padding:10px 12px;"><b style="font-family:'Oswald',sans-serif; font-size:13px;">${pg.title}</b></div>
    </div>`).join('');
  document.querySelectorAll('#pagesGrid [data-slug]').forEach(el=>{
    el.onclick = () => openPageModal(PAGES.find(pg=>pg.slug===el.dataset.slug));
  });
}
let editingPageSlug = null, pendingPageImg = null;
function openPageModal(pg){
  editingPageSlug = pg.slug; pendingPageImg = null;
  document.getElementById('pageModalTitle').textContent = 'Страница: ' + pg.title;
  document.getElementById('pgTitle').value = pg.title;
  document.getElementById('pgBody').value = pg.body;
  document.getElementById('pgMetaTitle').value = pg.metaTitle || '';
  document.getElementById('pgMetaDescription').value = pg.metaDescription || '';
  document.getElementById('pgMetaKeywords').value = pg.metaKeywords || '';
  document.getElementById('pageImgPreview').src = pg.image;
  document.getElementById('pageImageFile').value = '';
  document.getElementById('pageModalBg').classList.add('on');
}
document.getElementById('pageCancelBtn').onclick = () => document.getElementById('pageModalBg').classList.remove('on');
document.getElementById('pageImageFile').addEventListener('change', function(){
  const file = this.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const w=1200,h=525, canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(w/img.width, h/img.height);
      const sw=w/scale, sh=h/scale, sx=(img.width-sw)/2, sy=(img.height-sh)/2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      pendingPageImg = canvas.toDataURL('image/jpeg',0.85);
      document.getElementById('pageImgPreview').src = pendingPageImg;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});
document.getElementById('pageSaveBtn').onclick = async () => {
  const payload = {
    title: document.getElementById('pgTitle').value.trim(),
    body: document.getElementById('pgBody').value,
    metaTitle: document.getElementById('pgMetaTitle').value.trim(),
    metaDescription: document.getElementById('pgMetaDescription').value.trim(),
    metaKeywords: document.getElementById('pgMetaKeywords').value.trim(),
  };
  if(pendingPageImg) payload.imageDataUrl = pendingPageImg;
  await api('/api/admin/pages/'+editingPageSlug, {method:'PUT', body: JSON.stringify(payload)});
  document.getElementById('pageModalBg').classList.remove('on');
  await loadPages();
};

/* ================= BANNERS (hero slider) ================= */
let BANNERS = [];
async function loadBanners(){ BANNERS = await api('/api/admin/banners'); renderBanners(); }
function renderBanners(){
  const wrap = document.getElementById('bannersList');
  if(!wrap) return;
  if(!BANNERS.length){ wrap.innerHTML = '<p style="color:var(--muted); font-size:12.5px;">Слайдов пока нет.</p>'; return; }
  wrap.innerHTML = BANNERS.slice().sort((a,b)=>a.order-b.order).map(bn=>`
    <div class="card-box" style="display:flex; gap:14px; align-items:center; margin-bottom:0;" data-id="${bn.id}">
      <img src="${bn.image}" style="width:100px; height:56px; object-fit:cover; border-radius:8px; flex:none;">
      <div style="flex:1; min-width:0;">
        <div style="font-family:'Oswald',sans-serif; font-size:14px; margin-bottom:3px;">${bn.title.replace(/<[^>]+>/g,' ')}</div>
        <div style="font-size:11.5px; color:var(--muted);">Порядок: ${bn.order} · ${bn.active ? '<span style=\"color:var(--green);\">Показывается</span>' : 'Скрыт'}</div>
      </div>
      <div class="row-actions"><button data-act="edit">✎</button><button data-act="del">×</button></div>
    </div>
  `).join('');
  wrap.querySelectorAll('[data-act="edit"]').forEach(btn=>{
    btn.onclick = () => openBannerModal(BANNERS.find(b=>b.id==btn.closest('[data-id]').dataset.id));
  });
  wrap.querySelectorAll('[data-act="del"]').forEach(btn=>{
    btn.onclick = async () => {
      if(!confirm('Удалить этот слайд баннера?')) return;
      await api('/api/admin/banners/'+btn.closest('[data-id]').dataset.id, {method:'DELETE'});
      await loadBanners();
    };
  });
}

let editingBannerId = null, pendingBannerImg = null;
let currentBannerStats = [], currentBannerCtas = [];

function renderBannerStatsRows(){
  const wrap = document.getElementById('bannerStatsRows');
  wrap.innerHTML = '';
  currentBannerStats.forEach((s,i)=>{
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:6px;';
    row.innerHTML = `<input type="text" value="${(s||'').replace(/"/g,'&quot;')}" placeholder="Например: Более 1000&lt;br&gt;товаров в наличии" style="flex:1; background:#fbfbfc; border:1px solid var(--line); border-radius:6px; padding:7px 9px; font-size:12.5px;">
      <button type="button" class="btn small">×</button>`;
    row.querySelector('input').addEventListener('input', e=> currentBannerStats[i]=e.target.value);
    row.querySelector('button').onclick = () => { currentBannerStats.splice(i,1); renderBannerStatsRows(); };
    wrap.appendChild(row);
  });
}
document.getElementById('addBannerStat').onclick = () => { currentBannerStats.push(''); renderBannerStatsRows(); };

function renderBannerCtaRows(){
  const wrap = document.getElementById('bannerCtaRows');
  wrap.innerHTML = '';
  currentBannerCtas.forEach((c,i)=>{
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:6px;';
    row.innerHTML = `
      <input type="text" placeholder="Текст кнопки" value="${(c.label||'').replace(/"/g,'&quot;')}" style="flex:1.2; background:#fbfbfc; border:1px solid var(--line); border-radius:6px; padding:7px 9px; font-size:12.5px;">
      <input type="text" placeholder="Ссылка (#grid, tel:..., /page.html?...)" value="${(c.url||'').replace(/"/g,'&quot;')}" style="flex:1.4; background:#fbfbfc; border:1px solid var(--line); border-radius:6px; padding:7px 9px; font-size:12.5px;">
      <select style="background:#fbfbfc; border:1px solid var(--line); border-radius:6px; font-size:12px;">
        <option value="primary" ${c.style==='primary'?'selected':''}>Красная</option>
        <option value="gold" ${c.style==='gold'?'selected':''}>Жёлтая</option>
      </select>
      <button type="button" class="btn small">×</button>`;
    const [labelInput, urlInput] = row.querySelectorAll('input');
    const styleSelect = row.querySelector('select');
    labelInput.addEventListener('input', e=> currentBannerCtas[i].label = e.target.value);
    urlInput.addEventListener('input', e=> currentBannerCtas[i].url = e.target.value);
    styleSelect.addEventListener('change', e=> currentBannerCtas[i].style = e.target.value);
    row.querySelector('button').onclick = () => { currentBannerCtas.splice(i,1); renderBannerCtaRows(); };
    wrap.appendChild(row);
  });
}
document.getElementById('addBannerCta').onclick = () => { currentBannerCtas.push({label:'', url:'', style:'primary'}); renderBannerCtaRows(); };

function openBannerModal(bn){
  editingBannerId = bn ? bn.id : null;
  pendingBannerImg = null;
  currentBannerStats = bn && Array.isArray(bn.stats) ? [...bn.stats] : [];
  currentBannerCtas = bn && Array.isArray(bn.ctas) ? bn.ctas.map(c=>({...c})) : [];
  document.getElementById('bannerModalTitle').textContent = bn ? 'Редактировать слайд' : 'Новый слайд';
  document.getElementById('bfTitle').value = bn ? bn.title : '';
  document.getElementById('bfLead').value = bn ? (bn.lead||'') : '';
  document.getElementById('bfActive').checked = bn ? !!bn.active : true;
  document.getElementById('bfOrder').value = bn ? bn.order : (BANNERS.length?Math.max(...BANNERS.map(b=>b.order))+1:1);
  document.getElementById('bannerImageFile').value = '';
  document.getElementById('bannerImgPreview').src = bn ? bn.image : 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="350"><rect width="100%" height="100%" fill="%23eee"/></svg>';
  renderBannerStatsRows();
  renderBannerCtaRows();
  document.getElementById('bannerDeleteBtn').style.display = bn ? 'inline-block' : 'none';
  document.getElementById('bannerModalBg').classList.add('on');
}
document.getElementById('addBannerBtn').onclick = () => openBannerModal(null);
document.getElementById('bannerCancelBtn').onclick = () => document.getElementById('bannerModalBg').classList.remove('on');
document.getElementById('bannerImageFile').addEventListener('change', function(){
  const file = this.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const w=1200, h=525, canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(w/img.width, h/img.height);
      const sw=w/scale, sh=h/scale, sx=(img.width-sw)/2, sy=(img.height-sh)/2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      pendingBannerImg = canvas.toDataURL('image/jpeg',0.85);
      document.getElementById('bannerImgPreview').src = pendingBannerImg;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});
document.getElementById('bannerSaveBtn').onclick = async () => {
  const payload = {
    title: document.getElementById('bfTitle').value.trim(),
    lead: document.getElementById('bfLead').value.trim(),
    active: document.getElementById('bfActive').checked,
    order: Number(document.getElementById('bfOrder').value)||1,
    stats: currentBannerStats.filter(s=>s && s.trim()),
    ctas: currentBannerCtas.filter(c=>c.label && c.label.trim()),
  };
  if(pendingBannerImg) payload.imageDataUrl = pendingBannerImg;
  if(!payload.title){ alert('Укажите заголовок слайда'); return; }
  if(editingBannerId){ await api('/api/admin/banners/'+editingBannerId, {method:'PUT', body:JSON.stringify(payload)}); }
  else {
    if(!pendingBannerImg){ alert('Загрузите фото для нового слайда'); return; }
    await api('/api/admin/banners', {method:'POST', body:JSON.stringify(payload)});
  }
  document.getElementById('bannerModalBg').classList.remove('on');
  await loadBanners();
};
document.getElementById('bannerDeleteBtn').onclick = async () => {
  if(!editingBannerId || !confirm('Удалить этот слайд?')) return;
  await api('/api/admin/banners/'+editingBannerId, {method:'DELETE'});
  document.getElementById('bannerModalBg').classList.remove('on');
  await loadBanners();
};

/* ================= SETTINGS ================= */
document.getElementById('changePasswordBtn').onclick = async () => {
  const oldPassword = document.getElementById('oldPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const msg = document.getElementById('passwordMsg');
  msg.style.color = '#D50000'; msg.textContent = '';
  try{
    await api('/api/admin/change-password', {method:'POST', body: JSON.stringify({oldPassword, newPassword})});
    msg.style.color = '#1a9e4e'; msg.textContent = 'Пароль изменён';
    document.getElementById('oldPassword').value=''; document.getElementById('newPassword').value='';
  }catch(e){ msg.textContent = e.message; }
};

const REQ_FIELDS = ['name','inn','kpp','legalAddress','actualAddress','phone','email','bankName','bankAccount','bankBik','bankCorrAccount','directorName','accountantName'];
const REQ_FIELD_IDS = { name:'reqName', inn:'reqInn', kpp:'reqKpp', legalAddress:'reqLegalAddress', actualAddress:'reqActualAddress', phone:'reqPhone', email:'reqEmail', bankName:'reqBankName', bankAccount:'reqBankAccount', bankBik:'reqBankBik', bankCorrAccount:'reqBankCorrAccount', directorName:'reqDirectorName', accountantName:'reqAccountantName' };
async function loadRequisites(){
  try{
    const r = await api('/api/admin/company-requisites');
    REQ_FIELDS.forEach(f => { document.getElementById(REQ_FIELD_IDS[f]).value = r[f]==='ЗАПОЛНИТЕ' ? '' : r[f]; });
  }catch(e){}
}
document.querySelector('.nav-item[data-panel="settings"]').addEventListener('click', loadRequisites);
document.getElementById('saveRequisitesBtn').onclick = async () => {
  const payload = {};
  REQ_FIELDS.forEach(f => { const v = document.getElementById(REQ_FIELD_IDS[f]).value.trim(); if(v) payload[f] = v; });
  const msg = document.getElementById('requisitesMsg');
  try{
    await api('/api/admin/company-requisites', {method:'PUT', body: JSON.stringify(payload)});
    msg.style.color = '#1a9e4e'; msg.textContent = 'Реквизиты сохранены';
  }catch(e){ msg.style.color = '#D50000'; msg.textContent = e.message; }
};

/* ================= COMPANY STATS ================= */
async function loadStatsForm(){
  try{
    const s = await api('/api/admin/company-stats');
    document.getElementById('statsYears').value = s.yearsOnMarket;
    document.getElementById('statsCountries').value = s.countriesCount;
    document.getElementById('statsClients').value = s.clientsCount;
  }catch(e){}
}
loadStatsForm();
document.getElementById('saveStatsBtn').onclick = async () => {
  const msg = document.getElementById('statsMsg');
  try{
    await api('/api/admin/company-stats', {method:'PUT', body: JSON.stringify({
      yearsOnMarket: document.getElementById('statsYears').value.trim(),
      countriesCount: document.getElementById('statsCountries').value.trim(),
      clientsCount: document.getElementById('statsClients').value.trim(),
    })});
    msg.style.color = '#1a9e4e'; msg.textContent = 'Сохранено';
  }catch(e){ msg.style.color = '#D50000'; msg.textContent = e.message; }
};

/* ================= CERTIFICATES ================= */
let CERTIFICATES = [];
async function loadCertificates(){ CERTIFICATES = await api('/api/admin/certificates'); renderCertificates(); }
function renderCertificates(){
  const grid = document.getElementById('certGrid');
  if(!grid) return;
  grid.innerHTML = CERTIFICATES.length ? CERTIFICATES.map(c=>`
    <div class="cat-card" style="cursor:pointer; padding:0; overflow:hidden;" data-id="${c.id}">
      <img src="${c.image}" style="width:100%; aspect-ratio:3/4; object-fit:contain; background:#fff; display:block;">
      <div style="padding:10px 12px;"><b style="font-family:'Oswald',sans-serif; font-size:13px;">${c.name}</b></div>
    </div>
  `).join('') : '<p style="color:var(--muted); font-size:12.5px;">Сертификатов пока нет</p>';
  grid.querySelectorAll('[data-id]').forEach(el=>{
    el.onclick = () => openCertModal(CERTIFICATES.find(c=>c.id==el.dataset.id));
  });
}
let editingCertId = null, pendingCertImg = null;
function openCertModal(c){
  editingCertId = c ? c.id : null; pendingCertImg = null;
  document.getElementById('certModalTitle').textContent = c ? 'Редактировать сертификат' : 'Новый сертификат';
  document.getElementById('certName').value = c ? c.name : '';
  document.getElementById('certDescription').value = c ? (c.description||'') : '';
  document.getElementById('certImgPreview').src = c ? c.image : 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="100%" height="100%" fill="%23eee"/></svg>';
  document.getElementById('certImageFile').value = '';
  document.getElementById('certDeleteBtn').style.display = c ? 'inline-block' : 'none';
  document.getElementById('certModalBg').classList.add('on');
}
document.getElementById('addCertBtn').onclick = () => openCertModal(null);
document.getElementById('certCancelBtn').onclick = () => document.getElementById('certModalBg').classList.remove('on');
document.getElementById('certImageFile').addEventListener('change', function(){
  const file = this.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    pendingCertImg = e.target.result;
    document.getElementById('certImgPreview').src = pendingCertImg;
  };
  reader.readAsDataURL(file);
});
document.getElementById('certSaveBtn').onclick = async () => {
  const payload = { name: document.getElementById('certName').value.trim(), description: document.getElementById('certDescription').value.trim() };
  if(pendingCertImg) payload.imageDataUrl = pendingCertImg;
  if(!payload.name){ alert('Укажите название'); return; }
  if(editingCertId){ await api('/api/admin/certificates/'+editingCertId, {method:'PUT', body:JSON.stringify(payload)}); }
  else {
    if(!pendingCertImg){ alert('Загрузите скан сертификата'); return; }
    await api('/api/admin/certificates', {method:'POST', body:JSON.stringify(payload)});
  }
  document.getElementById('certModalBg').classList.remove('on');
  await loadCertificates();
};
document.getElementById('certDeleteBtn').onclick = async () => {
  if(!editingCertId || !confirm('Удалить сертификат?')) return;
  await api('/api/admin/certificates/'+editingCertId, {method:'DELETE'});
  document.getElementById('certModalBg').classList.remove('on');
  await loadCertificates();
};

/* ================= FAQ ================= */
let FAQ_LIST = [];
async function loadFaqAdmin(){ FAQ_LIST = await api('/api/admin/faq'); renderFaqAdmin(); }
function renderFaqAdmin(){
  const wrap = document.getElementById('faqAdminList');
  if(!wrap) return;
  wrap.innerHTML = FAQ_LIST.map(f=>`
    <div class="card-box" style="margin-bottom:0; cursor:pointer;" data-id="${f.id}">
      <b style="font-family:'Oswald',sans-serif; font-size:13.5px;">${f.question}</b>
      <p style="font-size:12px; color:var(--muted); margin:6px 0 0;">${f.answer}</p>
    </div>
  `).join('') || '<p style="color:var(--muted); font-size:12.5px;">Вопросов пока нет</p>';
  wrap.querySelectorAll('[data-id]').forEach(el=>{ el.onclick = () => openFaqModal(FAQ_LIST.find(f=>f.id==el.dataset.id)); });
}
let editingFaqId = null;
function openFaqModal(f){
  editingFaqId = f ? f.id : null;
  document.getElementById('faqModalTitle').textContent = f ? 'Редактировать вопрос' : 'Новый вопрос';
  document.getElementById('faqQuestion').value = f ? f.question : '';
  document.getElementById('faqAnswer').value = f ? f.answer : '';
  document.getElementById('faqDeleteBtn').style.display = f ? 'inline-block' : 'none';
  document.getElementById('faqModalBg').classList.add('on');
}
document.getElementById('addFaqBtn').onclick = () => openFaqModal(null);
document.getElementById('faqCancelBtn').onclick = () => document.getElementById('faqModalBg').classList.remove('on');
document.getElementById('faqSaveBtn').onclick = async () => {
  const payload = { question: document.getElementById('faqQuestion').value.trim(), answer: document.getElementById('faqAnswer').value.trim() };
  if(!payload.question || !payload.answer){ alert('Заполните вопрос и ответ'); return; }
  if(editingFaqId){ await api('/api/admin/faq/'+editingFaqId, {method:'PUT', body:JSON.stringify(payload)}); }
  else { await api('/api/admin/faq', {method:'POST', body:JSON.stringify(payload)}); }
  document.getElementById('faqModalBg').classList.remove('on');
  await loadFaqAdmin();
};
document.getElementById('faqDeleteBtn').onclick = async () => {
  if(!editingFaqId || !confirm('Удалить вопрос?')) return;
  await api('/api/admin/faq/'+editingFaqId, {method:'DELETE'});
  document.getElementById('faqModalBg').classList.remove('on');
  await loadFaqAdmin();
};

/* ================= NEWS / BLOG POSTS ================= */
let NEWS_LIST = [], BLOG_LIST = [];
async function loadNewsAdmin(){ NEWS_LIST = await api('/api/admin/posts/news'); renderPostsTable('news', NEWS_LIST); }
async function loadBlogAdmin(){ BLOG_LIST = await api('/api/admin/posts/blog'); renderPostsTable('blog', BLOG_LIST); }
function renderPostsTable(section, list){
  const tbody = document.getElementById(section==='news'?'newsTbody':'blogTbody');
  if(!tbody) return;
  tbody.innerHTML = list.length ? list.map(p=>`
    <tr>
      <td><img class="thumb" src="${p.image||''}" style="width:36px; height:36px; object-fit:cover; border-radius:6px; background:#fff;"></td>
      <td>${p.title}</td><td>${p.date}</td><td>${p.published?'✓':'—'}</td>
      <td><div class="row-actions"><button data-act="edit" data-id="${p.id}">✎</button><button data-act="del" data-id="${p.id}">×</button></div></td>
    </tr>
  `).join('') : `<tr><td colspan="5" style="color:var(--muted); text-align:center; padding:20px;">Записей пока нет</td></tr>`;
  tbody.querySelectorAll('[data-act="edit"]').forEach(btn=>{ btn.onclick = () => openPostModal(section, list.find(p=>p.id==btn.dataset.id)); });
  tbody.querySelectorAll('[data-act="del"]').forEach(btn=>{
    btn.onclick = async () => {
      if(!confirm('Удалить запись?')) return;
      await api(`/api/admin/posts/${section}/${btn.dataset.id}`, {method:'DELETE'});
      if(section==='news') await loadNewsAdmin(); else await loadBlogAdmin();
    };
  });
}
document.getElementById('addNewsBtn').onclick = () => openPostModal('news', null);
document.getElementById('addBlogBtn').onclick = () => openPostModal('blog', null);

let editingPostSection = null, editingPostId = null, pendingPostImg = null;
function openPostModal(section, p){
  editingPostSection = section; editingPostId = p ? p.id : null; pendingPostImg = null;
  document.getElementById('postModalTitle').textContent = p ? 'Редактировать запись' : 'Новая запись';
  document.getElementById('postTitle').value = p ? p.title : '';
  document.getElementById('postDate').value = p ? p.date : new Date().toISOString().slice(0,10);
  document.getElementById('postPublished').checked = p ? !!p.published : true;
  document.getElementById('postExcerpt').value = p ? (p.excerpt||'') : '';
  document.getElementById('postBody').value = p ? (p.body||'') : '';
  document.getElementById('postImgPreview').src = p && p.image ? p.image : 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="350"><rect width="100%" height="100%" fill="%23eee"/></svg>';
  document.getElementById('postImageFile').value = '';
  document.getElementById('postDeleteBtn').style.display = p ? 'inline-block' : 'none';
  document.getElementById('postModalBg').classList.add('on');
}
document.getElementById('postCancelBtn').onclick = () => document.getElementById('postModalBg').classList.remove('on');
document.getElementById('postImageFile').addEventListener('change', function(){
  const file = this.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const w=1000,h=440, canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(w/img.width, h/img.height);
      const sw=w/scale, sh=h/scale, sx=(img.width-sw)/2, sy=(img.height-sh)/2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      pendingPostImg = canvas.toDataURL('image/jpeg',0.85);
      document.getElementById('postImgPreview').src = pendingPostImg;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});
document.getElementById('postSaveBtn').onclick = async () => {
  const payload = {
    title: document.getElementById('postTitle').value.trim(),
    date: document.getElementById('postDate').value.trim(),
    published: document.getElementById('postPublished').checked,
    excerpt: document.getElementById('postExcerpt').value.trim(),
    body: document.getElementById('postBody').value,
  };
  if(pendingPostImg) payload.imageDataUrl = pendingPostImg;
  if(!payload.title){ alert('Укажите заголовок'); return; }
  const section = editingPostSection;
  if(editingPostId){ await api(`/api/admin/posts/${section}/${editingPostId}`, {method:'PUT', body:JSON.stringify(payload)}); }
  else { await api(`/api/admin/posts/${section}`, {method:'POST', body:JSON.stringify(payload)}); }
  document.getElementById('postModalBg').classList.remove('on');
  if(section==='news') await loadNewsAdmin(); else await loadBlogAdmin();
};
document.getElementById('postDeleteBtn').onclick = async () => {
  if(!editingPostId || !confirm('Удалить запись?')) return;
  await api(`/api/admin/posts/${editingPostSection}/${editingPostId}`, {method:'DELETE'});
  document.getElementById('postModalBg').classList.remove('on');
  if(editingPostSection==='news') await loadNewsAdmin(); else await loadBlogAdmin();
};

/* ================= DOCUMENTS ================= */
let pendingDocFile = null;
document.getElementById('docFile').addEventListener('change', function(){
  const file = this.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => { pendingDocFile = e.target.result; };
  reader.readAsDataURL(file);
});
async function loadDocumentsAdmin(){
  const list = await api('/api/admin/documents');
  const tbody = document.getElementById('docsTbody');
  tbody.innerHTML = list.length ? list.map(d=>`
    <tr><td>${d.name}</td><td>${d.category}</td><td>${d.date}</td><td><button data-id="${d.id}" data-act="deldoc">×</button></td></tr>
  `).join('') : `<tr><td colspan="4" style="color:var(--muted); text-align:center;">Документов пока нет</td></tr>`;
  tbody.querySelectorAll('[data-act="deldoc"]').forEach(btn=>{
    btn.onclick = async () => { if(!confirm('Удалить документ?')) return; await api('/api/admin/documents/'+btn.dataset.id, {method:'DELETE'}); await loadDocumentsAdmin(); };
  });
}
document.getElementById('addDocBtn').onclick = async () => {
  if(!pendingDocFile){ alert('Выберите PDF-файл'); return; }
  const name = document.getElementById('docName').value.trim();
  if(!name){ alert('Укажите название'); return; }
  await api('/api/admin/documents', {method:'POST', body: JSON.stringify({name, category: document.getElementById('docCategory').value.trim()||'Прочее', fileDataUrl: pendingDocFile})});
  document.getElementById('docName').value=''; document.getElementById('docCategory').value=''; document.getElementById('docFile').value=''; pendingDocFile=null;
  await loadDocumentsAdmin();
};

/* ================= GALLERY ================= */
let pendingGalFile = null;
document.getElementById('galFile').addEventListener('change', function(){
  const file = this.files[0]; if(!file) return;
  const reader = new FileReader();
  reader.onload = e => { pendingGalFile = e.target.result; };
  reader.readAsDataURL(file);
});
async function loadGalleryAdmin(){
  const list = await api('/api/admin/gallery');
  const grid = document.getElementById('galGrid');
  grid.innerHTML = list.length ? list.map(g=>`
    <div class="cat-card" style="padding:0; overflow:hidden;">
      <img src="${g.image}" style="width:100%; aspect-ratio:4/3; object-fit:cover; display:block;">
      <div style="padding:8px 10px; display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:11.5px;">${g.category}</span>
        <button data-id="${g.id}" data-act="delgal" class="btn small">×</button>
      </div>
    </div>
  `).join('') : '<p style="color:var(--muted); font-size:12.5px;">Фото пока нет</p>';
  grid.querySelectorAll('[data-act="delgal"]').forEach(btn=>{
    btn.onclick = async () => { if(!confirm('Удалить фото?')) return; await api('/api/admin/gallery/'+btn.dataset.id, {method:'DELETE'}); await loadGalleryAdmin(); };
  });
}
document.getElementById('addGalBtn').onclick = async () => {
  if(!pendingGalFile){ alert('Выберите фото'); return; }
  await api('/api/admin/gallery', {method:'POST', body: JSON.stringify({caption: document.getElementById('galCaption').value.trim(), category: document.getElementById('galCategory').value.trim()||'Другое', imageDataUrl: pendingGalFile})});
  document.getElementById('galCaption').value=''; document.getElementById('galCategory').value=''; document.getElementById('galFile').value=''; pendingGalFile=null;
  await loadGalleryAdmin();
};

/* ================= VIDEOS ================= */
async function loadVideosAdmin(){
  const list = await api('/api/admin/videos');
  const tbody = document.getElementById('vidsTbody');
  tbody.innerHTML = list.length ? list.map(v=>`
    <tr><td>${v.title}</td><td>${v.category}</td><td><button data-id="${v.id}" data-act="delvid">×</button></td></tr>
  `).join('') : `<tr><td colspan="3" style="color:var(--muted); text-align:center;">Видео пока нет</td></tr>`;
  tbody.querySelectorAll('[data-act="delvid"]').forEach(btn=>{
    btn.onclick = async () => { if(!confirm('Удалить видео?')) return; await api('/api/admin/videos/'+btn.dataset.id, {method:'DELETE'}); await loadVideosAdmin(); };
  });
}
document.getElementById('addVidBtn').onclick = async () => {
  const embedUrl = document.getElementById('vidUrl').value.trim();
  if(!embedUrl){ alert('Укажите ссылку на видео'); return; }
  await api('/api/admin/videos', {method:'POST', body: JSON.stringify({title: document.getElementById('vidTitle').value.trim()||'Видео', category: document.getElementById('vidCategory').value.trim()||'Другое', embedUrl})});
  document.getElementById('vidTitle').value=''; document.getElementById('vidCategory').value=''; document.getElementById('vidUrl').value='';
  await loadVideosAdmin();
};

/* ================= TESTIMONIALS ================= */
async function loadTestimonialsAdmin(){
  const list = await api('/api/admin/testimonials');
  const wrap = document.getElementById('testList');
  wrap.innerHTML = list.length ? list.map(t=>`
    <div class="card-box" style="margin-bottom:0;">
      <div style="display:flex; justify-content:space-between;">
        <b style="font-family:'Oswald',sans-serif;">${t.companyName} <span style="font-weight:400; color:var(--muted); font-size:11.5px;">${t.industry||''}</span></b>
        <button data-id="${t.id}" data-act="deltest" class="btn small">×</button>
      </div>
      <div style="color:var(--amber-dim); font-size:12px; margin:4px 0;">${'★'.repeat(t.rating)}${'☆'.repeat(5-t.rating)}</div>
      <p style="font-size:12.5px; color:var(--muted); margin:0;">${t.text}</p>
    </div>
  `).join('') : '<p style="color:var(--muted); font-size:12.5px;">Отзывов пока нет</p>';
  wrap.querySelectorAll('[data-act="deltest"]').forEach(btn=>{
    btn.onclick = async () => { if(!confirm('Удалить отзыв?')) return; await api('/api/admin/testimonials/'+btn.dataset.id, {method:'DELETE'}); await loadTestimonialsAdmin(); };
  });
}
document.getElementById('addTestBtn').onclick = async () => {
  const companyName = document.getElementById('testCompany').value.trim();
  const text = document.getElementById('testText').value.trim();
  if(!companyName || !text){ alert('Укажите компанию и текст отзыва'); return; }
  await api('/api/admin/testimonials', {method:'POST', body: JSON.stringify({
    companyName, industry: document.getElementById('testIndustry').value.trim(),
    rating: Number(document.getElementById('testRating').value)||5, text,
  })});
  document.getElementById('testCompany').value=''; document.getElementById('testIndustry').value=''; document.getElementById('testText').value=''; document.getElementById('testRating').value='5';
  await loadTestimonialsAdmin();
};

/* ================= ANALYTICS ================= */
document.querySelector('.nav-item[data-panel="analytics"]').addEventListener('click', loadAnalytics);
async function loadAnalytics(){
  const d = await api('/api/admin/analytics');
  const kpis = [
    {lbl:'Всего заказов', val:d.totalOrders, ic:'🛒', cls:'red'},
    {lbl:'Общая выручка', val:fmt(d.totalRevenue)+' ₽', ic:'💰', cls:'amber'},
    {lbl:'Средний чек', val:fmt(d.totalOrders? Math.round(d.totalRevenue/d.totalOrders):0)+' ₽', ic:'📊', cls:'blue'},
    {lbl:'Доставлено заказов', val:d.funnel.done, ic:'✅', cls:'green'},
  ];
  document.getElementById('analyticsKpiGrid').innerHTML = kpis.map(k=>`
    <div class="kpi-card"><div><div class="lbl">${k.lbl}</div><div class="val">${k.val}</div></div><div class="ic ${k.cls}">${k.ic}</div></div>`).join('');

  drawAnalyticsChart(d.chart);
  drawAnalyticsDonut(d.categoryRevenue);

  document.getElementById('topProductsList').innerHTML = d.topProducts.length ? d.topProducts.map((p,i)=>`
    <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--line); font-size:13px;">
      <span>${i+1}. ${p.name}</span><span>${p.qty} шт · ${fmt(p.revenue)} ₽</span>
    </div>
  `).join('') : '<p style="color:var(--muted); font-size:12.5px;">Продаж пока нет</p>';

  const f = d.funnel;
  const stages = [
    {label:'Все заказы созданы', val:f.new},
    {label:'Оплачены / подтверждены', val:f.paidOrConfirmed},
    {label:'Отправлены', val:f.shipped},
    {label:'Доставлены', val:f.done},
  ];
  const maxVal = Math.max(1, stages[0].val);
  document.getElementById('funnelWrap').innerHTML = stages.map(s=>`
    <div>
      <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:3px;"><span>${s.label}</span><span>${s.val} (${maxVal? Math.round(s.val/maxVal*100):0}%)</span></div>
      <div style="background:var(--panel-2); border-radius:6px; height:14px; overflow:hidden;"><div style="width:${maxVal? s.val/maxVal*100:0}%; background:#D50000; height:100%;"></div></div>
    </div>
  `).join('');
}
function drawAnalyticsChart(days){
  const svg = document.getElementById('analyticsChart');
  const W=900,H=220,padL=44,padB=26,padT=10,padR=10;
  const maxRev = Math.max(1, ...days.map(d=>d.revenue));
  const stepX = (W-padL-padR)/(days.length-1);
  const pts = days.map((d,i)=>{
    const x = padL + i*stepX;
    const y = padT + (H-padT-padB) * (1 - d.revenue/maxRev);
    return [x,y];
  });
  const path = pts.map((p,i)=> (i===0?'M':'L')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const area = path + ` L${pts[pts.length-1][0]},${H-padB} L${pts[0][0]},${H-padB} Z`;
  let content = `
    <defs><linearGradient id="areaGrad2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#D50000" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#D50000" stop-opacity="0"/>
    </linearGradient></defs>
    <path d="${area}" fill="url(#areaGrad2)"/>
    <path d="${path}" fill="none" stroke="#D50000" stroke-width="2"/>
  `;
  pts.forEach((p,i)=>{
    if(i%3===0) content += `<text x="${p[0]}" y="${H-8}" font-size="9" fill="#767e89" text-anchor="middle" font-family="JetBrains Mono, monospace">${days[i].date.slice(5)}</text>`;
  });
  svg.innerHTML = content;
}
function drawAnalyticsDonut(catRevenue){
  const svg = document.getElementById('analyticsCatDonut');
  const legend = document.getElementById('analyticsCatLegend');
  if(!catRevenue.length){
    svg.innerHTML = `<circle cx="100" cy="100" r="70" fill="none" stroke="#e7e9ec" stroke-width="26"/>`;
    legend.innerHTML = '<p style="color:var(--muted); font-size:12px;">Пока нет данных по продажам</p>';
    return;
  }
  const total = catRevenue.reduce((s,c)=>s+c.revenue,0) || 1;
  const sorted = catRevenue.slice().sort((a,b)=>b.revenue-a.revenue);
  let angle = -90;
  const r = 70, cx=100, cy=100;
  let content = '';
  sorted.forEach((c,i)=>{
    const frac = c.revenue/total;
    const sweep = frac*360;
    const x1 = cx + r*Math.cos(angle*Math.PI/180);
    const y1 = cy + r*Math.sin(angle*Math.PI/180);
    const endAngle = angle+sweep;
    const x2 = cx + r*Math.cos(endAngle*Math.PI/180);
    const y2 = cy + r*Math.sin(endAngle*Math.PI/180);
    const largeArc = sweep>180?1:0;
    content += `<path d="M${cx},${cy} L${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${largeArc} 1 ${x2.toFixed(2)},${y2.toFixed(2)} Z" fill="${CHART_COLORS[i%CHART_COLORS.length]}"/>`;
    angle = endAngle;
  });
  content += `<circle cx="${cx}" cy="${cy}" r="42" fill="#fff"/>`;
  content += `<text x="${cx}" y="${cy-4}" text-anchor="middle" font-size="13" font-weight="700" font-family="Oswald, sans-serif" fill="#1c2024">${fmt(total)} ₽</text>`;
  svg.innerHTML = content;
  legend.innerHTML = sorted.map((c,i)=>`
    <div style="display:flex; align-items:center; gap:6px; font-size:11.5px; margin-bottom:4px;">
      <span style="width:9px; height:9px; border-radius:2px; background:${CHART_COLORS[i%CHART_COLORS.length]}; display:inline-block;"></span>
      ${c.category} — ${fmt(c.revenue)} ₽
    </div>
  `).join('');
}

/* ================= LOGISTICS ================= */
document.querySelector('.nav-item[data-panel="logistics"]').addEventListener('click', loadLogistics);
async function loadLogistics(){
  const d = await api('/api/admin/logistics');
  const kpis = [
    {lbl:'В пути (отправлено)', val:d.stats.shipped, ic:'🚚', cls:'blue'},
    {lbl:'Доставлено', val:d.stats.done, ic:'✅', cls:'green'},
    {lbl:'Курьером', val:d.stats.courier, ic:'📦', cls:'amber'},
    {lbl:'Самовывоз', val:d.stats.pickup, ic:'🏬', cls:'purple'},
  ];
  document.getElementById('logisticsKpiGrid').innerHTML = kpis.map(k=>`
    <div class="kpi-card"><div><div class="lbl">${k.lbl}</div><div class="val">${k.val}</div></div><div class="ic ${k.cls}">${k.ic}</div></div>`).join('');

  const tbody = document.getElementById('logisticsTbody');
  tbody.innerHTML = d.shipments.length ? d.shipments.map(s=>`
    <tr>
      <td>№${s.id}</td><td>${s.customerName||'—'}</td>
      <td>${s.deliveryMethod==='pickup'?'Самовывоз':'Курьер'}</td>
      <td>${s.carrier||'—'}</td><td>${s.trackingNumber||'—'}</td>
      <td><span class="pill status-${s.status}">${STATUS_LABELS[s.status]||s.status}</span></td>
    </tr>
  `).join('') : '<tr><td colspan="6" style="color:var(--muted); text-align:center;">Отправлений пока нет</td></tr>';
}
