let token=sessionStorage.getItem('boyouadmintoken')||'';
let PRODUCTS=[],CATS=[],PF={id:null,images:[]},SM={id:0,type:'in'};
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(u,m,d){const r=await fetch(u,{method:m||'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:d?JSON.stringify(d):undefined});const x=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401&&token){token='';sessionStorage.removeItem('boyouadmintoken')}throw new Error(x.error||'Ошибка')}return x}
async function login(){try{const d=await api('/api/admin/login','POST',{email:email.value,password:password.value});token=d.token;sessionStorage.setItem('boyouadmintoken',token);show('dashboard')}catch(e){err.textContent=e.message}}
async function logout(){try{await api('/api/admin/logout','POST')}catch(e){}token='';sessionStorage.removeItem('boyouadmintoken');location.reload()}
const inp='width:100%;padding:11px;border:1px solid #E5E7EB;border-radius:10px;margin:6px 0 14px;font:inherit;background:#fff';
const lbl='font-weight:700;font-size:13.5px;display:block';
const hint='font-weight:400;color:#6B7280;font-size:12.5px';
const sbtn='padding:8px 11px;font-size:13px';

function openModal(html,w){let m=document.getElementById('modal');if(!m){m=document.createElement('div');m.id='modal';m.style.cssText='position:fixed;inset:0;background:rgba(10,15,20,.6);z-index:200;overflow:auto;padding:24px 12px';document.body.appendChild(m)}m.innerHTML='<div style="background:#fff;border-radius:18px;max-width:'+(w||860)+'px;margin:0 auto;padding:26px">'+html+'</div>';m.style.display='block'}
function closeModal(){const m=document.getElementById('modal');if(m)m.style.display='none'}
function resizeImage(file,max){max=max||1400;return new Promise(res=>{const fr=new FileReader();fr.onload=()=>{const img=new Image();img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.86))};img.onerror=()=>res('');img.src=fr.result};fr.onerror=()=>res('');fr.readAsDataURL(file)})}

function linesToLinks(t){return t.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf('|');return i<0?{label:l,url:'#'}:{label:l.slice(0,i).trim(),url:l.slice(i+1).trim()||'#'}})}
function linksToLines(a){return (a||[]).map(l=>l.label+' | '+l.url).join('\n')}
function colsToText(c){return (c||[]).map(x=>'## '+x.title+'\n'+linksToLines(x.links)).join('\n')}
function textToCols(t){const cols=[];let cur=null;t.split('\n').forEach(l=>{l=l.trim();if(!l)return;if(l.startsWith('##')){cur={title:l.replace(/^#+\s*/,''),links:[]};cols.push(cur)}else if(cur){cur.links.push(...linesToLinks(l))}});return cols}
function specsToText(a){return (a||[]).map(r=>r[0]+' | '+r[1]).join('\n')}
function textToSpecs(t){return t.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf('|');return i<0?null:[l.slice(0,i).trim(),l.slice(i+1).trim()]}).filter(r=>r&&r[0]&&r[1])}

async function showSection(t){document.getElementById('login').style.display='none';document.getElementById('panel').style.display='block';const c=document.getElementById('content');
try{
if(t==='products'){[PRODUCTS,CATS]=await Promise.all([api('/api/admin/products'),api('/api/admin/categories')]);renderProductsPage()}
if(t==='stock'){[PRODUCTS,CATS]=await Promise.all([api('/api/admin/products'),api('/api/admin/categories')]);renderStockPage()}
if(t==='cats'){const c2=await api('/api/admin/categories');c.innerHTML='<div class="section-head"><h2>Категории</h2><button class="btn btn-primary" onclick="addCat()">Добавить</button></div><div class="grid">'+c2.map(x=>`<div class="card"><div class="body"><h3>${esc(x.icon)} ${esc(x.name)}</h3><div><button class="btn btn-light" onclick="renameCat(${x.id})">Переименовать</button> <button class="btn btn-light" onclick="del('/api/admin/categories/${x.id}','cats')">Удалить</button></div></div></div>`).join('')+'</div>'}
if(t==='banners'){await renderBannersAdmin()}
if(t==='promos'){await renderPromosAdmin()}
if(t==='dashboard'){await renderDashboard()}
if(t==='pages'){await renderPagesAdmin()}
if(t==='orders'){await renderOrdersAdmin()}
if(t==='password'){c.innerHTML=`<div class="section-head"><h2>Смена пароля</h2></div><div class="card" style="max-width:460px;padding:24px"><label style="${lbl}">Текущий пароль<input id="op" type="password" style="${inp}"></label><label style="${lbl}">Новый пароль (не короче 8 символов)<input id="np" type="password" style="${inp}"></label><button class="btn btn-primary" onclick="changePass()">Сохранить</button><p id="pmsg"></p></div>`}
if(t==='layout'){const s=await api('/api/admin/settings');renderLayout(s)}
}catch(e){if(!token){location.reload()}else{c.innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}}}

/* ---------- PRODUCTS ---------- */
function catName(id){const c=CATS.find(x=>x.id===id);return c?c.name:'Без категории'}
function renderProductsPage(){const c=document.getElementById('content');
c.innerHTML=`<div class="section-head"><div><h2>Товары</h2><p id="pcount"></p></div><button class="btn btn-primary" onclick="openProduct(0)">+ Добавить товар</button></div>
<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px"><input id="psearch" placeholder="Поиск по названию или артикулу" oninput="renderProductList()" style="flex:1;min-width:220px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><select id="pcat" onchange="renderProductList()" style="padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><option value="0">Все категории</option>${CATS.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div><div class="grid" id="plist"></div>`;
renderProductList()}
function renderProductList(){const q=(document.getElementById('psearch').value||'').toLowerCase().trim();const cat=+document.getElementById('pcat').value||0;
const list=PRODUCTS.filter(p=>(!cat||p.categoryId===cat)&&(!q||(p.name+' '+(p.sku||'')).toLowerCase().includes(q)));
document.getElementById('pcount').textContent='Показано '+list.length+' из '+PRODUCTS.length;
document.getElementById('plist').innerHTML=list.map(x=>{const img=x.image||(x.images&&x.images[0])||'';return `<div class="card" style="${x.active?'':'opacity:.6'}"><div class="media">${img?`<img src="${esc(img)}" alt="">`:'📦'}</div><div class="body"><span class="sku">${esc(x.sku||'без артикула')} · ${esc(catName(x.categoryId))}</span><h3>${esc(x.name)}</h3><p>${money(x.price)} · на складе: ${x.stock}${x.active?'':' · <b>скрыт</b>'}</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-light" style="${sbtn}" onclick="openProduct(${x.id})">Изменить</button><button class="btn btn-light" style="${sbtn}" onclick="toggleProduct(${x.id})">${x.active?'Скрыть':'Показать'}</button><button class="btn btn-light" style="${sbtn}" onclick="dupProduct(${x.id})">Копия</button><button class="btn btn-light" style="${sbtn};color:#DC2626" onclick="delProduct(${x.id})">Удалить</button></div></div></div>`}).join('')||'<p>Ничего не найдено. Если каталог пуст, откройте раздел «Склад» и нажмите «Загрузить каталог BOYOU».</p>'}
async function toggleProduct(id){const p=PRODUCTS.find(x=>x.id===id);await api('/api/admin/products/'+id,'PUT',{active:!p.active});show('products')}
async function dupProduct(id){const p=PRODUCTS.find(x=>x.id===id);const d={...p,name:p.name+' (копия)',sku:'',active:false,stock:0};delete d.id;await api('/api/admin/products','POST',d);show('products')}
async function delProduct(id){const p=PRODUCTS.find(x=>x.id===id);if(!confirm('Удалить товар «'+p.name+'»?'))return;await api('/api/admin/products/'+id,'DELETE');show('products')}

function openProduct(id){const x=PRODUCTS.find(p=>p.id===id)||{};PF={id:x.id||null,images:x.images&&x.images.length?[...x.images]:(x.image?[x.image]:[])};
const g=(k,d)=>esc(x[k]!==undefined&&x[k]!==null?x[k]:(d||''));
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px"><h2 style="margin:0">${x.id?'Изменить товар':'Новый товар'}</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div>
<label style="${lbl}">Название *<input id="f_name" value="${g('name')}" style="${inp}"></label>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><label style="${lbl}">Артикул / код<input id="f_sku" value="${g('sku')}" style="${inp}"></label>
<label style="${lbl}">Категория<select id="f_cat" style="${inp}">${CATS.map(c=>`<option value="${c.id}" ${c.id===x.categoryId?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
<label style="${lbl}">Цена продажи, ₽<input id="f_price" type="number" min="0" value="${g('price',0)}" style="${inp}"></label>
<label style="${lbl}">Старая цена, ₽ <span style="${hint}">(необязательно)</span><input id="f_old" type="number" min="0" value="${x.oldPrice||''}" style="${inp}"></label>
<label style="${lbl}">Закупочная цена, ₽ <span style="${hint}">(видна только вам)</span><input id="f_cost" type="number" min="0" value="${g('cost',0)}" style="${inp}"></label>
<label style="${lbl}">Метка на сайте<select id="f_badge" style="${inp}"><option value="" ${!x.badge?'selected':''}>Без метки</option><option value="hit" ${x.badge==='hit'?'selected':''}>Лидер продаж</option><option value="new" ${x.badge==='new'?'selected':''}>Новинка</option></select></label>
<label style="${lbl}">Остаток, шт. <span style="${hint}">(для приходов и списаний лучше раздел «Склад»)</span><input id="f_stock" type="number" min="0" value="${g('stock',0)}" style="${inp}"></label>
<label style="${lbl}">Минимальный остаток <span style="${hint}">(ниже — предупреждение)</span><input id="f_min" type="number" min="0" value="${g('minStock',5)}" style="${inp}"></label>
<label style="${lbl}">Место на складе<input id="f_loc" value="${g('location')}" placeholder="Стеллаж А, полка 2" style="${inp}"></label>
<label style="${lbl}">Вес<input id="f_weight" value="${g('weight')}" placeholder="350 г" style="${inp}"></label>
<label style="${lbl}">Цвет<input id="f_color" value="${g('color')}" placeholder="Чёрный" style="${inp}"></label>
<label style="${lbl}">Объём<input id="f_volume" value="${g('volume')}" placeholder="310 мл" style="${inp}"></label>
<label style="${lbl}">В упаковке<input id="f_pack" value="${g('pack')}" placeholder="20 шт." style="${inp}"></label></div>
<label style="${lbl}">Краткое описание <span style="${hint}">(показывается в карточке)</span><input id="f_short" value="${g('short')}" style="${inp}"></label>
<label style="${lbl}">Полное описание<textarea id="f_desc" rows="5" style="${inp}">${g('description')}</textarea></label>
<label style="${lbl}">Дополнительные характеристики <span style="${hint}">— по одной в строке: Название | значение</span><textarea id="f_specs" rows="5" placeholder="Назначение | Лобовое стекло" style="${inp}">${esc(specsToText(x.specs))}</textarea></label>
<div style="${lbl}">Фотографии <span style="${hint}">— первая фотография главная (до 10 шт.)</span></div>
<div id="f_photos" style="display:flex;gap:10px;flex-wrap:wrap;margin:10px 0"></div>
<input id="f_files" type="file" accept="image/png,image/jpeg,image/webp" multiple onchange="addPhotos(this)" style="${inp}">
<label style="${lbl};margin-bottom:18px"><input id="f_active" type="checkbox" ${x.id&&!x.active?'':'checked'}> Показывать товар на сайте</label>
<p id="f_err" style="color:#DC2626;font-weight:700"></p>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" id="f_save" onclick="saveProduct()">Сохранить</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`);
renderPhotos()}
function renderPhotos(){const el=document.getElementById('f_photos');if(!el)return;
el.innerHTML=PF.images.map((s,i)=>`<div style="width:120px;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;background:#fff"><div style="position:relative"><img src="${esc(s)}" style="width:120px;height:120px;object-fit:cover">${i===0?'<span style="position:absolute;left:6px;top:6px;background:#FF6A00;color:#fff;font-size:11px;font-weight:800;padding:3px 7px;border-radius:99px">Главное</span>':''}</div><div style="display:flex;justify-content:space-between;padding:6px"><button class="btn btn-light" style="padding:4px 8px" onclick="movePhoto(${i},-1)" ${i===0?'disabled':''}>◀</button><button class="btn btn-light" style="padding:4px 8px" onclick="movePhoto(${i},1)" ${i===PF.images.length-1?'disabled':''}>▶</button><button class="btn btn-light" style="padding:4px 8px;color:#DC2626" onclick="removePhoto(${i})">✕</button></div></div>`).join('')||'<span style="color:#6B7280">Фотографий пока нет</span>'}
function movePhoto(i,d){const j=i+d;if(j<0||j>=PF.images.length)return;[PF.images[i],PF.images[j]]=[PF.images[j],PF.images[i]];renderPhotos()}
function removePhoto(i){PF.images.splice(i,1);renderPhotos()}
async function addPhotos(input){const files=[...input.files];for(const f of files){if(PF.images.length>=10)break;const d=await resizeImage(f,1400);if(d)PF.images.push(d)}input.value='';renderPhotos()}
async function saveProduct(){const g=id=>document.getElementById(id);const err=g('f_err');err.textContent='';
const name=g('f_name').value.trim();if(!name){err.textContent='Укажите название товара';return}
const price=Number(g('f_price').value);if(!(price>=0)){err.textContent='Цена должна быть числом';return}
const data={name,sku:g('f_sku').value.trim(),categoryId:+g('f_cat').value,price,oldPrice:g('f_old').value?Number(g('f_old').value):null,cost:Number(g('f_cost').value)||0,badge:g('f_badge').value,stock:Number(g('f_stock').value)||0,minStock:Number(g('f_min').value)||0,location:g('f_loc').value.trim(),weight:g('f_weight').value.trim(),color:g('f_color').value.trim(),volume:g('f_volume').value.trim(),pack:g('f_pack').value.trim(),short:g('f_short').value.trim(),description:g('f_desc').value.trim(),specs:textToSpecs(g('f_specs').value),images:PF.images,active:g('f_active').checked};
const btn=g('f_save');btn.disabled=true;btn.textContent='Сохраняю…';
try{if(PF.id)await api('/api/admin/products/'+PF.id,'PUT',data);else await api('/api/admin/products','POST',data);closeModal();show('products')}catch(e){err.textContent=e.message;btn.disabled=false;btn.textContent='Сохранить'}}

/* ---------- STOCK (СКЛАД) ---------- */
const TYPE_LABEL={in:'Приход',out:'Расход',set:'Корректировка',order:'Заказ с сайта'};
function stockState(p){const s=Number(p.stock)||0,m=Number(p.minStock)||0;if(s<=0)return{t:'Нет в наличии',c:'#DC2626',bg:'#FEE2E2'};if(s<=m)return{t:'Заканчивается',c:'#B45309',bg:'#FEF3C7'};return{t:'В наличии',c:'#166534',bg:'#DCFCE7'}}
function renderStockPage(){const c=document.getElementById('content');
const units=PRODUCTS.reduce((s,p)=>s+(Number(p.stock)||0),0),val=PRODUCTS.reduce((s,p)=>s+(Number(p.stock)||0)*(Number(p.price)||0),0),valCost=PRODUCTS.reduce((s,p)=>s+(Number(p.stock)||0)*(Number(p.cost)||0),0);
const low=PRODUCTS.filter(p=>(Number(p.stock)||0)>0&&(Number(p.stock)||0)<=(Number(p.minStock)||0)).length,out=PRODUCTS.filter(p=>(Number(p.stock)||0)<=0).length;
const card=(a,b,col)=>`<div class="card" style="padding:16px 18px"><div style="color:#6B7280;font-size:12.5px;font-weight:700">${a}</div><div style="font-size:22px;font-weight:900;${col?'color:'+col:''}">${b}</div></div>`;
c.innerHTML=`<div class="section-head"><div><h2>Склад</h2><p>Остатки, приходы, расходы и история движения товара.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-light" onclick="importCatalog()">Загрузить каталог BOYOU</button><button class="btn btn-light" onclick="exportCsv()">Скачать CSV</button></div></div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:20px">${card('Позиций',PRODUCTS.length)}${card('Единиц на складе',units.toLocaleString('ru-RU'))}${card('Стоимость остатков (по цене продажи)',money(val))}${card('Стоимость остатков (по закупке)',valCost?money(valCost):'—')}${card('Заканчиваются',low,low?'#B45309':'')}${card('Нет в наличии',out,out?'#DC2626':'')}</div>
<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px"><input id="ssearch" placeholder="Поиск по названию или артикулу" oninput="renderStockTable()" style="flex:1;min-width:220px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><select id="sfilter" onchange="renderStockTable()" style="padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><option value="all">Все товары</option><option value="low">Заканчиваются</option><option value="out">Нет в наличии</option></select></div>
<div class="card" style="overflow:auto"><table style="width:100%;border-collapse:collapse;min-width:900px"><thead><tr style="text-align:left;background:#F9FAFB;font-size:12.5px;color:#6B7280"><th style="padding:12px">Артикул</th><th>Товар</th><th>Категория</th><th>Место</th><th style="text-align:right">Остаток</th><th style="text-align:right">Мин.</th><th>Статус</th><th style="padding-right:12px">Действия</th></tr></thead><tbody id="stbody"></tbody></table></div>
<h3 style="margin:28px 0 12px">Последние движения</h3><div class="card" style="overflow:auto"><div id="journal" style="padding:6px 0"></div></div>`;
renderStockTable();loadJournal()}
function renderStockTable(){const q=(document.getElementById('ssearch').value||'').toLowerCase().trim(),f=document.getElementById('sfilter').value;
const list=PRODUCTS.filter(p=>{const s=Number(p.stock)||0,m=Number(p.minStock)||0;if(f==='low'&&!(s>0&&s<=m))return false;if(f==='out'&&s>0)return false;return !q||(p.name+' '+(p.sku||'')).toLowerCase().includes(q)});
document.getElementById('stbody').innerHTML=list.map(p=>{const st=stockState(p);return `<tr style="border-top:1px solid #E5E7EB;font-size:14px"><td style="padding:12px;font-weight:700;white-space:nowrap">${esc(p.sku||'—')}</td><td style="max-width:320px">${esc(p.name)}</td><td>${esc(catName(p.categoryId))}</td><td>${esc(p.location||'—')}</td><td style="text-align:right;font-weight:900">${Number(p.stock)||0}</td><td style="text-align:right;color:#6B7280">${Number(p.minStock)||0}</td><td><span style="background:${st.bg};color:${st.c};padding:4px 9px;border-radius:99px;font-size:12px;font-weight:800;white-space:nowrap">${st.t}</span></td><td style="padding-right:12px;white-space:nowrap"><button class="btn btn-light" style="${sbtn}" onclick="openMove(${p.id},'in')">＋ Приход</button> <button class="btn btn-light" style="${sbtn}" onclick="openMove(${p.id},'out')">− Расход</button> <button class="btn btn-light" style="${sbtn}" onclick="openMove(${p.id},'set')">Пересчёт</button> <button class="btn btn-light" style="${sbtn}" onclick="openStockMeta(${p.id})">⚙</button> <button class="btn btn-light" style="${sbtn}" onclick="openLog(${p.id})">История</button></td></tr>`}).join('')||'<tr><td colspan="8" style="padding:24px;text-align:center;color:#6B7280">Нет товаров. Нажмите «Загрузить каталог BOYOU» или добавьте товар в разделе «Товары».</td></tr>'}
async function loadJournal(){try{const l=await api('/api/admin/stock/log?limit=30');document.getElementById('journal').innerHTML=logTable(l,true)}catch(e){}}
function logTable(l,withName){if(!l.length)return '<p style="padding:18px;color:#6B7280">Движений пока нет.</p>';
return '<table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:640px"><thead><tr style="text-align:left;color:#6B7280;font-size:12.5px"><th style="padding:10px 12px">Дата</th>'+(withName?'<th>Товар</th>':'')+'<th>Операция</th><th style="text-align:right">Изменение</th><th style="text-align:right">Было → стало</th><th>Комментарий</th></tr></thead><tbody>'+l.map(x=>`<tr style="border-top:1px solid #F1F3F5"><td style="padding:10px 12px;white-space:nowrap">${new Date(x.at).toLocaleString('ru-RU')}</td>${withName?`<td>${esc(x.sku)} ${esc(x.name).slice(0,40)}</td>`:''}<td>${esc(TYPE_LABEL[x.type]||x.type)}</td><td style="text-align:right;font-weight:800;color:${x.qty>0?'#166534':x.qty<0?'#DC2626':'#6B7280'}">${x.qty>0?'+':''}${x.qty}</td><td style="text-align:right">${x.before} → ${x.after}</td><td>${esc(x.note||'')}</td></tr>`).join('')+'</tbody></table>'}
function openMove(id,type){SM={id,type};const p=PRODUCTS.find(x=>x.id===id);const titles={in:'Приход товара',out:'Расход / списание',set:'Пересчёт (задать точный остаток)'};
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 style="margin:0">${titles[type]}</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div><p style="color:#6B7280;margin:0 0 18px">${esc(p.sku||'')} · ${esc(p.name)}<br>Сейчас на складе: <b>${Number(p.stock)||0}</b></p>
<label style="${lbl}">${type==='set'?'Новый остаток, шт.':'Количество, шт.'}<input id="m_qty" type="number" min="${type==='set'?0:1}" style="${inp}" autofocus></label>
<label style="${lbl}">Комментарий <span style="${hint}">(поставщик, причина, номер накладной)</span><input id="m_note" style="${inp}"></label>
<p id="m_err" style="color:#DC2626;font-weight:700"></p><div style="display:flex;gap:10px"><button class="btn btn-primary" onclick="submitMove()">Сохранить</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,520)}
async function submitMove(){const qty=document.getElementById('m_qty').value;if(qty===''){document.getElementById('m_err').textContent='Укажите количество';return}
try{await api('/api/admin/stock/move','POST',{productId:SM.id,type:SM.type,qty:Number(qty),note:document.getElementById('m_note').value});closeModal();show('stock')}catch(e){document.getElementById('m_err').textContent=e.message}}
function openStockMeta(id){const p=PRODUCTS.find(x=>x.id===id);
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 style="margin:0">Параметры склада</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div><p style="color:#6B7280;margin:0 0 18px">${esc(p.sku||'')} · ${esc(p.name)}</p>
<label style="${lbl}">Минимальный остаток <span style="${hint}">(ниже — статус «Заканчивается»)</span><input id="s_min" type="number" min="0" value="${Number(p.minStock)||0}" style="${inp}"></label>
<label style="${lbl}">Место на складе<input id="s_loc" value="${esc(p.location||'')}" placeholder="Стеллаж А, полка 2" style="${inp}"></label>
<label style="${lbl}">Закупочная цена, ₽<input id="s_cost" type="number" min="0" value="${Number(p.cost)||0}" style="${inp}"></label>
<label style="${lbl}">Цена продажи, ₽<input id="s_price" type="number" min="0" value="${Number(p.price)||0}" style="${inp}"></label>
<p id="s_err" style="color:#DC2626;font-weight:700"></p><div style="display:flex;gap:10px"><button class="btn btn-primary" onclick="saveStockMeta(${id})">Сохранить</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,520)}
async function saveStockMeta(id){try{await api('/api/admin/products/'+id,'PUT',{minStock:Number(s_min.value)||0,location:s_loc.value.trim(),cost:Number(s_cost.value)||0,price:Number(s_price.value)||0});closeModal();show('stock')}catch(e){document.getElementById('s_err').textContent=e.message}}
async function openLog(id){const p=PRODUCTS.find(x=>x.id===id);const l=await api('/api/admin/stock/log?productId='+id+'&limit=200');
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 style="margin:0">История движения</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div><p style="color:#6B7280;margin:0 0 14px">${esc(p.sku||'')} · ${esc(p.name)}</p><div style="overflow:auto">${logTable(l,false)}</div>`,900)}
async function importCatalog(){if(!confirm('Добавить в каталог товары BOYOU (клеи, наборы, праймер, плёнки)? Уже существующие артикулы пропускаются.\n\nЦены и остатки будут стартовыми — их нужно проверить.'))return;
const removeDemo=confirm('Удалить демо-товары (BY-8500, BY-8501, BY-8508), которые были созданы при первом запуске?');
try{const r=await api('/api/admin/import-catalog','POST',{removeDemo});alert('Добавлено товаров: '+r.addedProducts+'\nДобавлено категорий: '+r.addedCats+'\nПропущено (уже есть): '+r.skipped+'\nУдалено демо-товаров: '+r.removedDemo);show('stock')}catch(e){alert(e.message)}}
function exportCsv(){const rows=[['Артикул','Название','Категория','Остаток','Мин. остаток','Место','Цена продажи','Закупка','Сумма по цене']];PRODUCTS.forEach(p=>rows.push([p.sku||'',p.name,catName(p.categoryId),p.stock||0,p.minStock||0,p.location||'',p.price||0,p.cost||0,(p.stock||0)*(p.price||0)]));
const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='sklad-boyou.csv';a.click()}

/* ---------- HEADER / FOOTER ---------- */
function renderLayout(s){const h=s.header,f=s.footer;const c=document.getElementById('content');
c.innerHTML=`<div class="section-head"><div><h2>Шапка и подвал</h2><p>Изменения появятся на всех страницах сайта после обновления страницы.</p></div><button class="btn btn-primary" onclick="saveLayout()">Сохранить</button></div>
<div class="card" style="padding:24px;margin-bottom:18px"><h3 style="margin-top:0">Шапка сайта</h3>
<label style="${lbl}">Название бренда<input id="h_logoText" value="${esc(h.logoText)}" style="${inp}"></label>
<label style="${lbl}">Буква в логотипе (если нет картинки)<input id="h_logoLetter" value="${esc(h.logoLetter)}" maxlength="3" style="${inp}"></label>
<label style="${lbl}">Картинка логотипа ${h.logoImage?`(сейчас: <a href="${esc(h.logoImage)}" target="_blank">открыть</a>)`:''}<input id="h_logoFile" type="file" accept="image/png,image/jpeg,image/webp" style="${inp}"></label>
${h.logoImage?`<label style="${lbl}"><input id="h_removeLogo" type="checkbox"> Удалить картинку логотипа</label><br>`:''}
<label style="${lbl}">Телефон <span style="${hint}">(можно два номера через запятую)</span><input id="h_phone" value="${esc(h.phone)}" style="${inp}"></label>
<label style="${lbl}">Текст в строке поиска<input id="h_search" value="${esc(h.searchPlaceholder)}" style="${inp}"></label>
<label style="${lbl}">Пункты меню <span style="${hint}">— по одному в строке: Название | ссылка</span><textarea id="h_menu" rows="6" style="${inp}">${esc(linksToLines(h.menu))}</textarea></label>
<label style="${lbl}">Объявление над шапкой<input id="h_notice" value="${esc(h.notice)}" placeholder="Например: Скидка 10% на комплекты до конца месяца" style="${inp}"></label>
<label style="${lbl}"><input id="h_noticeActive" type="checkbox" ${h.noticeActive?'checked':''}> Показывать объявление</label><br>
<label style="${lbl}"><input id="h_showPhone" type="checkbox" ${h.showPhone?'checked':''}> Показывать телефон</label><br>
<label style="${lbl}"><input id="h_showSearch" type="checkbox" ${h.showSearch?'checked':''}> Показывать поиск</label><br>
<label style="${lbl}"><input id="h_showCart" type="checkbox" ${h.showCart?'checked':''}> Показывать корзину</label></div>
<div class="card" style="padding:24px"><h3 style="margin-top:0">Подвал сайта и верхняя полоса с контактами</h3>
<label style="${lbl}">Описание компании<textarea id="f_about" rows="3" style="${inp}">${esc(f.about)}</textarea></label>
<label style="${lbl}">Колонки со ссылками <span style="${hint}">— название колонки начинается с «##», ниже ссылки: Название | ссылка</span><textarea id="f_cols" rows="10" style="${inp}">${esc(colsToText(f.columns))}</textarea></label>
<label style="${lbl}">Телефон <span style="${hint}">(можно два номера через запятую)</span><input id="f_phone" value="${esc(f.phone)}" style="${inp}"></label>
<label style="${lbl}">Email<input id="f_email" value="${esc(f.email)}" style="${inp}"></label>
<label style="${lbl}">Адрес<input id="f_address" value="${esc(f.address)}" style="${inp}"></label>
<label style="${lbl}">Часы работы <span style="${hint}">(показываются и в верхней полосе)</span><input id="f_hours" value="${esc(f.workHours)}" placeholder="Ежедневно с 9:00 до 20:00" style="${inp}"></label>
<label style="${lbl}">Соцсети и мессенджеры <span style="${hint}">— Название | ссылка</span><textarea id="f_socials" rows="4" placeholder="Telegram | https://t.me/..." style="${inp}">${esc(linksToLines(f.socials))}</textarea></label>
<label style="${lbl}">Копирайт<input id="f_copy" value="${esc(f.copyright)}" style="${inp}"></label>
<label style="${lbl}">Нижняя строка справа<input id="f_bottom" value="${esc(f.bottomText)}" style="${inp}"></label></div>
<p id="lmsg" style="font-weight:700"></p>`}
async function saveLayout(){const g=id=>document.getElementById(id);const msg=g('lmsg');
try{const data={header:{logoText:g('h_logoText').value,logoLetter:g('h_logoLetter').value,phone:g('h_phone').value,searchPlaceholder:g('h_search').value,menu:linesToLinks(g('h_menu').value),notice:g('h_notice').value,noticeActive:g('h_noticeActive').checked,showPhone:g('h_showPhone').checked,showSearch:g('h_showSearch').checked,showCart:g('h_showCart').checked},
footer:{about:g('f_about').value,columns:textToCols(g('f_cols').value),phone:g('f_phone').value,email:g('f_email').value,address:g('f_address').value,workHours:g('f_hours').value,socials:linesToLinks(g('f_socials').value),copyright:g('f_copy').value,bottomText:g('f_bottom').value}};
const file=g('h_logoFile').files[0];if(file)data.logoImageDataUrl=await resizeImage(file,600);
if(g('h_removeLogo')&&g('h_removeLogo').checked)data.removeLogoImage=true;
const s=await api('/api/admin/settings','PUT',data);localStorage.removeItem('boyousettings');renderLayout(s);const m=document.getElementById('lmsg');m.style.color='#16A34A';m.textContent='Сохранено. Откройте сайт и обновите страницу (Ctrl+F5).'}catch(e){msg.style.color='#DC2626';msg.textContent=e.message}}

/* ---------- OTHER ---------- */
async function changePass(){const m=document.getElementById('pmsg');try{await api('/api/admin/change-password','POST',{oldPassword:op.value,newPassword:np.value});m.style.color='#16A34A';m.textContent='Пароль изменён.'}catch(e){m.style.color='#DC2626';m.textContent=e.message}}
async function del(u,tab){if(!confirm('Удалить?'))return;try{await api(u,'DELETE');show(tab)}catch(e){alert(e.message)}}
async function addCat(){const n=prompt('Название категории:');if(!n)return;await api('/api/admin/categories','POST',{name:n,icon:'📦'});show('cats')}
async function renameCat(id){const c=(await api('/api/admin/categories')).find(x=>x.id===id);const n=prompt('Новое название:',c.name);if(!n)return;const i=prompt('Иконка (эмодзи):',c.icon);await api('/api/admin/categories/'+id,'PUT',{name:n,icon:i||c.icon});show('cats')}

/* ===================== НАВИГАЦИЯ ===================== */
const TITLES={dashboard:'Обзор магазина',products:'Товары',cats:'Категории',stock:'Склад',orders:'Заказы',pages:'Страницы сайта',banners:'Баннеры на главной',promos:'Промо-карточки',layout:'Шапка и подвал',password:'Смена пароля'};
async function show(t){document.getElementById('login').style.display='none';document.getElementById('panel').style.display='block';
 document.querySelectorAll('.nav').forEach(a=>a.classList.toggle('on',a.dataset.s===t));
 document.getElementById('pageTitle').textContent=TITLES[t]||'';closeSide();
 await showSection(t);refreshBadges();window.scrollTo(0,0)}
function toggleSide(){document.getElementById('side').classList.toggle('open')}
function closeSide(){const s=document.getElementById('side');if(s)s.classList.remove('open')}
async function refreshBadges(){try{const b=await api('/api/admin/badges');const o=document.getElementById('bdOrders'),l=document.getElementById('bdLow');o.textContent=b.newOrders;o.style.display=b.newOrders?'':'none';l.textContent=b.low;l.style.display=b.low?'':'none'}catch(e){}}
const fmt=n=>Number(n||0).toLocaleString('ru-RU');
const STATUS={new:['Новый','#FEF3C7','#B45309'],paid:['Оплачен','#DBEAFE','#1D4ED8'],shipped:['Отправлен','#E0E7FF','#4338CA'],done:['Выполнен','#DCFCE7','#166534'],cancelled:['Отменён','#FEE2E2','#B91C1C']};
const statusPill=s=>{const x=STATUS[s]||[s,'#EEE','#555'];return `<span class="pill" style="background:${x[1]};color:${x[2]}">${esc(x[0])}</span>`};
const dt=iso=>new Date(iso).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'});

/* ===================== ОБЗОР (CRM) ===================== */
let DASH=null,DSORT={k:'month',dir:-1};
async function renderDashboard(){const c=document.getElementById('content');const d=await api('/api/admin/stats');DASH=d;const k=d.kpi;
const kp=(cls,ic,v,l,s)=>`<div class="kpi ${cls}"><div class="kpi-ic">${ic}</div><div><div class="kpi-v">${v}</div><div class="kpi-l">${l}</div>${s?`<div class="kpi-s">${s}</div>`:''}</div></div>`;
const PER=[['day','Сегодня'],['week','7 дней'],['month','30 дней'],['year','Год (365 дней)']];
c.innerHTML=`<div class="kpis">
${kp('','📦',fmt(k.productsActive),'Товаров на сайте','всего в каталоге: '+fmt(k.productsTotal))}
${kp('blue','🧮',fmt(k.units),'Единиц на складе','на сумму '+money(k.stockValue))}
${kp('amber','⚠️',fmt(k.low),'Заканчиваются','ниже минимального остатка')}
${kp('red','🚫',fmt(k.out),'Нет в наличии','остаток 0')}
${kp('green','🛒',fmt(k.newOrders),'Новых заказов','всего заказов: '+fmt(k.ordersTotal))}
${kp('green','💰',money(k.revenueTotal),'Выручка за всё время','без отменённых заказов')}</div>
<div class="periods">${PER.map(([key,label])=>{const p=d.periods[key];return `<div class="per"><h4>Продажи · ${label}</h4><div class="rev">${money(p.revenue)}</div><div class="row"><span>Заказов</span><b>${fmt(p.orders)}</b></div><div class="row"><span>Продано единиц</span><b>${fmt(p.units)}</b></div></div>`}).join('')}</div>
<div class="two-col"><div class="box"><h3>Выручка за 30 дней</h3><div id="chartBox"></div></div><div class="box"><h3>Последние заказы</h3><div id="recentBox"></div></div></div>
<div class="box"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><h3 style="margin:0">Остатки и продажи по товарам</h3><input class="search" id="dsearch" placeholder="Поиск по названию или артикулу" oninput="renderDashTable()"></div><div class="scroll" id="dtable"></div><p style="color:var(--mut);font-size:12.5px;margin:12px 0 0">Периоды считаются скользящими: «7 дней» — с учётом сегодняшнего дня. Отменённые заказы не учитываются. Для прихода и списания товара откройте раздел «Склад».</p></div>`;
drawChart(d.chart);
document.getElementById('recentBox').innerHTML=d.recentOrders.length?`<table class="tbl"><tbody>${d.recentOrders.map(o=>`<tr style="cursor:pointer" onclick="show('orders')"><td><b>№${o.id}</b><div style="color:var(--mut);font-size:12px">${dt(o.createdAt)}</div></td><td>${esc(o.customer)}</td><td class="num"><b>${money(o.total)}</b><div>${statusPill(o.status)}</div></td></tr>`).join('')}</tbody></table>`:'<p style="color:var(--mut)">Заказов пока нет.</p>';
renderDashTable()}
function drawChart(ch){const W=720,H=210,pl=40,pb=24,pt=10,n=ch.length;const max=Math.max(1,...ch.map(x=>x.revenue));const bw=(W-pl-10)/n;
let s=`<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img">`;
for(let i=0;i<=4;i++){const y=pt+(H-pt-pb)*(1-i/4);s+=`<line x1="${pl}" x2="${W-6}" y1="${y}" y2="${y}" stroke="#EEF1F5"/><text x="${pl-6}" y="${y+3}" text-anchor="end">${i?fmt(Math.round(max*i/4)):0}</text>`}
ch.forEach((x,i)=>{const h=(H-pt-pb)*x.revenue/max;const bx=pl+i*bw+2;s+=`<rect x="${bx}" y="${H-pb-h}" width="${Math.max(2,bw-4)}" height="${Math.max(h,x.revenue?2:0)}" rx="3" fill="#FF6A00" opacity=".9"><title>${x.date}: ${money(x.revenue)}, заказов: ${x.orders}</title></rect>`;if(i%5===0)s+=`<text x="${bx+bw/2}" y="${H-8}" text-anchor="middle">${x.date.slice(8)}.${x.date.slice(5,7)}</text>`});
document.getElementById('chartBox').innerHTML=s+'</svg>'}
function setDSort(k){DSORT=DSORT.k===k?{k,dir:-DSORT.dir}:{k,dir:-1};renderDashTable()}
function renderDashTable(){if(!DASH)return;const q=(document.getElementById('dsearch').value||'').toLowerCase().trim();
const val=p=>DSORT.k==='stock'?p.stock:DSORT.k==='name'?p.name.toLowerCase():DSORT.k==='revenueYear'?p.sold.revenueYear:p.sold[DSORT.k];
const rows=DASH.products.filter(p=>!q||(p.name+' '+p.sku).toLowerCase().includes(q)).sort((a,b)=>{const x=val(a),y=val(b);return (x>y?1:x<y?-1:0)*DSORT.dir});
const T={day:0,week:0,month:0,year:0,revenueYear:0,stock:0};rows.forEach(p=>{T.day+=p.sold.day;T.week+=p.sold.week;T.month+=p.sold.month;T.year+=p.sold.year;T.revenueYear+=p.sold.revenueYear;T.stock+=p.stock});
const st=p=>p.stock<=0?['Нет в наличии','#FEE2E2','#B91C1C']:p.stock<=p.minStock?['Заканчивается','#FEF3C7','#B45309']:['В наличии','#DCFCE7','#166534'];
const th=(k,l,cls)=>`<th class="sort ${cls||''}" onclick="setDSort('${k}')">${l}${DSORT.k===k?(DSORT.dir<0?' ↓':' ↑'):''}</th>`;
document.getElementById('dtable').innerHTML=`<table class="tbl" style="min-width:860px"><thead><tr><th>Артикул</th>${th('name','Товар')}${th('stock','На складе','num')}<th>Статус</th>${th('day','Сегодня','num')}${th('week','7 дн.','num')}${th('month','30 дн.','num')}${th('year','Год','num')}${th('revenueYear','Выручка за год','num')}</tr></thead><tbody>${rows.map(p=>{const s=st(p);return `<tr><td style="white-space:nowrap;font-weight:700">${esc(p.sku||'—')}</td><td style="max-width:340px">${esc(p.name)}${p.active?'':' <span class="pill" style="background:#EEE;color:#666">скрыт</span>'}</td><td class="num"><b>${fmt(p.stock)}</b></td><td><span class="pill" style="background:${s[1]};color:${s[2]}">${s[0]}</span></td><td class="num">${fmt(p.sold.day)}</td><td class="num">${fmt(p.sold.week)}</td><td class="num">${fmt(p.sold.month)}</td><td class="num">${fmt(p.sold.year)}</td><td class="num">${money(p.sold.revenueYear)}</td></tr>`}).join('')||'<tr><td colspan="9" style="padding:22px;text-align:center;color:var(--mut)">Товаров не найдено</td></tr>'}</tbody><tfoot><tr><td></td><td>Итого (${rows.length} поз.)</td><td class="num">${fmt(T.stock)}</td><td></td><td class="num">${fmt(T.day)}</td><td class="num">${fmt(T.week)}</td><td class="num">${fmt(T.month)}</td><td class="num">${fmt(T.year)}</td><td class="num">${money(T.revenueYear)}</td></tr></tfoot></table>`}

/* ===================== ЗАКАЗЫ ===================== */
async function renderOrdersAdmin(){const c=document.getElementById('content');const o=await api('/api/admin/orders');
c.innerHTML=`<div class="section-head"><p>Заказы с сайта. При статусе «Отменён» товар автоматически возвращается на склад.</p></div>`+(o.length?`<div class="box scroll" style="padding:6px 14px"><table class="tbl" style="min-width:820px"><thead><tr><th>№</th><th>Дата</th><th>Клиент</th><th>Состав заказа</th><th class="num">Сумма</th><th>Статус</th></tr></thead><tbody>${o.map(x=>`<tr><td><b>${x.id}</b></td><td style="white-space:nowrap">${dt(x.createdAt)}</td><td>${esc(x.customer.name)}<div style="color:var(--mut)">${esc(x.customer.phone)}</div>${x.customer.address?`<div style="color:var(--mut);font-size:12.5px">${esc(x.customer.address)}</div>`:''}${x.comment?`<div style="font-size:12.5px;margin-top:4px">💬 ${esc(x.comment)}</div>`:''}</td><td>${(x.items||[]).map(i=>esc(i.name)+' × '+i.qty).join('<br>')}</td><td class="num"><b>${money(x.total)}</b></td><td>${statusPill(x.status)}<br><select onchange="setStatus(${x.id},this.value)" style="margin-top:6px;padding:6px;border:1px solid #D5DCE5;border-radius:8px">${Object.keys(STATUS).map(s=>`<option value="${s}" ${x.status===s?'selected':''}>${STATUS[s][0]}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`:'<div class="box"><p style="margin:0;color:var(--mut)">Заказов пока нет.</p></div>')}

/* ===================== БАННЕРЫ И ПРОМО-КАРТОЧКИ ===================== */
let IMG_NEW='';
async function renderBannersAdmin(){const c=document.getElementById('content');const b=await api('/api/admin/banners');
c.innerHTML=`<div class="section-head"><p>Слайды на главной странице. Первый слайд показывается первым (порядок — по возрастанию номера).</p><button class="btn btn-primary" onclick="editBanner()">+ Добавить слайд</button></div><div class="grid">`+b.sort((x,y)=>x.order-y.order).map(x=>`<div class="card" style="${x.active?'':'opacity:.6'}"><div class="media">${x.image?`<img src="${esc(x.image)}" alt="">`:'🖼'}</div><div class="body"><span class="sku">№${x.order}${x.active?'':' · скрыт'}</span><h3>${esc(String(x.title||'').replace(/<[^>]+>/g,' '))}</h3><p>${esc(x.lead||'')}</p><button class="btn btn-light" onclick='editBanner(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Изменить</button> <button class="btn btn-light" style="color:#DC2626" onclick="del('/api/admin/banners/${x.id}','banners')">Удалить</button></div></div>`).join('')+'</div>'+(b.length?'':'<div class="box"><p style="margin:0;color:var(--mut)">Слайдов пока нет — на главной показывается стандартный. Добавьте свой.</p></div>')}
async function renderPromosAdmin(){const c=document.getElementById('content');const p=(await api('/api/admin/promo-cards')).sort((x,y)=>(x.order||x.id)-(y.order||y.id));
c.innerHTML=`<div class="section-head"><p>Карточки справа от слайдера на главной. На сайте помещаются три первые видимые. Фото необязательно — без него карточка получит цветной фон.</p><button class="btn btn-primary" onclick="editPromo()">+ Добавить карточку</button></div><div class="grid">`+p.map(x=>`<div class="card" style="${x.active?'':'opacity:.6'}"><div class="media">${x.image?`<img src="${esc(x.image)}" alt="">`:'🎴'}</div><div class="body"><span class="sku">№${x.order||x.id}${x.active?'':' · скрыта'}</span><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p><p style="font-size:12.5px;color:#6B7280;word-break:break-all">${esc(x.buttonText||'')} → ${esc(x.buttonUrl||'')}</p><button class="btn btn-light" onclick='editPromo(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Изменить</button> <button class="btn btn-light" style="color:#DC2626" onclick="del('/api/admin/promo-cards/${x.id}','promos')">Удалить</button></div></div>`).join('')+'</div>'+(p.length?'':'<div class="box"><p style="margin:0;color:var(--mut)">Карточек нет — на главной показываются стандартные. Добавьте свою.</p></div>')}
async function pickImage(input,previewId,max){const f=input.files[0];if(!f)return;const d=await resizeImage(f,max||1800);if(!d){alert('Не удалось прочитать картинку');return}IMG_NEW=d;const el=document.getElementById(previewId);if(el){el.src=d;el.style.display='block'}}
/* ---- Кнопки слайда и выбор ссылок ---- */
const PRODUCT_URL='/product.html?id=';
let LINK_OPTS=null,BN_CTAS=[];
async function loadLinkOpts(){if(LINK_OPTS)return LINK_OPTS;
 const pages=[['Каталог','/catalog.html'],['О нас','/page-about.html'],['Доставка','/page-delivery.html'],['Партнёрам','/page-partners.html'],['Контакты','/page-contacts.html']];
 let cats=[],prods=[],pgs=[];
 try{[cats,prods,pgs]=await Promise.all([api('/api/admin/categories'),api('/api/admin/products'),api('/api/admin/pages')])}catch(e){}
 const known=new Set(pages.map(p=>p[1]));
 (pgs||[]).forEach(p=>{const u='/page-'+p.slug+'.html';if(!known.has(u)){pages.push([p.title,u]);known.add(u)}});
 LINK_OPTS=[['Страницы сайта',pages],['Категории',(cats||[]).map(c=>[c.name,'/catalog.html?category='+c.id])],['Товары',(prods||[]).filter(p=>p.active!==false).map(p=>[(p.sku?p.sku+' · ':'')+p.name,PRODUCT_URL+p.id])]];
 return LINK_OPTS}
function linkSelect(attrs,cur){const o=LINK_OPTS||[];return `<select ${attrs} style="${inp}"><option value="">— выбрать из списка —</option>`+o.map(g=>g[1].length?`<optgroup label="${esc(g[0])}">`+g[1].map(it=>`<option value="${esc(it[1])}" ${it[1]===cur?'selected':''}>${esc(String(it[0]).slice(0,70))}</option>`).join('')+'</optgroup>':'').join('')+'</select>'}
function renderCtas(){const box=document.getElementById('bn_ctas');if(!box)return;
 box.innerHTML=BN_CTAS.map((c,i)=>`<div style="border:1px solid #E5E7EB;border-radius:12px;padding:12px 14px;margin-bottom:10px;background:#FAFBFC"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:13px">Кнопка ${i+1}</b><button type="button" class="btn btn-light" style="${sbtn};color:#DC2626" onclick="delCta(${i})">Удалить</button></div><div style="display:grid;grid-template-columns:2fr 1fr;gap:12px"><label style="${lbl}">Текст кнопки<input value="${esc(c.label)}" oninput="BN_CTAS[${i}].label=this.value" placeholder="Например: Купить BOYOU 8501" style="${inp}"></label><label style="${lbl}">Вид<select onchange="BN_CTAS[${i}].style=this.value" style="${inp}"><option value="primary" ${c.style!=='light'?'selected':''}>Оранжевая</option><option value="light" ${c.style==='light'?'selected':''}>Светлая</option></select></label></div><label style="${lbl}">Куда ведёт <span style="${hint}">— страница, категория или конкретный товар</span>${linkSelect('onchange="pickCtaLink('+i+',this.value)"',c.url)}</label><label style="${lbl}">Ссылка <span style="${hint}">— можно вписать свою: /catalog.html, https://… или tel:+7…</span><input id="cta_url_${i}" value="${esc(c.url)}" oninput="BN_CTAS[${i}].url=this.value" style="${inp};margin-bottom:0"></label></div>`).join('')||'<p style="color:#6B7280;margin:0 0 10px">Кнопок нет — на слайде будет только текст.</p>';
 const add=document.getElementById('bn_addcta');if(add)add.style.display=BN_CTAS.length>=3?'none':''}
function pickCtaLink(i,v){if(!v)return;BN_CTAS[i].url=v;const el=document.getElementById('cta_url_'+i);if(el)el.value=v}
function addCta(){if(BN_CTAS.length>=3)return;BN_CTAS.push({label:'',url:'',style:BN_CTAS.length?'light':'primary'});renderCtas()}
function delCta(i){BN_CTAS.splice(i,1);renderCtas()}
function pickPromoLink(v){if(v){const el=document.getElementById('pr_url');if(el)el.value=v}}
function editBanner(x){x=x||{};IMG_NEW='';
BN_CTAS=Array.isArray(x.ctas)?x.ctas.map(c=>({label:c.label||'',url:c.url||'',style:c.style==='light'?'light':'primary'})):(x.id?[{label:'Перейти в каталог',url:'/catalog.html',style:'primary'},{label:'Стать партнёром',url:'/page-partners.html',style:'light'}]:[{label:'Перейти в каталог',url:'/catalog.html',style:'primary'}]);
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px"><h2 style="margin:0">${x.id?'Изменить слайд':'Новый слайд'}</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div>
<label style="${lbl}">Заголовок <span style="${hint}">— &lt;b&gt;слово&lt;/b&gt; выделяет слово цветом, &lt;br&gt; переносит строку</span><input id="bn_title" value="${esc(x.title||'')}" style="${inp}"></label>
<label style="${lbl}">Подзаголовок<textarea id="bn_lead" rows="3" style="${inp}">${esc(x.lead||'')}</textarea></label>
<label style="${lbl}">Фото слайда <span style="${hint}">— лучше широкое, от 1600 px; текст ложится слева, главное на фото — справа</span><input type="file" accept="image/png,image/jpeg,image/webp" onchange="pickImage(this,'bn_prev',1800)" style="${inp}"></label>
<img id="bn_prev" src="${esc(x.image||'')}" style="max-width:100%;max-height:200px;border-radius:12px;margin-bottom:14px;${x.image?'':'display:none'}">
<div style="${lbl};margin-bottom:8px">Кнопки на слайде <span style="${hint}">— до 3 штук; можно убрать все</span></div>
<div id="bn_ctas"></div>
<button type="button" id="bn_addcta" class="btn btn-light" style="${sbtn};margin-bottom:18px" onclick="addCta()">+ Добавить кнопку</button>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><label style="${lbl}">Порядок<input id="bn_order" type="number" value="${x.order||1}" style="${inp}"></label><label style="${lbl}"><br><input id="bn_active" type="checkbox" ${x.active!==false?'checked':''}> Показывать на сайте</label></div>
<p id="bn_err" style="color:#DC2626;font-weight:700"></p>
<div style="display:flex;gap:10px"><button class="btn btn-primary" onclick="saveBanner(${x.id||0})">Сохранить</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,720);
renderCtas();loadLinkOpts().then(renderCtas)}
async function saveBanner(id){const g=i=>document.getElementById(i);
const ctas=[];for(const c of BN_CTAS){const label=(c.label||'').trim(),url=(c.url||'').trim();if(!label&&!url)continue;if(!label||!url){g('bn_err').textContent='У кнопки заполните и текст, и ссылку — или удалите её';return}ctas.push({label,url,style:c.style==='light'?'light':'primary'})}
const data={title:g('bn_title').value.trim(),lead:g('bn_lead').value.trim(),order:Number(g('bn_order').value)||1,active:g('bn_active').checked,ctas};if(IMG_NEW)data.imageDataUrl=IMG_NEW;
try{if(id)await api('/api/admin/banners/'+id,'PUT',data);else await api('/api/admin/banners','POST',data);closeModal();show('banners')}catch(e){g('bn_err').textContent=e.message}}
function editPromo(x){x=x||{};IMG_NEW='';
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px"><h2 style="margin:0">${x.id?'Изменить карточку':'Новая карточка'}</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div>
<label style="${lbl}">Заголовок<input id="pr_title" value="${esc(x.title||'')}" style="${inp}"></label>
<label style="${lbl}">Текст<input id="pr_text" value="${esc(x.text||'')}" style="${inp}"></label>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><label style="${lbl}">Текст кнопки<input id="pr_btn" value="${esc(x.buttonText||'')}" placeholder="Смотреть" style="${inp}"></label><label style="${lbl}">Ссылка<input id="pr_url" value="${esc(x.buttonUrl||'')}" placeholder="/catalog.html" style="${inp}"></label></div>
<div id="pr_pickbox"></div>
<label style="${lbl}">Фото карточки <span style="${hint}">(необязательно; без фото будет цветной фон)</span><input type="file" accept="image/png,image/jpeg,image/webp" onchange="pickImage(this,'pr_prev',1200);document.getElementById('pr_rm').checked=false" style="${inp}"></label>
<img id="pr_prev" src="${esc(x.image||'')}" style="max-width:100%;max-height:180px;border-radius:12px;margin-bottom:10px;${x.image?'':'display:none'}">
${x.image?`<label style="${lbl};margin-bottom:14px"><input id="pr_rm" type="checkbox"> Убрать фото (будет цветной фон)</label>`:'<input id="pr_rm" type="checkbox" style="display:none">'}
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><label style="${lbl}">Порядок<input id="pr_order" type="number" value="${x.order||x.id||''}" placeholder="1" style="${inp}"></label><label style="${lbl}"><br><input id="pr_active" type="checkbox" ${x.active!==false?'checked':''}> Показывать на сайте</label></div>
<p id="pr_err" style="color:#DC2626;font-weight:700"></p>
<div style="display:flex;gap:10px"><button class="btn btn-primary" onclick="savePromo(${x.id||0})">Сохранить</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,720);
loadLinkOpts().then(()=>{const b=document.getElementById('pr_pickbox');if(b)b.innerHTML=`<label style="${lbl}">Или выберите ссылку из списка <span style="${hint}">— страница, категория или товар</span>${linkSelect('onchange="pickPromoLink(this.value)"','')}</label>`})}
async function savePromo(id){const g=i=>document.getElementById(i);
const data={title:g('pr_title').value.trim(),text:g('pr_text').value.trim(),buttonText:g('pr_btn').value.trim(),buttonUrl:g('pr_url').value.trim(),active:g('pr_active').checked};
if(!data.title){g('pr_err').textContent='Укажите заголовок';return}
if(g('pr_order').value)data.order=Number(g('pr_order').value);
if(IMG_NEW)data.imageDataUrl=IMG_NEW;else if(g('pr_rm').checked)data.removeImage=true;
try{if(id)await api('/api/admin/promo-cards/'+id,'PUT',data);else await api('/api/admin/promo-cards','POST',data);closeModal();show('promos')}catch(e){g('pr_err').textContent=e.message}}

/* ===================== СТРАНИЦЫ + ВИЗУАЛЬНЫЙ РЕДАКТОР ===================== */
let PG_LIST=[],PGED=null;
async function renderPagesAdmin(){const c=document.getElementById('content');PG_LIST=await api('/api/admin/pages');
c.innerHTML='<div class="section-head"><p>Тексты страниц сайта. Нажмите «Изменить» — откроется визуальный редактор.</p><button class="btn btn-primary" onclick="editPage(\'\')">+ Новая страница</button></div><div class="grid">'+PG_LIST.map(x=>`<div class="card"><div class="body"><span class="sku">/page-${esc(x.slug)}.html${x.published?'':' · скрыта'}${x.modified&&x.builtin?' · изменена':''}</span><h3>${esc(x.title)}</h3><p>${esc(x.subtitle||'')}</p><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-light" style="${sbtn}" onclick="editPage('${esc(x.slug)}')">Изменить</button><a class="btn btn-light" style="${sbtn}" href="/page-${esc(x.slug)}.html" target="_blank">Открыть</a>${x.builtin?(x.modified?`<button class="btn btn-light" style="${sbtn}" onclick="resetPage('${esc(x.slug)}',true)">Сбросить к исходному</button>`:''):`<button class="btn btn-light" style="${sbtn};color:#DC2626" onclick="resetPage('${esc(x.slug)}',false)">Удалить</button>`}</div></div></div>`).join('')+'</div>'}
async function uploadPageImage(file){const d=await resizeImage(file,1600);if(!d)throw new Error('Не удалось прочитать картинку');const r=await api('/api/admin/upload-image','POST',{imageDataUrl:d});return r.url}
function editPage(slug){const x=PG_LIST.find(p=>p.slug===slug)||{published:true,title:'',subtitle:'',body:'',seoTitle:'',seoDescription:''};const isNew=!x.slug;
openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px"><h2 style="margin:0">${isNew?'Новая страница':'Изменить страницу'}</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><label style="${lbl}">Заголовок страницы *<input id="pg_title" value="${esc(x.title)}" style="${inp}"></label>
<label style="${lbl}">Подзаголовок <span style="${hint}">(под заголовком, необязательно)</span><input id="pg_sub" value="${esc(x.subtitle||'')}" style="${inp}"></label></div>
${isNew?`<label style="${lbl}">Адрес страницы <span style="${hint}">— латиницей, например guarantee → страница откроется как /page-guarantee.html</span><input id="pg_slug" placeholder="guarantee" style="${inp}"></label>`:`<input id="pg_slug" type="hidden" value="${esc(x.slug)}">`}
<div style="${lbl};margin-bottom:8px">Текст страницы</div>
<div id="pg_wys"></div>
<p style="${hint};margin:8px 0 16px">Подстановки из «Шапка и подвал»: {{phone}} — телефоны, {{email}}, {{address}}, {{workHours}}. Блоки, где значение не заполнено, на сайте скрываются.</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><label style="${lbl}">Заголовок для поисковиков (SEO)<input id="pg_seot" value="${esc(x.seoTitle||'')}" style="${inp}"></label>
<label style="${lbl}">Описание для поисковиков (SEO)<input id="pg_seod" value="${esc(x.seoDescription||'')}" style="${inp}"></label></div>
<label style="${lbl};margin-bottom:18px"><input id="pg_pub" type="checkbox" ${x.published!==false?'checked':''}> Страница опубликована</label>
<p id="pg_err" style="color:#DC2626;font-weight:700"></p>
<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" onclick="savePage(${isNew?'true':'false'},false)">Сохранить</button><button class="btn btn-light" onclick="savePage(${isNew?'true':'false'},true)">Сохранить и открыть</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,1040);
PGED=WYS.create(document.getElementById('pg_wys'),x.body||'',{uploadImage:uploadPageImage})}
async function savePage(isNew,openAfter){const g=id=>document.getElementById(id);const err=g('pg_err');err.textContent='';
const data={title:g('pg_title').value.trim(),subtitle:g('pg_sub').value.trim(),body:PGED.getHTML(),seoTitle:g('pg_seot').value.trim(),seoDescription:g('pg_seod').value.trim(),published:g('pg_pub').checked};
if(!data.title){err.textContent='Укажите заголовок страницы';return}
const slug=g('pg_slug').value.trim().toLowerCase();if(isNew){if(!slug){err.textContent='Укажите адрес страницы латиницей';return}data.slug=slug}
try{if(isNew)await api('/api/admin/pages','POST',data);else await api('/api/admin/pages/'+slug,'PUT',data);closeModal();await renderPagesAdmin();if(openAfter)window.open('/page-'+slug+'.html','_blank')}catch(e){err.textContent=e.message}}
async function resetPage(slug,builtin){if(!confirm(builtin?'Вернуть исходный текст страницы? Ваши правки будут удалены.':'Удалить страницу?'))return;try{await api('/api/admin/pages/'+slug,'DELETE');renderPagesAdmin()}catch(e){alert(e.message)}}

async function setStatus(id,status){await api('/api/admin/orders/'+id,'PUT',{status});show('orders')}
(async()=>{if(token){try{await api('/api/admin/me');show('dashboard')}catch(e){token='';sessionStorage.removeItem('boyouadmintoken')}}})();
