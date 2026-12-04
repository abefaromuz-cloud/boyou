/* Раздел «Кнопки связи»: круглые кнопки телефон/WhatsApp/Telegram/MAX на сайте. Подключается после admin.js. */
(function(){
const g=id=>document.getElementById(id);
const CARDS=[
 ['phone','showPhone','Телефон (кнопка «Позвонить»)','+7 999 123-45-67','Если оставить пустым, кнопка будет звонить на телефон из раздела «Шапка и подвал».'],
 ['whatsapp','showWhatsapp','WhatsApp','+7 999 123-45-67 или https://wa.me/79991234567','Номер телефона, к которому привязан WhatsApp, или ссылка wa.me. Пока поле пустое, кнопка не показывается.'],
 ['telegram','showTelegram','Telegram','@username или https://t.me/username','Ник, ссылка t.me или номер телефона. Пока поле пустое, кнопка не показывается.'],
 ['max','showMax','MAX','https://max.ru/u/…','Ссылка на ваш профиль, чат или канал в MAX (в приложении: профиль → QR-код → «Поделиться»). По номеру телефона ссылку MAX сделать нельзя. Пока поле пустое, кнопка не показывается.']
];
function card(c,l,m){const k=m[0],sk=m[1],lk=l[k];
  return `<div style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:18px;margin-bottom:14px"><label style="display:flex;align-items:center;gap:10px;font-weight:800;font-size:16px;margin-bottom:12px;cursor:pointer"><input type="checkbox" id="cb_${sk}" ${c[sk]!==false?'checked':''} style="width:18px;height:18px"> ${esc(m[2])}</label><input id="cb_${k}" value="${esc(c[k]||'')}" placeholder="${esc(m[3])}" style="${inp}"><p style="${hint};margin:8px 0 0">${esc(m[4])}</p><p style="${hint};margin:6px 0 0">${lk?'Кнопка откроет: <b>'+esc(lk)+'</b>':'Ссылка пока не задана'}</p></div>`}
async function render(msg){g('content').innerHTML='<p>Загрузка…</p>';
  const d=await api('/api/admin/contact-buttons');const c=d.config||{},l=d.links||{};
  g('content').innerHTML=`<div class="section-head"><div><h2>Кнопки связи</h2><p>Маленькие круглые кнопки в правом нижнем углу сайта: позвонить, WhatsApp, Telegram и MAX. Кнопка появляется на сайте, когда вы заполните её поле и нажмёте «Сохранить» — перезапуск не нужен.</p></div></div>${CARDS.map(m=>card(c,l,m)).join('')}<p id="cb_msg" style="font-weight:700;min-height:20px;color:${msg?'#166534':'#DC2626'}">${esc(msg||'')}</p><button type="button" class="btn btn-primary" onclick="cbSave()">Сохранить</button>`}
const _sec=window.showSection;
window.showSection=async function(t){if(t!=='contactbtn')return _sec.apply(this,arguments);
  await _sec.call(this,'contactbtn');
  const pt=g('pageTitle');if(pt){pt.textContent='Кнопки связи';setTimeout(()=>{pt.textContent='Кнопки связи'},0)}
  try{await render()}catch(e){g('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}};
window.cbSave=async function(){const v=k=>g('cb_'+k).value.trim(),ck=k=>g('cb_'+k).checked;
  try{await api('/api/admin/contact-buttons','PUT',{phone:v('phone'),whatsapp:v('whatsapp'),telegram:v('telegram'),max:v('max'),showPhone:ck('showPhone'),showWhatsapp:ck('showWhatsapp'),showTelegram:ck('showTelegram'),showMax:ck('showMax')});await render('Сохранено. Кнопки на сайте обновлены.')}
  catch(e){const m=g('cb_msg');if(m){m.style.color='#DC2626';m.textContent=e.message}}};
})();
