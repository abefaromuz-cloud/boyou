/* Раздел «Клиенты»: база клиентов, карта России по регионам, закупки и прибыль. Подключается после admin.js. */
(function(){
const GEO_URL='https://cdn.jsdelivr.net/gh/codeforgermany/click_that_hood@48ba05ad4c6969e3b3c25735492169227ae411f1/public/data/russia.geojson';
const LF_CSS='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',LF_JS='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const CITY={'казань':'татарстан','набережные челны':'татарстан','екатеринбург':'свердлов','нижний тагил':'свердлов','новосибирск':'новосибирск','краснодар':'краснодар','сочи':'краснодар','новороссийск':'краснодар','самара':'самарск','тольятти':'самарск','уфа':'башкортостан','челябинск':'челябинск','магнитогорск':'челябинск','омск':'омск','ростов-на-дону':'ростов','нижний новгород':'нижегород','красноярск':'красноярск','воронеж':'воронеж','пермь':'перм','волгоград':'волгоград','саратов':'саратов','тюмень':'тюмен','барнаул':'алтайск','ижевск':'удмурт','хабаровск':'хабаровск','владивосток':'примор','иркутск':'иркутск','махачкала':'дагестан','оренбург':'оренбург','кемерово':'кемеров','новокузнецк':'кемеров','томск':'томск','калининград':'калининград','ярославль':'ярослав','рязань':'рязан','липецк':'липецк','тула':'тульск','киров':'кировск','чебоксары':'чуваш','пенза':'пенз','ульяновск':'ульяновск','курск':'курск','белгород':'белгород','тверь':'тверск','иваново':'иванов','владимир':'владимирск','брянск':'брянск','калуга':'калужск','смоленск':'смолен','орел':'орловск','тамбов':'тамбов','астрахань':'астрахан','ставрополь':'ставрополь','симферополь':'крым','севастополь':'севастополь','мурманск':'мурман','архангельск':'архангельск','вологда':'вологод','петрозаводск':'карели','сыктывкар':'коми','псков':'псков','великий новгород':'новгород','чита':'забайкаль','улан-удэ':'бурят','якутск':'саха','благовещенск':'амур','южно-сахалинск':'сахалин','петропавловск-камчатский':'камчат','магадан':'магадан','сургут':'ханты','ханты-мансийск':'ханты','салехард':'ямало','грозный':'чечен','владикавказ':'осети','нальчик':'кабардин','черкесск':'карачаев','назрань':'ингуш','элиста':'калмык','майкоп':'адыг','горно-алтайск':'республика алтай','абакан':'хакас','кызыл':'тыва','йошкар-ола':'марий','саранск':'мордов','курган':'курган','химки':'московск','балашиха':'московск','мытищи':'московск','подольск':'московск','королев':'московск','люберцы':'московск','красногорск':'московск','одинцово':'московск','домодедово':'московск','щелково':'московск','серпухов':'московск','коломна':'московск','пушкино':'московск','раменское':'московск','жуковский':'московск','гатчина':'ленинградск','всеволожск':'ленинградск','спб':'санкт','питер':'санкт'};
let CL=[],ORD=[],GEO=null,FEATS=[],MAP=null,LAYER=null,CUR=null,NAMES=[],SEL='',Q='',MODE='all';
const g=id=>document.getElementById(id);
const norm=p=>{const d=String(p||'').replace(/\D/g,'');return d.length>=10?d.slice(-10):d};
const yo=s=>String(s||'').toLowerCase().replace(/ё/g,'е');
const nameOf=f=>String((f.properties&&(f.properties.name||f.properties.name_latin))||'');
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load '+src));document.head.appendChild(s)})}
function loadCss(href){if(document.querySelector('link[href="'+href+'"]'))return;const l=document.createElement('link');l.rel='stylesheet';l.href=href;document.head.appendChild(l)}
async function ensureMap(){if(GEO&&window.L)return true;try{if(!window.L){loadCss(LF_CSS);await loadScript(LF_JS)}if(!GEO){const r=await fetch(GEO_URL);if(!r.ok)throw new Error('geo');GEO=await r.json();FEATS=(GEO.features||[]).map(f=>({f,name:nameOf(f)})).filter(x=>x.name);FEATS.sort((a,b)=>a.name.localeCompare(b.name,'ru'))}return true}catch(e){return false}}
function suggestRegion(text){const t=yo(text);if(!t.trim()||!FEATS.length)return '';
  const names=FEATS.map(x=>x.name);let best='',bl=0;
  names.forEach(n=>{const w=yo(n).replace(/республика|область|край|автономный округ|автономная|—|-/g,' ').trim().split(/\s+/).filter(x=>x.length>=4)[0]||'';if(!w)return;const stem=w.length>6?w.slice(0,-2):w;if(stem.length>=5&&t.includes(stem)&&stem.length>bl){best=n;bl=stem.length}});
  if(best)return best;
  let ck='',cl=0;Object.keys(CITY).forEach(k=>{if(t.includes(k)&&k.length>cl){ck=k;cl=k.length}});
  if(!ck)return '';const stem=CITY[ck];return names.find(n=>(' '+yo(n)).includes(' '+stem))||''}
function calc(){const by={};
  ORD.forEach(o=>{if(o.status==='cancelled')return;if(MODE==='sent'&&!['shipped','pickup','done'].includes(o.status))return;
    const ph=norm(o.customer&&o.customer.phone);if(!ph)return;
    const a=by[ph]||(by[ph]={orders:0,sum:0,profit:0,units:0,last:''});a.orders++;a.sum+=+o.total||0;
    (o.items||[]).forEach(l=>{a.units+=+l.qty||0;if(Number(l.cost)>0)a.profit+=((+l.price||0)-Number(l.cost))*(+l.qty||0)});
    if(!a.last||o.createdAt>a.last)a.last=o.createdAt});
  const known=new Set(CL.map(c=>norm(c.phone)).filter(Boolean));let unk=0,unkSum=0;
  Object.keys(by).forEach(ph=>{if(!known.has(ph)){unk++;unkSum+=by[ph].sum}});
  const rows=CL.map(c=>Object.assign({c},by[norm(c.phone)]||{orders:0,sum:0,profit:0,units:0,last:''}));
  const reg={};rows.forEach(r=>{const k=r.c.region||'';if(!k)return;const a=reg[k]||(reg[k]={clients:0,orders:0,sum:0,profit:0,units:0});a.clients++;a.orders+=r.orders;a.sum+=r.sum;a.profit+=r.profit;a.units+=r.units});
  const max=Math.max(1,...Object.values(reg).map(r=>r.sum));
  return{rows,reg,unk,unkSum,max}}
function styleFn(f){const n=nameOf(f),r=CUR&&CUR.reg[n],max=CUR?CUR.max:1;const a=r&&r.sum>0?.25+.65*r.sum/max:0;const sel=SEL===n;
  return{weight:sel?2.5:.7,color:sel?'#141A22':'#8A94A3',fillColor:a?'#FF6A00':(r?'#FFD7B8':'#E8ECF1'),fillOpacity:a||(r?.8:.75)}}
function tipHtml(n){const r=CUR&&CUR.reg[n];return esc(n)+(r?'<br>Клиентов: '+r.clients+' · заказов: '+r.orders+'<br>Выручка: <b>'+money(r.sum)+'</b>':'<br><span style="color:#6B7280">нет клиентов</span>')}
function initMap(){const el=g('cl_map');if(!el||!GEO||!window.L)return;
  if(MAP){MAP.remove();MAP=null;LAYER=null}
  MAP=L.map(el,{zoomSnap:.5,minZoom:2,attributionControl:false});
  LAYER=L.geoJSON(GEO,{style:styleFn,onEachFeature:(f,l)=>{const n=nameOf(f);l.bindTooltip(()=>tipHtml(n),{sticky:true});l.on('click',()=>{SEL=SEL===n?'':n;paint()})}}).addTo(MAP);
  try{MAP.fitBounds(LAYER.getBounds(),{padding:[8,8]})}catch(e){MAP.setView([62,95],3)}}
const kp=(a,b)=>`<div style="background:#fff;border:1px solid #E5E7EB;border-radius:12px;padding:12px 14px"><div style="color:#6B7280;font-size:12.5px;font-weight:700">${a}</div><div style="font-size:20px;font-weight:900">${b}</div></div>`;
function rowCli(x){return `<div onclick="clEdit(${x.c.id})" style="cursor:pointer;padding:10px 0;border-bottom:1px solid #F1F3F5"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(x.c.name||x.c.phone||'Без имени')}</b><b>${money(x.sum)}</b></div><div style="${hint}">${esc([x.c.city,x.c.phone].filter(Boolean).join(' · '))} · заказов: ${x.orders}${x.profit?' · прибыль '+money(x.profit):''}</div></div>`}
function sideHtml(){const S=CUR;NAMES=Object.keys(S.reg).sort((a,b)=>S.reg[b].sum-S.reg[a].sum);
  if(SEL){const r=S.reg[SEL]||{clients:0,orders:0,sum:0,profit:0};const list=S.rows.filter(x=>x.c.region===SEL).sort((a,b)=>b.sum-a.sum);
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">${esc(SEL)}</h3><button type="button" class="btn btn-light" style="${sbtn}" onclick="clSel(-1)">✕ Сбросить</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0">${kp('Клиентов',r.clients)}${kp('Заказов',r.orders)}${kp('Выручка',money(r.sum))}${kp('Прибыль',r.profit?money(r.profit):'—')}</div>${list.map(rowCli).join('')||'<p style="color:#6B7280">В этом регионе пока нет клиентов.</p>'}`}
  const top=NAMES.slice(0,10).map((n,i)=>`<button type="button" onclick="clSel(${i})" style="display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:9px 4px;border:0;border-bottom:1px solid #F1F3F5;background:none;font:inherit;cursor:pointer"><span>${i+1}. ${esc(n)} <span style="${hint}">· ${S.reg[n].clients} кл.</span></span><b>${money(S.reg[n].sum)}</b></button>`).join('');
  const best=S.rows.filter(x=>x.sum>0).sort((a,b)=>b.sum-a.sum).slice(0,5).map(rowCli).join('');
  return `<h3 style="margin:0 0 6px">Топ регионов по выручке</h3>${top||'<p style="color:#6B7280">Укажите регионы у клиентов — они появятся на карте.</p>'}<h3 style="margin:18px 0 4px">Лучшие клиенты</h3>${best||'<p style="color:#6B7280">Пока нет закупок.</p>'}`}
function tableHtml(){const q=Q.toLowerCase().trim();
  const rows=CUR.rows.filter(x=>!q||[x.c.name,x.c.phone,x.c.tg,x.c.company,x.c.region,x.c.city,x.c.address].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.sum-a.sum);
  const th='padding:11px 12px;text-align:left;font-size:12.5px;color:#6B7280';
  return `<table style="width:100%;border-collapse:collapse;min-width:880px"><thead><tr style="background:#F9FAFB"><th style="${th}">Клиент</th><th style="${th}">Контакты</th><th style="${th}">Регион / город</th><th style="${th};text-align:right">Заказов</th><th style="${th};text-align:right">Закуплено</th><th style="${th};text-align:right">Прибыль</th><th style="${th}">Последний заказ</th><th style="${th}"></th></tr></thead><tbody>${rows.map(x=>{const c=x.c;return `<tr style="border-top:1px solid #EEF0F3;font-size:14px"><td style="padding:11px 12px"><b>${esc(c.name||'Без имени')}</b>${c.company?`<div style="${hint}">${esc(c.company)}</div>`:''}</td><td style="padding:11px 12px">${esc(c.phone||'')}${c.tg?`<div style="${hint}">${esc(c.tg)}</div>`:''}</td><td style="padding:11px 12px">${c.region?esc(c.region):'<span style="color:#DC2626">не указан</span>'}${c.city?`<div style="${hint}">${esc(c.city)}</div>`:''}</td><td style="padding:11px 12px;text-align:right">${x.orders}</td><td style="padding:11px 12px;text-align:right;font-weight:800">${money(x.sum)}</td><td style="padding:11px 12px;text-align:right">${x.profit?money(x.profit):'—'}</td><td style="padding:11px 12px">${x.last?esc(new Date(x.last).toLocaleDateString('ru-RU')):'—'}</td><td style="padding:11px 12px;white-space:nowrap"><button type="button" class="btn btn-light" style="${sbtn}" onclick="clEdit(${c.id})">Изменить</button> <button type="button" class="btn btn-light" style="${sbtn};color:#DC2626" onclick="clDel(${c.id})">✕</button></td></tr>`}).join('')||'<tr><td colspan="8" style="padding:24px;text-align:center;color:#6B7280">Клиентов нет. Нажмите «+ Клиент» или «Импорт из заказов».</td></tr>'}</tbody></table>`}
function kpi(){const S=CUR,withReg=CL.filter(c=>c.region).length,sum=S.rows.reduce((a,x)=>a+x.sum,0),pr=S.rows.reduce((a,x)=>a+x.profit,0);
  const warn=S.unk?`<div style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:12px;padding:10px 14px;margin-bottom:12px;font-size:14px">Заказы от <b>${S.unk}</b> клиентов (${money(S.unkSum)}) пока не привязаны к базе. Нажмите «Импорт из заказов».</div>`:'';
  g('cl_kpi').innerHTML=warn+`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:16px">${kp('Клиентов',CL.length)}${kp('С указанным регионом',withReg)}${kp('Регионов с клиентами',Object.keys(S.reg).length)}${kp('Закуплено на сумму',money(sum))}${kp('Прибыль (по товарам с себестоимостью)',pr?money(pr):'—')}</div>`}
function paint(){CUR=calc();kpi();if(LAYER)LAYER.setStyle(styleFn);g('cl_side').innerHTML=sideHtml();g('cl_tbl').innerHTML=tableHtml()}
function shell(ok){if(MAP){MAP.remove();MAP=null;LAYER=null}
  g('content').innerHTML=`<style>@media(max-width:1000px){.cl-grid{grid-template-columns:1fr!important}}</style><div class="section-head"><div><h2>Клиенты</h2><p>База клиентов, карта России по регионам, закупки и прибыль.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-light" onclick="clImport()">Импорт из заказов</button><button type="button" class="btn btn-light" onclick="clAuto()">Определить регионы</button><button type="button" class="btn btn-primary" onclick="clEdit(0)">+ Клиент</button></div></div>
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><span style="${hint}">Считать закупки:</span><select onchange="clMode(this.value)" style="padding:9px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><option value="all" ${MODE==='all'?'selected':''}>все заказы, кроме отменённых</option><option value="sent" ${MODE==='sent'?'selected':''}>только отправленные, врученные и выполненные</option></select></div>
<div id="cl_kpi"></div>
<div class="cl-grid" style="display:grid;grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);gap:16px;margin-bottom:22px"><div style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;overflow:hidden">${ok?'<div id="cl_map" style="height:540px;background:#F3F6FA"></div>':'<div style="padding:24px;color:#6B7280">Карта не загрузилась: нет доступа к cdn.jsdelivr.net или unpkg.com. Список клиентов и итоги по регионам справа работают.</div>'}</div><div id="cl_side" style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;padding:16px;max-height:540px;overflow:auto"></div></div>
<h3 style="margin:0 0 10px">Все клиенты</h3><input placeholder="Поиск: имя, телефон, регион, город, адрес" value="${esc(Q)}" oninput="clSearch(this.value)" style="width:100%;max-width:460px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit;margin-bottom:12px"><div id="cl_tbl" style="background:#fff;border:1px solid #E5E7EB;border-radius:16px;overflow:auto"></div>`;
  if(ok)initMap()}
async function render(){g('content').innerHTML='<p>Загрузка…</p>';
  const [cl,ord,ok]=await Promise.all([api('/api/admin/clients'),api('/api/admin/orders'),ensureMap()]);
  CL=Array.isArray(cl)?cl:[];ORD=Array.isArray(ord)?ord:[];shell(ok);paint()}
const _sec=window.showSection;
window.showSection=async function(t){if(t!=='clients')return _sec.apply(this,arguments);
  await _sec.call(this,'clients');
  const pt=g('pageTitle');if(pt){pt.textContent='Клиенты';setTimeout(()=>{pt.textContent='Клиенты'},0)}
  try{await render()}catch(e){g('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}};
window.clSel=function(i){SEL=i<0?'':(NAMES[i]||'');paint()};
window.clSearch=function(v){Q=v;g('cl_tbl').innerHTML=tableHtml()};
window.clMode=function(v){MODE=v;paint()};
window.clDel=async function(id){const c=CL.find(x=>x.id===id);if(!c||!confirm('Удалить клиента «'+(c.name||c.phone)+'» из базы?\n\nЗаказы клиента останутся.'))return;
  try{await api('/api/admin/clients/'+id,'DELETE');await render()}catch(e){alert(e.message)}};
window.clImport=async function(){if(!confirm('Добавить в базу клиентов из заказов? Уже имеющиеся телефоны пропускаются. Регион потом можно определить кнопкой «Определить регионы».'))return;
  try{const r=await api('/api/admin/clients/import','POST',{});alert('Добавлено клиентов: '+r.added+'\nВсего в базе: '+r.total);await render()}catch(e){alert(e.message)}};
window.clAuto=async function(){if(!FEATS.length){alert('Карта регионов не загрузилась, автоопределение недоступно. Укажите регион вручную.');return}
  const todo=CL.filter(c=>!c.region&&(c.address||c.city)).map(c=>({c,r:suggestRegion((c.city||'')+' '+(c.address||''))})).filter(x=>x.r);
  const empty=CL.filter(c=>!c.region).length;
  if(!todo.length){alert('Не удалось определить регион по адресам. Клиентов без региона: '+empty+'. Укажите регион вручную в карточке клиента.');return}
  const sample=todo.slice(0,6).map(x=>'• '+(x.c.name||x.c.phone)+' → '+x.r).join('\n');
  if(!confirm('Регион определён у '+todo.length+' из '+empty+' клиентов без региона:\n\n'+sample+(todo.length>6?'\n…':'')+'\n\nПрименить? Подбор приблизительный, потом можно поправить в карточке клиента.'))return;
  try{for(const x of todo)await api('/api/admin/clients/'+x.c.id,'PUT',{region:x.r});await render()}catch(e){alert(e.message)}};
window.clGuess=function(){const r=suggestRegion((g('cl_city').value||'')+' '+(g('cl_address').value||''));if(r)g('cl_region').value=r;else alert('Регион по адресу определить не удалось — выберите из списка подсказок.')};
window.clEdit=function(id){const c=CL.find(x=>x.id===id)||{};const v=k=>esc(c[k]||'');
  openModal(`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h2 style="margin:0">${c.id?'Клиент':'Новый клиент'}</h2><button type="button" class="btn btn-light" onclick="closeModal()">✕</button></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 14px"><label style="${lbl}">Имя *<input id="cl_name" value="${v('name')}" style="${inp}"></label><label style="${lbl}">Телефон<input id="cl_phone" value="${v('phone')}" style="${inp}"></label>
<label style="${lbl}">Telegram <span style="${hint}">(@ник)</span><input id="cl_tg" value="${v('tg')}" placeholder="@username" style="${inp}"></label><label style="${lbl}">Компания<input id="cl_company" value="${v('company')}" style="${inp}"></label>
<label style="${lbl}">Регион <span style="${hint}">(выберите из подсказок)</span><input id="cl_region" list="cl_regs" value="${v('region')}" style="${inp}"><datalist id="cl_regs">${FEATS.map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist></label><label style="${lbl}">Город<input id="cl_city" value="${v('city')}" style="${inp}"></label></div>
<label style="${lbl}">Адрес<input id="cl_address" value="${v('address')}" style="${inp}"></label>
<div style="margin:-6px 0 14px"><button type="button" class="btn btn-light" style="${sbtn}" onclick="clGuess()">Подобрать регион по адресу и городу</button></div>
<label style="${lbl}">Заметка<textarea id="cl_note" rows="3" style="${inp}">${v('note')}</textarea></label>
<p id="cl_err" style="color:#DC2626;font-weight:700"></p><div style="display:flex;gap:10px"><button type="button" class="btn btn-primary" onclick="clSave(${c.id||0})">Сохранить</button><button type="button" class="btn btn-light" onclick="closeModal()">Отмена</button></div>`,720)};
window.clSave=async function(id){const v=k=>g('cl_'+k).value.trim(),err=g('cl_err');err.textContent='';
  const data={name:v('name'),phone:v('phone'),tg:v('tg'),company:v('company'),region:v('region'),city:v('city'),address:v('address'),note:v('note')};
  if(!data.name&&!data.phone){err.textContent='Укажите имя или телефон';return}
  if(FEATS.length&&data.region&&!FEATS.some(x=>x.name===data.region)){err.textContent='Выберите регион из списка подсказок, иначе он не появится на карте';return}
  try{if(id)await api('/api/admin/clients/'+id,'PUT',data);else await api('/api/admin/clients','POST',data);closeModal();await render()}catch(e){err.textContent=e.message}};
})();
