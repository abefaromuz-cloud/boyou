let token=sessionStorage.getItem('boyouadmintoken')||'';
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(u,m,d){const r=await fetch(u,{method:m||'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:d?JSON.stringify(d):undefined});const x=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401&&token){token='';sessionStorage.removeItem('boyouadmintoken')}throw new Error(x.error||'Ошибка')}return x}
async function login(){try{const d=await api('/api/admin/login','POST',{email:email.value,password:password.value});token=d.token;sessionStorage.setItem('boyouadmintoken',token);show('products')}catch(e){err.textContent=e.message}}
async function logout(){try{await api('/api/admin/logout','POST')}catch(e){}token='';sessionStorage.removeItem('boyouadmintoken');location.reload()}
const inp='width:100%;padding:11px;border:1px solid #E5E7EB;border-radius:10px;margin:6px 0 14px;font:inherit';
const lbl='font-weight:700;font-size:13.5px';

function linesToLinks(t){return t.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf('|');return i<0?{label:l,url:'#'}:{label:l.slice(0,i).trim(),url:l.slice(i+1).trim()||'#'}})}
function linksToLines(a){return (a||[]).map(l=>l.label+' | '+l.url).join('\n')}
function colsToText(c){return (c||[]).map(x=>'## '+x.title+'\n'+linksToLines(x.links)).join('\n')}
function textToCols(t){const cols=[];let cur=null;t.split('\n').forEach(l=>{l=l.trim();if(!l)return;if(l.startsWith('##')){cur={title:l.replace(/^#+\s*/,''),links:[]};cols.push(cur)}else if(cur){cur.links.push(...linksToObj(l))}});return cols}
function linksToObj(l){return linesToLinks(l)}
function fileToDataUrl(f){return new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(f)})}

async function show(t){document.getElementById('login').style.display='none';document.getElementById('panel').style.display='block';const c=document.getElementById('content');
try{
if(t==='products'){const p=await api('/api/admin/products');c.innerHTML='<div class="section-head"><h2>Товары</h2><button class="btn btn-primary" onclick="editProduct()">Добавить</button></div><div class="grid">'+p.map(x=>`<div class="card"><div class="media">${x.image?`<img src="${esc(x.image)}">`:'📦'}</div><div class="body"><span class="sku">${esc(x.sku)}</span><h3>${esc(x.name)}</h3><p>${money(x.price)}</p><button class="btn btn-light" onclick='editProduct(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Изменить</button> <button class="btn btn-light" onclick="del('/api/admin/products/${x.id}','products')">Удалить</button></div></div>`).join('')+'</div>'}
if(t==='cats'){const c2=await api('/api/admin/categories');c.innerHTML='<div class="section-head"><h2>Категории</h2><button class="btn btn-primary" onclick="addCat()">Добавить</button></div><div class="grid">'+c2.map(x=>`<div class="card"><div class="body"><h3>${esc(x.icon)} ${esc(x.name)}</h3><button class="btn btn-light" onclick="renameCat(${x.id},this.dataset.n)" data-n="${esc(x.name)}">Переименовать</button> <button class="btn btn-light" onclick="del('/api/admin/categories/${x.id}','cats')">Удалить</button></div></div>`).join('')+'</div>'}
if(t==='banners'){const b=await api('/api/admin/banners');c.innerHTML='<div class="section-head"><h2>Баннеры</h2><button class="btn btn-primary" onclick="editBanner()">Добавить</button></div><div class="grid">'+b.map(x=>`<div class="card"><div class="body"><h3>${esc(x.title)}</h3><p>${esc(x.lead)}</p><button class="btn btn-light" onclick='editBanner(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Изменить</button> <button class="btn btn-light" onclick="del('/api/admin/banners/${x.id}','banners')">Удалить</button></div></div>`).join('')+'</div>'}
if(t==='promos'){const p=await api('/api/admin/promo-cards');c.innerHTML='<div class="section-head"><h2>Промо-карточки</h2></div><div class="grid">'+p.map(x=>`<div class="card"><div class="body"><h3>${esc(x.title)}</h3><p>${esc(x.text)}</p><button class="btn btn-light" onclick='editPromo(${JSON.stringify(x).replace(/'/g,"&#39;")})'>Изменить</button></div></div>`).join('')+'</div>'}
if(t==='orders'){const o=await api('/api/admin/orders');c.innerHTML='<div class="section-head"><h2>Заказы</h2></div>'+(o.map(x=>`<div class="card" style="margin-bottom:12px"><div class="body"><b>Заказ №${x.id}</b><p>${esc(x.customer.name)}, ${esc(x.customer.phone)}</p><p>${money(x.total)} · ${esc(x.status)}</p><select onchange="setStatus(${x.id},this.value)">${['new','paid','shipped','done','cancelled'].map(s=>`<option ${x.status===s?'selected':''}>${s}</option>`).join('')}</select></div></div>`).join('')||'<p>Заказов пока нет.</p>')}
if(t==='password'){c.innerHTML=`<div class="section-head"><h2>Смена пароля</h2></div><div class="card" style="max-width:460px;padding:24px"><label style="${lbl}">Текущий пароль<input id="op" type="password" style="${inp}"></label><label style="${lbl}">Новый пароль (не короче 8 символов)<input id="np" type="password" style="${inp}"></label><button class="btn btn-primary" onclick="changePass()">Сохранить</button><p id="pmsg"></p></div>`}
if(t==='layout'){const s=await api('/api/admin/settings');renderLayout(s)}
}catch(e){if(!token){location.reload()}else{c.innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}}}

function renderLayout(s){const h=s.header,f=s.footer;const c=document.getElementById('content');
c.innerHTML=`<div class="section-head"><div><h2>Шапка и подвал</h2><p>Изменения сразу появятся на всех страницах сайта.</p></div><button class="btn btn-primary" onclick="saveLayout()">Сохранить</button></div>
<div class="card" style="padding:24px;margin-bottom:18px"><h3 style="margin-top:0">Шапка сайта</h3>
<label style="${lbl}">Название бренда<input id="h_logoText" value="${esc(h.logoText)}" style="${inp}"></label>
<label style="${lbl}">Буква в логотипе (если нет картинки)<input id="h_logoLetter" value="${esc(h.logoLetter)}" maxlength="3" style="${inp}"></label>
<label style="${lbl}">Картинка логотипа ${h.logoImage?`(сейчас: <a href="${esc(h.logoImage)}" target="_blank">открыть</a>)`:''}<input id="h_logoFile" type="file" accept="image/png,image/jpeg,image/webp" style="${inp}"></label>
${h.logoImage?`<label style="${lbl}"><input id="h_removeLogo" type="checkbox"> Удалить картинку логотипа</label><br><br>`:''}
<label style="${lbl}">Телефон<input id="h_phone" value="${esc(h.phone)}" style="${inp}"></label>
<label style="${lbl}">Текст в строке поиска<input id="h_search" value="${esc(h.searchPlaceholder)}" style="${inp}"></label>
<label style="${lbl}">Пункты меню (по одному в строке: Название | ссылка)<textarea id="h_menu" rows="6" style="${inp}">${esc(linksToLines(h.menu))}</textarea></label>
<label style="${lbl}">Объявление над шапкой<input id="h_notice" value="${esc(h.notice)}" placeholder="Например: Скидка 10% на комплекты до конца месяца" style="${inp}"></label>
<label style="${lbl}"><input id="h_noticeActive" type="checkbox" ${h.noticeActive?'checked':''}> Показывать объявление</label><br>
<label style="${lbl}"><input id="h_showPhone" type="checkbox" ${h.showPhone?'checked':''}> Показывать телефон</label><br>
<label style="${lbl}"><input id="h_showSearch" type="checkbox" ${h.showSearch?'checked':''}> Показывать поиск</label><br>
<label style="${lbl}"><input id="h_showCart" type="checkbox" ${h.showCart?'checked':''}> Показывать корзину</label></div>
<div class="card" style="padding:24px"><h3 style="margin-top:0">Подвал сайта</h3>
<label style="${lbl}">Описание компании<textarea id="f_about" rows="3" style="${inp}">${esc(f.about)}</textarea></label>
<label style="${lbl}">Колонки со ссылками<br><span style="font-weight:400;color:#6B7280">Название колонки начинается с «##», ниже ссылки: Название | ссылка</span><textarea id="f_cols" rows="10" style="${inp}">${esc(colsToText(f.columns))}</textarea></label>
<label style="${lbl}">Телефон<input id="f_phone" value="${esc(f.phone)}" style="${inp}"></label>
<label style="${lbl}">Email<input id="f_email" value="${esc(f.email)}" style="${inp}"></label>
<label style="${lbl}">Адрес<input id="f_address" value="${esc(f.address)}" style="${inp}"></label>
<label style="${lbl}">Часы работы<input id="f_hours" value="${esc(f.workHours)}" placeholder="Ежедневно с 9:00 до 20:00" style="${inp}"></label>
<label style="${lbl}">Соцсети и мессенджеры (Название | ссылка)<textarea id="f_socials" rows="4" placeholder="Telegram | https://t.me/..." style="${inp}">${esc(linksToLines(f.socials))}</textarea></label>
<label style="${lbl}">Копирайт<input id="f_copy" value="${esc(f.copyright)}" style="${inp}"></label>
<label style="${lbl}">Нижняя строка справа<input id="f_bottom" value="${esc(f.bottomText)}" style="${inp}"></label></div>
<p id="lmsg" style="font-weight:700"></p>`}

async function saveLayout(){const g=id=>document.getElementById(id);const msg=g('lmsg');
try{const data={header:{logoText:g('h_logoText').value,logoLetter:g('h_logoLetter').value,phone:g('h_phone').value,searchPlaceholder:g('h_search').value,menu:linesToLinks(g('h_menu').value),notice:g('h_notice').value,noticeActive:g('h_noticeActive').checked,showPhone:g('h_showPhone').checked,showSearch:g('h_showSearch').checked,showCart:g('h_showCart').checked},
footer:{about:g('f_about').value,columns:textToCols(g('f_cols').value),phone:g('f_phone').value,email:g('f_email').value,address:g('f_address').value,workHours:g('f_hours').value,socials:linesToLinks(g('f_socials').value),copyright:g('f_copy').value,bottomText:g('f_bottom').value}};
const file=g('h_logoFile').files[0];if(file)data.logoImageDataUrl=await fileToDataUrl(file);
if(g('h_removeLogo')&&g('h_removeLogo').checked)data.removeLogoImage=true;
const s=await api('/api/admin/settings','PUT',data);localStorage.removeItem('boyousettings');msg.style.color='#16A34A';msg.textContent='Сохранено. Обновите сайт, чтобы увидеть изменения.';renderLayout(s);document.getElementById('lmsg').style.color='#16A34A';document.getElementById('lmsg').textContent='Сохранено.'}catch(e){msg.style.color='#DC2626';msg.textContent=e.message}}

async function changePass(){const m=document.getElementById('pmsg');try{await api('/api/admin/change-password','POST',{oldPassword:op.value,newPassword:np.value});m.style.color='#16A34A';m.textContent='Пароль изменён.'}catch(e){m.style.color='#DC2626';m.textContent=e.message}}
async function del(u,tab){if(!confirm('Удалить?'))return;await api(u,'DELETE');show(tab)}
function editProduct(x={}){const f=prompt('Название товара:',x.name||'');if(f===null)return;const price=prompt('Цена:',x.price||0);const sku=prompt('Артикул:',x.sku||'');const weight=prompt('Вес:',x.weight||'');const color=prompt('Цвет:',x.color||'');const volume=prompt('Объём:',x.volume||'');const pack=prompt('Упаковка:',x.pack||'');const short=prompt('Краткое описание:',x.short||'');const description=prompt('Полное описание:',x.description||'');const data={name:f,price,sku,weight,color,volume,pack,short,description,categoryId:x.categoryId||1,active:true};(x.id?api('/api/admin/products/'+x.id,'PUT',data):api('/api/admin/products','POST',data)).then(()=>show('products'))}
async function addCat(){const n=prompt('Название категории:');if(!n)return;await api('/api/admin/categories','POST',{name:n,icon:'📦'});show('cats')}
async function renameCat(id,old){const n=prompt('Новое название:',old);if(!n)return;await api('/api/admin/categories/'+id,'PUT',{name:n});show('cats')}
function editBanner(x={}){const title=prompt('Заголовок:',x.title||'');const lead=prompt('Подзаголовок:',x.lead||'');const data={title,lead,active:true,order:x.order||1};(x.id?api('/api/admin/banners/'+x.id,'PUT',data):api('/api/admin/banners','POST',data)).then(()=>show('banners'))}
function editPromo(x){const title=prompt('Заголовок:',x.title);const text=prompt('Текст:',x.text);const buttonText=prompt('Текст кнопки:',x.buttonText);const buttonUrl=prompt('Ссылка кнопки:',x.buttonUrl);api('/api/admin/promo-cards/'+x.id,'PUT',{title,text,buttonText,buttonUrl,active:true}).then(()=>show('promos'))}
async function setStatus(id,status){await api('/api/admin/orders/'+id,'PUT',{status});show('orders')}
(async()=>{if(token){try{await api('/api/admin/me');show('products')}catch(e){token='';sessionStorage.removeItem('boyouadmintoken')}}})();
