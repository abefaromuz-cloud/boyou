/* Редактор цен за объём (tiers) в форме товара. Подключается после admin.js. */
(function(){
let ON=false,T=[];
const rowSty='display:grid;grid-template-columns:auto 90px auto 110px auto 1fr auto;gap:8px;align-items:center;margin-bottom:8px';
function clean(){const seen={};return T.map(t=>({min:Math.floor(+t.min),price:+t.price})).filter(t=>t.min>=2&&t.price>0&&!seen[t.min]&&(seen[t.min]=1)).sort((a,b)=>a.min-b.min)}
function rows(){const el=document.getElementById('f_tiers_rows');if(!el)return;
  const base=Number((document.getElementById('f_price')||{}).value)||0,cost=Number((document.getElementById('f_cost')||{}).value)||0;
  el.innerHTML=T.map((t,i)=>{const price=+t.price||0;const dis=base>0&&price>0&&price<base?'−'+Math.round((1-price/base)*100)+'%':'';const pf=price>0&&cost>0?'прибыль '+money(price-cost)+'/шт.':'';
    return `<div style="${rowSty}"><span>от</span><input type="number" min="2" value="${esc(t.min)}" oninput="tierSet(${i},'min',this.value)" onchange="tierRows()" style="${inp};margin:0"><span>шт. —</span><input type="number" min="0" step="any" value="${esc(t.price)}" oninput="tierSet(${i},'price',this.value)" onchange="tierRows()" style="${inp};margin:0"><span>₽ за шт.</span><span style="${hint}">${dis} ${pf}</span><button type="button" class="btn btn-light" style="padding:6px 10px;color:#DC2626" onclick="tierDel(${i})">✕</button></div>`}).join('')
   ||'<p style="margin:0 0 8px;color:#6B7280;font-size:13px">Скидок за объём нет — для любого количества действует цена продажи.</p>'}
function inject(){const sp=document.getElementById('f_specs');if(!sp||document.getElementById('f_tiers'))return;const lab=sp.closest('label');if(!lab)return;
  const d=document.createElement('div');d.id='f_tiers';d.style.cssText='border:1px solid #E5E7EB;border-radius:12px;padding:14px 16px;margin:0 0 16px;background:#FAFBFC';
  d.innerHTML=`<div style="${lbl}">Цены за объём <span style="${hint}">— цена за штуку при покупке от N штук. Базовая цена действует от 1 шт.</span></div><div id="f_tiers_rows" style="margin-top:10px"></div><button type="button" class="btn btn-light" onclick="tierAdd()" style="${sbtn}">+ Добавить ступень</button>`;
  lab.parentNode.insertBefore(d,lab.nextSibling);rows()}
window.tierSet=function(i,k,v){if(T[i])T[i][k]=v===''?'':+v};
window.tierRows=rows;
window.tierAdd=function(){const last=T[T.length-1];T.push({min:last?(Math.floor(+last.min)||0)+50:50,price:''});rows()};
window.tierDel=function(i){T.splice(i,1);rows()};
const _open=window.openProduct;
window.openProduct=function(id){const r=_open.apply(this,arguments);const x=PRODUCTS.find(p=>p.id===id)||{};T=(x.tiers||[]).map(t=>({min:t.min,price:t.price}));ON=true;inject();return r};
const _close=window.closeModal;
window.closeModal=function(){ON=false;return _close.apply(this,arguments)};
const _api=window.api;
window.api=function(u,m,d){if(ON&&d&&(m==='PUT'||m==='POST')&&/^\/api\/admin\/products(\/\d+)?$/.test(u)&&('specs' in d)){d.tiers=clean()}return _api.apply(this,arguments)};
})();
