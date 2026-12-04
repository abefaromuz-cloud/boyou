/* Раздел «Предзаказы»: заявки с страницы товара, когда товара нет в наличии. Подключается после admin.js. */
(function(){
const ST={new:['Новая','#1D4ED8','#DBEAFE'],processing:['В работе','#B45309','#FEF3C7'],notified:['Клиент уведомлён','#0E7490','#CFFAFE'],done:['Выполнена','#166534','#DCFCE7'],cancelled:['Отменена','#991B1B','#FEE2E2']};
let LST=[],PR={},FILT='all',Q='';
const g=id=>document.getElementById(id);
const si=s=>ST[s]||[s||'—','#374151','#E5E7EB'];
const dt=d=>{const x=new Date(d);return isNaN(x)?'':x.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})};
const tgOk=v=>{const s=String(v||'').trim().replace(/^https?:\/\/(t\.me|telegram\.me)\//i,'').replace(/^@/,'').replace(/[\/?#].*$/,'');return /^[A-Za-z0-9_]{5,32}$/.test(s)||String(v||'').replace(/\D/g,'').length>=10};
function tgHtml(t){if(!t)return '<span style="color:#DC2626">нет Telegram</span>';return t[0]==='@'?`<a href="https://t.me/${esc(t.slice(1))}" target="_blank" rel="noopener" style="color:#2563EB;font-weight:700">${esc(t)}</a>`:`<span style="color:#2563EB;font-weight:700">${esc(t)}</span>`}
function card(o){const s=si(o.status),cu=o.customer||{},p=PR[o.productId],im=(p&&(p.image||(p.images&&p.images[0])))||'';
  const nm=p?`<a href="/product.html?id=${o.productId}" target="_blank" rel="noopener" style="font-weight:800;color:#141A22">${esc(o.productName)} ↗</a>`:`<span style="font-weight:800">${esc(o.productName)}</span> <span style="${hint}">(товар удалён)</span>`;
  const st=p?(Number(p.stock)||0):0;
  const stockInfo=p?(st>0?`<span style="background:#DCFCE7;color:#166534;padding:3px 9px;border-radius:99px;font-size:12px;font-weight:800">Товар поступил: на складе ${st} шт.</span>`:`<span style="${hint}">Сейчас на складе: 0</span>`):'';
  return `<div style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:18px;margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b style="font-size:18px">Предзаказ №${o.id}</b> <span style="${hint}">${esc(dt(o.createdAt))}</span></div><span style="background:${s[2]};color:${s[1]};padding:5px 11px;border-radius:99px;font-size:12.5px;font-weight:800">${esc(s[0])}</span></div>
  <div style="display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid #F1F3F5"><div style="width:56px;height:56px;border-radius:10px;background:#F3F4F6;overflow:hidden;flex:none;display:grid;place-items:center">${im?`<img src="${esc(im)}" alt="" style="width:100%;height:100%;object-fit:cover">`:'📦'}</div><div style="flex:1;min-width:0">${nm}<div style="${hint}">${esc(o.sku||'без артикула')} · ${stockInfo}</div></div><div style="text-align:right;white-space:nowrap">${o.qty} шт.<br><b>≈ ${money((+o.price||0)*o.qty)}</b></div></div>
  <div style="margin:12px 0;font-size:14.5px;line-height:1.6"><b>${esc(cu.name||'')}</b> · <a href="tel:${esc(cu.phone||'')}" style="color:#FF6A00;font-weight:700">${esc(cu.phone||'')}</a> · ${tgHtml(cu.telegram)}${cu.email?` · <a href="mailto:${esc(cu.email)}" style="color:#FF6A00">${esc(cu.email)}</a>`:''}<br><span style="color:#4B5563">Адрес: ${cu.address?esc(cu.address):'<span style="color:#DC2626">не указан</span>'}</span>${o.comment?`<br><span style="color:#4B5563">Комментарий клиента: ${esc(o.comment)}</span>`:''}${o.note?`<br><span style="color:#6D28D9">Заметка менеджера: ${esc(o.note)}</span>`:''}</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-primary" style="${sbtn}" onclick="preEdit(${o.id})">Редактировать</button><button type="button" class="btn btn-light" style="${sbtn};color:#DC2626" onclick="preDel(${o.id})">Удалить</button></div></div>`}
function draw(){const q=Q.toLowerCase().trim();
  const list=LST.filter(o=>(FILT==='all'||o.status===FILT)&&(!q||(o.id+' '+(o.productName||'')+' '+(o.sku||'')+' '+((o.customer&&o.customer.name)||'')+' '+((o.customer&&o.customer.phone)||'')+' '+((o.customer&&o.customer.telegram)||'')+' '+((o.customer&&o.customer.email)||'')).toLowerCase().includes(q)));
  g('pre_list').innerHTML=list.map(card).join('')||'<p style="color:#6B7280">Заявок не найдено.</p>'}
function shell(){const cnt=k=>k==='all'?LST.length:LST.filter(o=>o.status===k).length;
  const chips=[['all','Все']].concat(Object.keys(ST).map(k=>[k,ST[k][0]])).map(([k,t])=>`<button type="button" class="btn ${FILT===k?'btn-primary':'btn-light'}" style="${sbtn}" onclick="preFilter('${k}')">${esc(t)} · ${cnt(k)}</button>`).join(' ');
  g('content').innerHTML=`<div class="section-head"><div><h2>Предзаказы</h2><p>Заявки на товары, которых нет в наличии. Когда товар поступает на склад, у заявки появляется зелёная отметка.</p></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">${chips}</div><input placeholder="Поиск: номер, товар, имя, телефон, Telegram, почта" value="${esc(Q)}" oninput="preSearch(this.value)" style="width:100%;max-width:460px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit;margin-bottom:18px"><div id="pre_list"></div>`}
async function render(){g('content').innerHTML='<p>Загрузка…</p>';
  const [l,p]=await Promise.all([api('/api/admin/preorders'),api('/api/admin/products').catch(()=>[])]);
  LST=Array.isArray(l)?l:[];PR={};(Array.isArray(p)?p:[]).forEach(x=>{PR[x.id]=x});shell();draw()}
const _sec=window.showSection;
window.showSection=async function(t){if(t!=='preorders')return _sec.apply(this,arguments);
  await _sec.call(this,'preorders');
  const pt=g('pageTitle');if(pt){pt.textContent='Предзаказы';setTimeout(()=>{pt.textContent='Предзаказы'},0)}
  try{await render()}catch(e){g('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}};
window.preFilter=function(k){FILT=k;shell();draw()};
window.preSearch=function(v){Q=v;draw()};
window.preDel=async function(id){if(!confirm('Удалить предзаказ №'+id+' навсегда?'))return;
  try{await api('/api/admin/preorders/'+id,'DELETE');await render()}catch(e){alert(e.message)}};
window.preEdit=function(id){const o=LST.find(x=>x.id===id);if(!o)return;const cu=o.customer||{};const v=x=>esc(x==null?'':x);
  const opts=Object.keys(ST).map(k=>`<option value="${k}" ${k===o.status?'selected':''}>${esc(ST[k][0])}</option>`).join('');
  openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 style="margin:0">Предзаказ №${o.id}</h2><button type="button" class="btn btn-light" onclick="closeModal()">✕</button></div><p style="color:#6B7280;margin:0 0 16px">${esc(o.productName)} · ${esc(o.sku||'')}</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px"><label style="${lbl}">Статус<select id="pre_st" style="${inp}">${opts}</select></label><label style="${lbl}">Количество, шт.<input id="pre_qty" type="number" min="1" value="${v(o.qty)}" style="${inp}"></label>
<label style="${lbl}">ФИО *<input id="pre_name" value="${v(cu.name)}" style="${inp}"></label><label style="${lbl}">Телефон *<input id="pre_phone" value="${v(cu.phone)}" style="${inp}"></label>
<label style="${lbl}">Telegram * <span style="${hint}">(@ник или номер)</span><input id="pre_tg" value="${v(cu.telegram)}" placeholder="@username" style="${inp}"></label><label style="${lbl}">Email<input id="pre_email" value="${v(cu.email)}" style="${inp}"></label></div>
<label style="${lbl}">Адрес доставки *<input id="pre_addr" value="${v(cu.address)}" style="${inp}"></label>
<label style="${lbl}">Комментарий клиента<textarea id="pre_com" rows="2" style="${inp}">${v(o.comment)}</textarea></label>
<label style="${lbl}">Заметка менеджера <span style="${hint}">(клиент её не видит)</span><textarea id="pre_note" rows="2" style="${inp}">${v(o.note)}</textarea></label>
<p id="pre_err" style="color:#DC2626;font-weight:700"></p><div style="display:flex;gap:10px"><button type="button" class="btn btn-primary" onclick="preSave(${o.id})">Сохранить</button><button type="button" class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,720)};
window.preSave=async function(id){const err=g('pre_err');err.textContent='';const val=k=>g('pre_'+k).value.trim();
  const customer={name:val('name'),phone:val('phone'),telegram:val('tg'),email:val('email'),address:val('addr')};
  if(customer.name.length<2){err.textContent='Укажите ФИО';return}
  if(customer.phone.replace(/\D/g,'').length<10){err.textContent='Укажите телефон полностью';return}
  if(!tgOk(customer.telegram)){err.textContent='Укажите Telegram: @ник, ссылку t.me/ник или номер';return}
  if(customer.address.length<5){err.textContent='Укажите адрес доставки';return}
  try{await api('/api/admin/preorders/'+id,'PUT',{status:g('pre_st').value,qty:Number(val('qty'))||1,customer,comment:val('com'),note:val('note')});closeModal();await render()}catch(e){err.textContent=e.message}};
})();
