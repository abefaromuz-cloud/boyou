/* Вкладка «Заказы»: картинки и ссылки на товары, статусы с доставкой/вручением, удаление. Подключается после admin.js. */
(function(){
const ST={new:['Новый','#1D4ED8','#DBEAFE'],processing:['В работе','#B45309','#FEF3C7'],shipped:['Отправлен','#6D28D9','#EDE9FE'],pickup:['Вручение клиенту','#0E7490','#CFFAFE'],done:['Выполнен','#166534','#DCFCE7'],cancelled:['Отменён','#991B1B','#FEE2E2']};
let ORD=[],PR={},FILT='all',Q='';
const g=id=>document.getElementById(id);
function si(s){return ST[s]||[s||'—','#374151','#E5E7EB']}
function dt(d){if(!d)return '';const x=new Date(d);return isNaN(x)?String(d):x.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}
function dd(d){if(!d)return '';if(/^\d{4}-\d\d-\d\d$/.test(d))return d.split('-').reverse().join('.');const x=new Date(d);return isNaN(x)?String(d):x.toLocaleDateString('ru-RU')}
function imgOf(l){const p=PR[l.id];return l.image||(p&&(p.image||(p.images&&p.images[0])))||''}
function card(o){const s=si(o.status),cu=o.customer||{},items=o.items||[];
  const lines=items.map(l=>{const p=PR[l.id];const im=imgOf(l);
    const nm=p?`<a href="/product.html?id=${l.id}" target="_blank" rel="noopener" style="font-weight:800;color:#141A22">${esc(l.name)} ↗</a>`:`<span style="font-weight:800">${esc(l.name)}</span> <span style="${hint}">(товар удалён из каталога)</span>`;
    return `<div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #F1F3F5"><div style="width:56px;height:56px;border-radius:10px;background:#F3F4F6;overflow:hidden;flex:none;display:grid;place-items:center">${im?`<img src="${esc(im)}" alt="" style="width:100%;height:100%;object-fit:cover">`:'📦'}</div><div style="flex:1;min-width:0">${nm}<div style="${hint}">${esc(l.sku||'без артикула')}</div></div><div style="text-align:right;white-space:nowrap">${l.qty} × ${money(l.price)}<br><b>${money(l.qty*l.price)}</b></div></div>`}).join('');
  const hasCost=items.length>0&&items.every(l=>Number(l.cost)>0);
  const cost=items.reduce((a,l)=>a+(Number(l.cost)||0)*l.qty,0);
  const profit=hasCost?`<div style="${hint};margin-top:6px">Себестоимость: ${money(cost)} · Прибыль: <b style="color:#166534">${money(o.total-cost)}</b></div>`:'';
  const info=[];
  if(o.shipping&&(o.shipping.destination||o.shipping.carrier))info.push(`<div>🚚 <b>Отправка:</b> ${esc([o.shipping.carrier,o.shipping.track?'трек '+o.shipping.track:''].filter(Boolean).join(', ')||'—')}${o.shipping.sentAt?' · '+esc(dd(o.shipping.sentAt)):''}<br><span style="color:#4B5563">Куда: ${esc(o.shipping.destination||'—')}</span></div>`);
  if(o.pickup&&o.pickup.at)info.push(`<div>🤝 <b>Вручение:</b> клиент придёт ${esc(dt(o.pickup.at))}${o.pickup.note?'<br><span style="color:#4B5563">'+esc(o.pickup.note)+'</span>':''}</div>`);
  const infoBox=info.length?`<div style="background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;padding:10px 14px;margin:10px 0;font-size:14px;display:grid;gap:8px">${info.join('')}</div>`:'';
  const acts=(o.status!=='cancelled'?`<button type="button" class="btn btn-primary" style="${sbtn}" onclick="ordStatus(${o.id})">Статус / доставка</button> <button type="button" class="btn btn-light" style="${sbtn}" onclick="ordCancel(${o.id})">Отменить</button> `:'')+`<button type="button" class="btn btn-light" style="${sbtn};color:#DC2626" onclick="ordDelete(${o.id})">Удалить</button>`;
  return `<div style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:18px;margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b style="font-size:18px">Заказ №${o.id}</b> <span style="${hint}">${esc(dt(o.createdAt))}</span></div><span style="background:${s[2]};color:${s[1]};padding:5px 11px;border-radius:99px;font-size:12.5px;font-weight:800">${esc(s[0])}</span></div>
  <div style="margin:10px 0;font-size:14.5px"><b>${esc(cu.name||'Без имени')}</b> · <a href="tel:${esc(cu.phone||'')}" style="color:#FF6A00;font-weight:700">${esc(cu.phone||'')}</a>${cu.address?`<br><span style="color:#4B5563">Адрес: ${esc(cu.address)}</span>`:''}${o.comment?`<br><span style="color:#4B5563">Комментарий: ${esc(o.comment)}</span>`:''}</div>${infoBox}${lines}
  <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap;border-top:1px solid #F1F3F5;padding-top:12px"><div><div style="font-size:18px;font-weight:900">Итого: ${money(o.total)}</div>${profit}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${acts}</div></div></div>`}
function draw(){const q=Q.toLowerCase().trim();
  const list=ORD.filter(o=>(FILT==='all'||o.status===FILT)&&(!q||(o.id+' '+((o.customer&&o.customer.name)||'')+' '+((o.customer&&o.customer.phone)||'')+' '+(o.items||[]).map(l=>l.name+' '+(l.sku||'')).join(' ')).toLowerCase().includes(q)));
  g('ord_list').innerHTML=list.map(card).join('')||'<p style="color:#6B7280">Заказов не найдено.</p>'}
function shell(){const cnt=k=>k==='all'?ORD.length:ORD.filter(o=>o.status===k).length;
  const chips=[['all','Все']].concat(Object.keys(ST).map(k=>[k,ST[k][0]])).map(([k,t])=>`<button type="button" class="btn ${FILT===k?'btn-primary':'btn-light'}" style="${sbtn}" onclick="ordFilter('${k}')">${esc(t)} · ${cnt(k)}</button>`).join(' ');
  g('content').innerHTML=`<div class="section-head"><div><h2>Заказы</h2><p>Состав заказа, картинки и ссылки на товары, статусы доставки.</p></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">${chips}</div><input id="ord_q" placeholder="Поиск: номер, имя, телефон, товар" value="${esc(Q)}" oninput="ordSearch(this.value)" style="width:100%;max-width:460px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit;margin-bottom:18px"><div id="ord_list"></div>`}
window.renderOrdersAdmin=async function(){g('content').innerHTML='<p>Загрузка…</p>';
  const [o,p]=await Promise.all([api('/api/admin/orders'),api('/api/admin/products').catch(()=>[])]);
  ORD=Array.isArray(o)?o:[];PR={};(Array.isArray(p)?p:[]).forEach(x=>{PR[x.id]=x});shell();draw()};
window.ordFilter=function(k){FILT=k;shell();draw()};
window.ordSearch=function(v){Q=v;draw()};
window.ordCancel=async function(id){if(!confirm('Отменить заказ №'+id+'? Товары вернутся на склад. Вернуть заказ в работу потом нельзя.'))return;
  try{await api('/api/admin/orders/'+id,'PUT',{status:'cancelled'});show('orders')}catch(e){alert(e.message)}};
window.ordDelete=async function(id){if(!confirm('Удалить заказ №'+id+' навсегда?\n\nОстаток на складе не изменится. Если товар нужно вернуть на склад, сначала нажмите «Отменить».'))return;
  try{await api('/api/admin/orders/'+id,'DELETE');show('orders')}catch(e){alert(e.message)}};
window.ordStChange=function(){const v=g('os_st').value;g('os_ship').style.display=v==='shipped'?'block':'none';g('os_pick').style.display=v==='pickup'?'block':'none'};
window.ordStatus=function(id){const o=ORD.find(x=>x.id===id);if(!o)return;const sh=o.shipping||{},pk=o.pickup||{},cu=o.customer||{};
  const keys=['new','processing','shipped','pickup','done'];if(!keys.includes(o.status))keys.push(o.status);
  const opts=keys.map(k=>`<option value="${esc(k)}" ${k===o.status?'selected':''}>${esc(si(k)[0])}</option>`).join('');
  const today=new Date().toISOString().slice(0,10);
  openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h2 style="margin:0">Заказ №${o.id}: статус</h2><button class="btn btn-light" onclick="closeModal()">✕</button></div><p style="color:#6B7280;margin:0 0 16px">${esc(cu.name||'')} · ${money(o.total)}</p>
<label style="${lbl}">Статус<select id="os_st" onchange="ordStChange()" style="${inp}">${opts}</select></label>
<div id="os_ship" style="display:${o.status==='shipped'?'block':'none'}"><label style="${lbl}">Куда отправлен заказ * <span style="${hint}">город, адрес или пункт выдачи</span><input id="os_dest" value="${esc(sh.destination||cu.address||'')}" style="${inp}"></label>
<label style="${lbl}">Служба доставки<input id="os_car" list="os_cars" value="${esc(sh.carrier||'')}" style="${inp}"><datalist id="os_cars"><option value="СДЭК"><option value="Почта России"><option value="Деловые Линии"><option value="ПЭК"><option value="Boxberry"><option value="Кит (ТК)"><option value="Доставка силами магазина"></datalist></label>
<label style="${lbl}">Трек-номер<input id="os_track" value="${esc(sh.track||'')}" style="${inp}"></label>
<label style="${lbl}">Дата отправки<input id="os_sent" type="date" value="${esc(sh.sentAt||today)}" style="${inp}"></label></div>
<div id="os_pick" style="display:${o.status==='pickup'?'block':'none'}"><label style="${lbl}">Когда клиент придёт за заказом *<input id="os_at" type="datetime-local" value="${esc(pk.at||'')}" style="${inp}"></label>
<label style="${lbl}">Примечание <span style="${hint}">(необязательно)</span><input id="os_pnote" value="${esc(pk.note||'')}" placeholder="Например: склад, вход № 2" style="${inp}"></label></div>
<p id="os_err" style="color:#DC2626;font-weight:700"></p><div style="display:flex;gap:10px"><button class="btn btn-primary" onclick="ordSave(${o.id})">Сохранить</button><button class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,560)};
window.ordSave=async function(id){const st=g('os_st').value,err=g('os_err');err.textContent='';const body={status:st};
  if(st==='shipped'){const dest=g('os_dest').value.trim();if(!dest){err.textContent='Укажите, куда отправлен заказ';return}body.shipping={carrier:g('os_car').value.trim(),track:g('os_track').value.trim(),destination:dest,sentAt:g('os_sent').value}}
  if(st==='pickup'){const at=g('os_at').value;if(!at){err.textContent='Укажите, когда клиент придёт';return}body.pickup={at,note:g('os_pnote').value.trim()}}
  try{await api('/api/admin/orders/'+id+'/delivery','PUT',body);closeModal();show('orders')}catch(e){err.textContent=e.message}};
})();
