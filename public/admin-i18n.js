/* Раздел «Переводы (中文)»: китайские тексты для товаров, категорий, баннеров, промо-карточек и страниц (вкладка «Страницы» рисуется из admin-pageszh.js). Подключается после admin.js. */
(function(){
const g=id=>document.getElementById(id);
let SRC={},TR={},TAB='products',Q='';
const TABS=[['products','Товары'],['categories','Категории'],['banners','Баннеры'],['promoCards','Промо-карточки'],['pages','Страницы']];
const F={
 products:[['name','Название на китайском',0],['short','Краткое описание на китайском',0],['description','Описание на китайском',1],['specs','Характеристики на китайском',1],['color','Цвет на китайском',0],['volume','Объём на китайском',0],['weight','Вес на китайском',0],['pack','Упаковка на китайском',0]],
 categories:[['name','Название на китайском',0]],
 banners:[['kicker','Надзаголовок на китайском',0],['title','Заголовок на китайском',0],['lead','Подзаголовок на китайском',1],['ctas','Подписи кнопок на китайском (по одной в строке)',1]],
 promoCards:[['title','Заголовок на китайском',0],['text','Текст на китайском',1],['buttonText','Кнопка на китайском',0]]};
const ttl=(k,x)=>k==='products'?((x.sku?x.sku+' · ':'')+x.name):(x.title||x.name||('№'+x.id));
const done=(k,id)=>{const t=(TR[k]||{})[id];return !!(t&&Object.keys(t).length)};
const cut=s=>{s=String(s||'');return s.length>240?s.slice(0,240)+'…':s};
function item(k,x){const t=(TR[k]||{})[x.id]||{};
 const f=F[k].map(([key,label,big])=>{const id='tr_'+k+'_'+x.id+'_'+key,v=esc(t[key]||''),o=x[key];
  return `<label style="${lbl}">${label}${big?`<textarea id="${id}" rows="4" style="${inp}">${v}</textarea>`:`<input id="${id}" value="${v}" style="${inp}">`}${o?`<span style="${hint};display:block;margin-top:-8px;margin-bottom:12px">Оригинал (русский): ${esc(cut(o)).replace(/\n/g,'<br>')}</span>`:''}</label>`}).join('');
 return `<details style="background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:4px 16px;margin-bottom:10px"><summary style="cursor:pointer;padding:12px 0;font-weight:800">${esc(ttl(k,x))} <span id="trb_${k}_${x.id}" style="font-size:12px;font-weight:800;padding:3px 9px;border-radius:99px;margin-left:8px;${done(k,x.id)?'background:#DCFCE7;color:#166534':'background:#F3F4F6;color:#6B7280'}">${done(k,x.id)?'Переведено':'Не переведено'}</span></summary><div style="padding:6px 0 14px">${f}<div style="display:flex;gap:12px;align-items:center"><button type="button" class="btn btn-primary" onclick="trSave('${k}',${x.id})">Сохранить перевод</button><span id="trm_${k}_${x.id}" style="font-weight:700;color:#166534"></span></div></div></details>`}
function list(){const arr=SRC[TAB]||[],q=Q.toLowerCase().trim();
 const L=arr.filter(x=>!q||(ttl(TAB,x)+' '+(x.name||'')).toLowerCase().includes(q));
 g('tr_list').innerHTML=L.map(x=>item(TAB,x)).join('')||'<p style="color:#6B7280">Ничего не найдено.</p>'}
function shell(){const n=k=>(SRC[k]||[]).filter(x=>done(k,x.id)).length,P=TAB==='pages';
 g('content').innerHTML=`<div class="section-head"><div><h2>Переводы (中文)</h2><p>Китайские тексты для сайта. Если поле пустое, на китайской версии показывается русский текст.</p></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">${TABS.map(([k,t])=>`<button type="button" class="btn ${TAB===k?'btn-primary':'btn-light'}" style="${sbtn}" onclick="trTab('${k}')">${t}${k==='pages'?'':` · ${n(k)}/${(SRC[k]||[]).length}`}</button>`).join(' ')}</div>${P?'':`<input placeholder="Поиск по названию или артикулу" value="${esc(Q)}" oninput="trSearch(this.value)" style="width:100%;max-width:460px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit;margin-bottom:18px">`}<div id="tr_list"></div>`;
 if(P){if(window.pzMount)window.pzMount(g('tr_list'));else g('tr_list').innerHTML='<p style="color:#DC2626">Редактор страниц не загрузился. Обновите страницу (Ctrl+F5).</p>'}else list()}
async function load(){g('content').innerHTML='<p>Загрузка…</p>';const d=await api('/api/admin/i18n');SRC=d.src||{};TR=d.tr||{};shell()}
const _sec=window.showSection;
window.showSection=async function(t){if(t!=='i18n')return _sec.apply(this,arguments);
 await _sec.call(this,'i18n');
 const pt=g('pageTitle');if(pt){pt.textContent='Переводы (中文)';setTimeout(()=>{pt.textContent='Переводы (中文)'},0)}
 try{await load()}catch(e){g('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}};
window.trTab=function(k){TAB=k;Q='';shell()};
window.trSearch=function(v){Q=v;list()};
window.trSave=async function(k,id){const data={};F[k].forEach(([key])=>{const el=g('tr_'+k+'_'+id+'_'+key);if(el)data[key]=el.value.trim()});
 const m=g('trm_'+k+'_'+id);
 try{const r=await api('/api/admin/i18n','PUT',{kind:k,id,data});TR[k]=TR[k]||{};if(Object.keys(r.data||{}).length)TR[k][id]=r.data;else delete TR[k][id];
  const b=g('trb_'+k+'_'+id);if(b){const ok=done(k,id);b.textContent=ok?'Переведено':'Не переведено';b.style.background=ok?'#DCFCE7':'#F3F4F6';b.style.color=ok?'#166534':'#6B7280'}
  if(m){m.style.color='#166534';m.textContent='Сохранено'}}
 catch(e){if(m){m.style.color='#DC2626';m.textContent=e.message}}};
})();
