const TOKEN = sessionStorage.getItem('boyou_admin_token');
if(!TOKEN){ location.href = '/admin.html'; }

const params = new URLSearchParams(location.search);
let productId = params.get('id') ? Number(params.get('id')) : null;
let ALL_PRODUCTS = [];
let CATS_FALLBACK = ["Клей и герметики","Скотч и лента","Праймеры и активаторы","Расходники для ДД","Пистолеты и присоски","Ножи и лезвия","Стамески","Съёмники и инструменты","Струна и инструменты","Молдинги и защита","Оборудование"];
let currentCharacteristics = [];

function api(path, opts={}){
  opts.headers = Object.assign({'Content-Type':'application/json'}, opts.headers||{}, {'Authorization':'Bearer '+TOKEN});
  return fetch(path, opts).then(async r => {
    if(r.status === 401){ sessionStorage.removeItem('boyou_admin_token'); location.href='/admin.html'; throw new Error('unauthorized'); }
    const data = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(data.error || 'error');
    return data;
  });
}
function fmt(n){ return Number(n||0).toLocaleString('ru-RU'); }
function esc(s){ return (s||'').replace(/"/g,'&quot;'); }

async function boot(){
  ALL_PRODUCTS = await api('/api/admin/products');
  let product = null;
  if(productId){
    product = ALL_PRODUCTS.find(p=>p.id===productId);
    if(!product){ document.getElementById('app').innerHTML = '<div class="loading">Товар не найден. <a href="/admin.html">← в админку</a></div>'; return; }
  }
  renderShell(product);
}

const TABS = [
  {key:'main', label:'Основное'},
  {key:'chars', label:'Характеристики'},
  {key:'desc', label:'Описание'},
  {key:'media', label:'Фото и видео'},
  {key:'docs', label:'Документы'},
  {key:'seo', label:'SEO'},
  {key:'stock', label:'Склад'},
  {key:'history', label:'История изменений'},
];

function renderShell(p){
  currentCharacteristics = p && Array.isArray(p.characteristics) ? p.characteristics.map(c=>({...c})) : [];
  const isNewProduct = !p;
  const cats = [...new Set(ALL_PRODUCTS.map(x=>x.category))];
  const catOptions = (cats.length?cats:CATS_FALLBACK);

  const idx = p ? ALL_PRODUCTS.findIndex(x=>x.id===p.id) : -1;
  const prevP = idx>0 ? ALL_PRODUCTS[idx-1] : null;
  const nextP = (idx>=0 && idx<ALL_PRODUCTS.length-1) ? ALL_PRODUCTS[idx+1] : null;

  document.getElementById('app').innerHTML = `
    <div class="topbar">
      <div class="topbar-row1 crumbs">
        <a href="/admin.html">Каталог товаров</a> ${p ? `› <a href="/admin.html">${p.category}</a> › ${p.name}` : '› Новый товар'}
      </div>
      <div class="topbar-row2">
        <div class="ptitle-wrap">
          <div class="ptitle">${p ? p.name : 'Новый товар'}</div>
          ${p ? `<span class="status-chip ${p.published?'on':'off'}">${p.published?'Опубликован':'Черновик'}</span>` : ''}
        </div>
        <div class="actions">
          ${p ? `<a class="btn" href="/product.html?id=${p.id}" target="_blank">Просмотреть на сайте ↗</a>` : ''}
          <button class="btn" id="prevBtn" ${prevP?'':'disabled'}>‹</button>
          <button class="btn" id="nextBtn" ${nextP?'':'disabled'}>›</button>
          ${p ? `<button class="btn" id="dupBtn">Дублировать</button>` : ''}
          <button class="btn primary" id="saveBtn">Сохранить</button>
        </div>
      </div>
    </div>

    <div class="tabs" id="tabsBar">
      ${TABS.map((t,i)=>`<div class="tab-btn ${i===0?'active':''}" data-tab="${t.key}">${t.label}</div>`).join('')}
    </div>

    <div class="layout">
      <div class="main-col">
        <div class="tab-pane active" data-pane="main">
          <div class="card-box">
            <h3>Основная информация</h3>
            <div class="row2">
              <div class="field"><label>Название</label><input type="text" id="pfName" value="${esc(p?.name)}"></div>
              <div class="field"><label>Категория</label><select id="pfCategory">${catOptions.map(c=>`<option value="${c}" ${p&&p.category===c?'selected':''}>${c}</option>`).join('')}<option value="__new__">+ Новая категория...</option></select></div>
            </div>
            <div class="row2">
              <div class="field"><label>Бренд</label><input type="text" id="pfBrand" value="${esc(p?.brand)||'BOYOU'}"></div>
              <div class="field"><label>Подкатегория</label><input type="text" id="pfSubcategory" value="${esc(p?.subcategory)}"></div>
            </div>
            <div class="row2">
              <div class="field"><label>Артикул (SKU)</label><input type="text" id="pfSku" value="${esc(p?.sku)}"></div>
              <div class="field"><label>Штрихкод</label><input type="text" id="pfBarcode" value="${esc(p?.barcode)}"></div>
            </div>
            <div class="field"><label>Краткая характеристика (строка под названием)</label><input type="text" id="pfSpec" value="${esc(p?.spec)}"></div>
          </div>
        </div>

        <div class="tab-pane" data-pane="chars">
          <div class="card-box">
            <h3>Характеристики товара</h3>
            <div id="charRows"></div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn small" id="addCharRow" type="button">+ Добавить строку</button>
              <button class="btn small" id="addStandardCharsBtn" type="button">+ Добавить стандартный набор</button>
            </div>
          </div>
        </div>

        <div class="tab-pane" data-pane="desc">
          <div class="card-box">
            <h3>Полное описание</h3>
            <div class="rte-toolbar">
              <button type="button" data-cmd="bold"><b>B</b></button>
              <button type="button" data-cmd="italic"><i>I</i></button>
              <button type="button" data-cmd="underline"><u>U</u></button>
              <button type="button" data-cmd="insertUnorderedList">• ⁝</button>
              <button type="button" data-cmd="insertOrderedList">1. ⁝</button>
              <button type="button" data-cmd="createLink">🔗</button>
              <button type="button" data-cmd="removeFormat">✕</button>
            </div>
            <div class="rte-content" id="descEditor" contenteditable="true">${p?.description || ''}</div>
          </div>
        </div>

        <div class="tab-pane" data-pane="media">
          <div class="card-box">
            <h3>Главное фото</h3>
            <div class="gallery-grid"><div class="gitem main"><img id="mainImgPreview" src="${p?.img || 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22><rect width=%22100%25%22 height=%22100%25%22 fill=%22%23eee%22/></svg>'}"><span class="tag">главное</span></div></div>
            <input type="file" id="mainImageFile" accept="image/*">
          </div>
          <div class="card-box" id="galleryCard" style="${isNewProduct?'opacity:.5;':''}">
            <h3>Дополнительные фото (галерея)</h3>
            ${isNewProduct ? '<p style="color:var(--muted); font-size:12px;">Сохраните товар, чтобы добавить фото в галерею.</p>' : ''}
            <div class="gallery-grid" id="galleryThumbs"></div>
            <input type="file" id="galleryFile" accept="image/*" ${isNewProduct?'disabled':''}>
          </div>
          <div class="card-box">
            <h3>Видео</h3>
            <div class="field"><label>Ссылка для встраивания (например, YouTube embed)</label><input type="text" id="pfVideo" value="${esc(p?.video)}" placeholder="https://www.youtube.com/embed/..."></div>
          </div>
        </div>

        <div class="tab-pane" data-pane="docs">
          <div class="card-box" style="${isNewProduct?'opacity:.5;':''}">
            <h3>Документы (PDF)</h3>
            ${isNewProduct ? '<p style="color:var(--muted); font-size:12px;">Сохраните товар, чтобы прикреплять документы.</p>' : ''}
            <div id="docsList"></div>
            <input type="file" id="docFile" accept="application/pdf" ${isNewProduct?'disabled':''}>
          </div>
        </div>

        <div class="tab-pane" data-pane="seo">
          <div class="card-box">
            <h3>SEO</h3>
            <div class="field"><label>Meta Title</label><input type="text" id="pfMetaTitle" value="${esc(p?.metaTitle)}"></div>
            <div class="field"><label>Meta Description</label><textarea id="pfMetaDescription" style="min-height:80px;">${p?.metaDescription||''}</textarea></div>
            <div class="field"><label>Ключевые слова (через запятую)</label><input type="text" id="pfMetaKeywords" value="${esc(p?.metaKeywords)}" placeholder="полиуретановый клей, вклейка автостекла, boyou"></div>
          </div>
        </div>

        <div class="tab-pane" data-pane="stock">
          <div class="card-box">
            <h3>Склад</h3>
            <div class="row2">
              <div class="field"><label>Остаток, шт</label><input type="number" id="pfStock" value="${p?.stock ?? 100}"></div>
              <div class="field"><label>Минимальный остаток (порог «заканчивается»)</label><input type="number" id="pfMinStock" value="${p?.minStock ?? 5}"></div>
            </div>
            <div class="row2">
              <div class="field"><label>Вес</label><input type="text" id="pfWeight" value="${esc(p?.weight)}" placeholder="например, 0.6 кг"></div>
              <div class="field"><label>Размеры</label><input type="text" id="pfDimensions" value="${esc(p?.dimensions)}" placeholder="например, 25×5×5 см"></div>
            </div>
          </div>
          <div class="card-box">
            <h3>Срок годности</h3>
            <div class="row2">
              <div class="field"><label>Дата производства</label><input type="date" id="pfManufactureDate" value="${p?.manufactureDate || ''}"></div>
              <div class="field"><label>Срок годности, месяцев</label><input type="number" id="pfShelfLifeMonths" value="${p?.shelfLifeMonths ?? ''}" placeholder="например, 12"></div>
            </div>
            <div id="expiryPreview" style="font-family:var(--mono); font-size:12.5px; color:var(--muted);">
              ${p?.expiryDate ? `Годен до: <b style="color:var(--text);">${new Date(p.expiryDate).toLocaleDateString('ru-RU')}</b>` : 'Укажите дату производства и срок, чтобы увидеть дату окончания годности'}
            </div>
          </div>
        </div>

        <div class="tab-pane" data-pane="history">
          <div class="card-box">
            <h3>История изменений</h3>
            <div id="historyList">${isNewProduct?'<p style="color:var(--muted); font-size:12px;">История появится после сохранения товара.</p>':'<p class="loading">Загрузка...</p>'}</div>
          </div>
        </div>
      </div>

      <div class="side-col">
        <div class="card-box">
          <h3>Наличие на складе</h3>
          <div class="stat-row"><span>Остаток</span><b class="green" id="sideStock">${p?.stock ?? 100}</b></div>
          <div class="stat-row"><span>Мин. остаток</span><b id="sideMinStock">${p?.minStock ?? 5}</b></div>
        </div>
        <div class="card-box">
          <h3>Цены</h3>
          <div class="field"><label>Розничная (наличная), ₽</label><input type="number" id="pfCash" value="${p?.cash ?? ''}"></div>
          <div class="field"><label>Цена с НДС, ₽</label><input type="number" id="pfVat" value="${p?.vat ?? ''}"></div>
          <div class="field"><label>Старая цена, ₽ (необязательно — для отображения скидки «Акция»)</label><input type="number" id="pfOldPrice" value="${p?.oldPrice ?? ''}" placeholder="оставьте пустым, если акции нет"></div>
          <div class="discount-note">Оптовые скидки за количество настраиваются отдельно, для всех товаров сразу: <a href="/admin.html">раздел «Акции и скидки»</a>.</div>
        </div>
        <div class="card-box">
          <h3>Статус товара</h3>
          <div class="toggle-row"><span>Опубликован на сайте</span><label class="switch"><input type="checkbox" id="pfPublished" ${(p?.published!==false)?'checked':''}><span class="slider"></span></label></div>
          <div class="toggle-row"><span>ХИТ (топ, золотая рамка)</span><label class="switch"><input type="checkbox" id="pfFeatured" ${p?.featured?'checked':''}><span class="slider"></span></label></div>
          <div class="toggle-row"><span>Новинка</span><label class="switch"><input type="checkbox" id="pfIsNew" ${p?.isNew?'checked':''}><span class="slider"></span></label></div>
        </div>
        ${p ? `<div class="card-box"><button class="btn" id="deleteBtn" style="width:100%; color:var(--red); border-color:var(--red);">Удалить товар</button></div>` : ''}
      </div>
    </div>
  `;

  wireTabs();
  wireRTE();
  wireCharRows();
  wireStandardChars();
  wireMainImage();
  if(p){ wireGallery(p); wireDocs(p); loadHistory(p.id); }
  wireStockLiveUpdate();
  wireShelfLife();
  wireCategorySelect();
  wireTopActions(p, prevP, nextP);
  document.getElementById('saveBtn').onclick = () => saveProduct(p);
}

function wireTabs(){
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(pn=>pn.classList.remove('active'));
      btn.classList.add('active');
      document.querySelector(`.tab-pane[data-pane="${btn.dataset.tab}"]`).classList.add('active');
    };
  });
}

function wireRTE(){
  document.querySelectorAll('.rte-toolbar button').forEach(btn=>{
    btn.onclick = () => {
      const cmd = btn.dataset.cmd;
      if(cmd === 'createLink'){
        const url = prompt('Ссылка (https://...)');
        if(url) document.execCommand(cmd, false, url);
      } else {
        document.execCommand(cmd, false, null);
      }
      document.getElementById('descEditor').focus();
    };
  });
}

function wireCharRows(){
  renderCharRows();
  document.getElementById('addCharRow').onclick = () => { currentCharacteristics.push({name:'', value:''}); renderCharRows(); };
}
function renderCharRows(){
  const wrap = document.getElementById('charRows');
  wrap.innerHTML = '';
  if(!currentCharacteristics.length){
    wrap.innerHTML = '<p style="color:var(--muted); font-size:12.5px; margin-bottom:10px;">Характеристик пока нет.</p>';
  }
  currentCharacteristics.forEach((c,i)=>{
    const row = document.createElement('div');
    row.className = 'char-row';
    row.innerHTML = `<input type="text" placeholder="Параметр (например, Объём)" value="${esc(c.name)}">
      <input type="text" placeholder="Значение (например, 600 мл)" value="${esc(c.value)}">
      <button type="button" class="btn small">×</button>`;
    const [nameInput, valueInput] = row.querySelectorAll('input');
    nameInput.addEventListener('input', ()=> currentCharacteristics[i].name = nameInput.value);
    valueInput.addEventListener('input', ()=> currentCharacteristics[i].value = valueInput.value);
    row.querySelector('button').onclick = () => { currentCharacteristics.splice(i,1); renderCharRows(); };
    wrap.appendChild(row);
  });
}

let pendingMainImg = null;
function wireMainImage(){
  document.getElementById('mainImageFile').addEventListener('change', function(){
    const file = this.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const size=500, canvas=document.createElement('canvas'); canvas.width=size; canvas.height=size;
        const ctx = canvas.getContext('2d'); const m=Math.min(img.width,img.height);
        ctx.fillStyle='#fff'; ctx.fillRect(0,0,size,size);
        ctx.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size);
        pendingMainImg = canvas.toDataURL('image/jpeg',0.82);
        document.getElementById('mainImgPreview').src = pendingMainImg;
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function wireGallery(p){
  renderGalleryThumbs(p);
  document.getElementById('galleryFile').addEventListener('change', function(){
    const file = this.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = async () => {
        const size=600, canvas=document.createElement('canvas'); canvas.width=size; canvas.height=size;
        const ctx = canvas.getContext('2d'); const m=Math.min(img.width,img.height);
        ctx.fillStyle='#fff'; ctx.fillRect(0,0,size,size);
        ctx.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size);
        const dataUrl = canvas.toDataURL('image/jpeg',0.82);
        const updated = await api(`/api/admin/products/${p.id}/images`, {method:'POST', body: JSON.stringify({imageDataUrl:dataUrl})});
        renderGalleryThumbs(updated);
        this.value = '';
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
function renderGalleryThumbs(p){
  const wrap = document.getElementById('galleryThumbs');
  const images = (p.images||[]).slice(1); // first image is the "main" one shown separately
  wrap.innerHTML = images.length ? images.map((im,i)=>`
    <div class="gitem"><img src="${im}"><button type="button" data-i="${i+1}">×</button></div>
  `).join('') : '<p style="color:var(--muted); font-size:12px;">Пока нет доп. фото</p>';
  wrap.querySelectorAll('button').forEach(btn=>{
    btn.onclick = async () => {
      const updated = await api(`/api/admin/products/${p.id}/images/${btn.dataset.i}`, {method:'DELETE'});
      renderGalleryThumbs(updated);
    };
  });
}

function wireDocs(p){
  renderDocsList(p);
  document.getElementById('docFile').addEventListener('change', function(){
    const file = this.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = async e => {
      const updated = await api(`/api/admin/products/${p.id}/documents`, {method:'POST', body: JSON.stringify({name:file.name, fileDataUrl:e.target.result})});
      renderDocsList(updated);
      this.value = '';
    };
    reader.readAsDataURL(file);
  });
}
function renderDocsList(p){
  const wrap = document.getElementById('docsList');
  const docs = p.documents || [];
  wrap.innerHTML = docs.length ? docs.map((d,i)=>`
    <div class="doc-row"><a href="${d.url}" target="_blank">📄 ${d.name}</a><button type="button" class="btn small" data-i="${i}">Удалить</button></div>
  `).join('') : '<p style="color:var(--muted); font-size:12px;">Документов пока нет</p>';
  wrap.querySelectorAll('button').forEach(btn=>{
    btn.onclick = async () => {
      const updated = await api(`/api/admin/products/${p.id}/documents/${btn.dataset.i}`, {method:'DELETE'});
      renderDocsList(updated);
    };
  });
}

async function loadHistory(id){
  const events = await api(`/api/admin/products/${id}/history`);
  const wrap = document.getElementById('historyList');
  if(!events.length){ wrap.innerHTML = '<p style="color:var(--muted); font-size:12.5px;">Изменений пока не зафиксировано.</p>'; return; }
  wrap.innerHTML = `<table class="hist">${events.map(e=>`<tr><td class="t">${new Date(e.at).toLocaleString('ru-RU')}</td><td>${e.text}</td></tr>`).join('')}</table>`;
}

function wireStockLiveUpdate(){
  document.getElementById('pfStock').addEventListener('input', function(){ document.getElementById('sideStock').textContent = this.value; });
  document.getElementById('pfMinStock').addEventListener('input', function(){ document.getElementById('sideMinStock').textContent = this.value; });
}

function updateExpiryPreview(){
  const dateVal = document.getElementById('pfManufactureDate').value;
  const months = Number(document.getElementById('pfShelfLifeMonths').value);
  const el = document.getElementById('expiryPreview');
  if(!dateVal || !months){ el.innerHTML = 'Укажите дату производства и срок, чтобы увидеть дату окончания годности'; return; }
  const d = new Date(dateVal);
  d.setMonth(d.getMonth() + months);
  el.innerHTML = `Годен до: <b style="color:var(--text);">${d.toLocaleDateString('ru-RU')}</b>`;
}
function wireShelfLife(){
  document.getElementById('pfManufactureDate').addEventListener('input', updateExpiryPreview);
  document.getElementById('pfShelfLifeMonths').addEventListener('input', updateExpiryPreview);
}

const STANDARD_CHARACTERISTICS = ['Тип продукта','Запах','Объём','Время схватывания','Полное отверждение','Цвет','Применение','Прочность на сдвиг','Температурная стойкость','Страна производства','Гарантия'];
function wireStandardChars(){
  document.getElementById('addStandardCharsBtn').onclick = () => {
    const existingNames = currentCharacteristics.map(c=>c.name);
    STANDARD_CHARACTERISTICS.forEach(name=>{
      if(!existingNames.includes(name)) currentCharacteristics.push({name, value:''});
    });
    renderCharRows();
  };
}

function wireCategorySelect(){
  document.getElementById('pfCategory').addEventListener('change', function(){
    if(this.value === '__new__'){
      const name = prompt('Название новой категории:');
      if(name && name.trim()){
        const opt = document.createElement('option'); opt.value = name.trim(); opt.textContent = name.trim(); opt.selected = true;
        this.insertBefore(opt, this.lastElementChild);
      } else { this.selectedIndex = 0; }
    }
  });
}

function wireTopActions(p, prevP, nextP){
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  if(prevBtn) prevBtn.onclick = () => { if(prevP) location.href = '/product-edit.html?id='+prevP.id; };
  if(nextBtn) nextBtn.onclick = () => { if(nextP) location.href = '/product-edit.html?id='+nextP.id; };
  const dupBtn = document.getElementById('dupBtn');
  if(dupBtn) dupBtn.onclick = async () => {
    const copy = await api(`/api/admin/products/${p.id}/duplicate`, {method:'POST'});
    location.href = '/product-edit.html?id='+copy.id;
  };
  const delBtn = document.getElementById('deleteBtn');
  if(delBtn) delBtn.onclick = async () => {
    if(!confirm('Удалить этот товар навсегда?')) return;
    await api(`/api/admin/products/${p.id}`, {method:'DELETE'});
    location.href = '/admin.html';
  };
}

async function saveProduct(p){
  const saveBtn = document.getElementById('saveBtn');
  saveBtn.disabled = true; saveBtn.textContent = 'Сохранение...';
  const payload = {
    name: document.getElementById('pfName').value.trim(),
    category: document.getElementById('pfCategory').value,
    brand: document.getElementById('pfBrand').value.trim(),
    subcategory: document.getElementById('pfSubcategory').value.trim(),
    sku: document.getElementById('pfSku').value.trim(),
    barcode: document.getElementById('pfBarcode').value.trim(),
    spec: document.getElementById('pfSpec').value.trim(),
    description: document.getElementById('descEditor').innerHTML,
    video: document.getElementById('pfVideo').value.trim(),
    metaTitle: document.getElementById('pfMetaTitle').value.trim(),
    metaDescription: document.getElementById('pfMetaDescription').value.trim(),
    metaKeywords: document.getElementById('pfMetaKeywords').value.trim(),
    stock: Number(document.getElementById('pfStock').value)||0,
    minStock: Number(document.getElementById('pfMinStock').value)||5,
    weight: document.getElementById('pfWeight').value.trim(),
    dimensions: document.getElementById('pfDimensions').value.trim(),
    manufactureDate: document.getElementById('pfManufactureDate').value,
    shelfLifeMonths: Number(document.getElementById('pfShelfLifeMonths').value) || null,
    cash: Number(document.getElementById('pfCash').value)||0,
    oldPrice: document.getElementById('pfOldPrice').value ? Number(document.getElementById('pfOldPrice').value) : null,
    vat: Number(document.getElementById('pfVat').value)||0,
    published: document.getElementById('pfPublished').checked,
    featured: document.getElementById('pfFeatured').checked,
    isNew: document.getElementById('pfIsNew').checked,
    characteristics: currentCharacteristics.filter(c=>c.name.trim()||c.value.trim()),
  };
  if(pendingMainImg) payload.imageDataUrl = pendingMainImg;
  if(!payload.name){ alert('Укажите название товара'); saveBtn.disabled=false; saveBtn.textContent='Сохранить'; return; }

  try{
    if(p){
      await api('/api/admin/products/'+p.id, {method:'PUT', body: JSON.stringify(payload)});
      await boot();
    } else {
      const created = await api('/api/admin/products', {method:'POST', body: JSON.stringify(payload)});
      location.href = '/product-edit.html?id='+created.id;
      return;
    }
  } catch(e){
    alert('Не удалось сохранить: ' + e.message);
  }
  saveBtn.disabled = false; saveBtn.textContent = 'Сохранить';
}

boot();
