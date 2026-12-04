const API={async get(u){const r=await fetch(u);if(!r.ok)throw 0;return r.json()},async send(u,method,data,token){const r=await fetch(u,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Ошибка');return d}};
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{u=String(u||'').trim();return /^(https?:|tel:|mailto:|\/|#)/i.test(u)?u:'#'};
const telUrl=p=>'tel:'+String(p||'').replace(/[^\d+]/g,'');
const imgUrl=u=>{u=String(u||'').trim();if(!u)return '';return /^(https?:|data:|\/)/i.test(u)?u:'/'+u};
const phonesOf=(...v)=>[...new Set(v.join(',').split(/[,;|\/\n]+|\s+(?=\+7|8\s?\()/).map(x=>x.trim()).filter(x=>x.replace(/\D/g,'').length>=7))];
function cart(){try{return JSON.parse(localStorage.getItem('boyoucart')||'[]')}catch(e){return[]}}
function lsGet(k){try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch(e){return[]}}
const favs=()=>lsGet('boyoufav'),cmps=()=>lsGet('boyoucmp');
function badge(id,n){document.querySelectorAll('#'+id).forEach(el=>{el.textContent=n;el.style.display=n>0?'':'none'})}
function updateCounts(){badge('cartCount',cart().reduce((s,i)=>s+i.qty,0));badge('favCount',favs().length);badge('cmpCount',cmps().length)}
function setCart(c){localStorage.setItem('boyoucart',JSON.stringify(c));updateCounts()}
function notify(msg){const t=document.getElementById('toast');if(!t)return;t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>{t.classList.remove('show')},1800)}
function toggleFav(id,btn){id=Number(id);const l=favs(),i=l.indexOf(id);if(i<0)l.push(id);else l.splice(i,1);localStorage.setItem('boyoufav',JSON.stringify(l));if(btn)btn.classList.toggle('on',i<0);updateCounts();notify(i<0?'Добавлено в избранное':'Удалено из избранного');if(window.onListChange)window.onListChange()}
function toggleCmp(id,btn){id=Number(id);const l=cmps(),i=l.indexOf(id);if(i<0){if(l.length>=4){notify('В сравнении может быть не больше 4 товаров');return}l.push(id)}else l.splice(i,1);localStorage.setItem('boyoucmp',JSON.stringify(l));if(btn)btn.classList.toggle('on',i<0);updateCounts();notify(i<0?'Добавлено к сравнению':'Убрано из сравнения');if(window.onListChange)window.onListChange()}
function add(p){const c=cart();const f=c.find(i=>i.id===p.id);if(f)f.qty++;else c.push({id:p.id,qty:1});setCart(c);notify('Добавлено в корзину')}
const ICO={search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',cmp:'<path d="M5 20V10M10 20V4M15 20V13M20 20V8"/>',bag:'<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',wa:'<path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z"/>',tg:'<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l12-9"/>',max:'<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/><path d="M8 15V9l4 4 4-4v6"/>',chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" stroke-width="2.6"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>'};
const svg=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;

(function(){const s=document.createElement('style');s.textContent=`
:root{--accent:#FF6A00;--ink:#141A22}
#siteHeader{display:contents}
.ic{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.logo span{background:var(--accent)!important;color:#fff!important;box-shadow:0 6px 14px rgba(255,106,0,.28)}
.logo{color:var(--ink)}
.hd-top{background:#fff;border-bottom:1px solid #EEF0F3;font-size:13px;color:#6B7280}.hd-top .container{display:flex;gap:22px;align-items:center;min-height:38px}
.hd-main{background:#fff}.hd-main-in{display:flex;align-items:center;gap:28px;min-height:88px}
.hd-main .logo{font-size:26px;letter-spacing:-.5px}
.hd-search{flex:1;max-width:560px;display:flex;background:#F3F4F6;border-radius:10px;overflow:hidden;border:1px solid transparent}.hd-search:focus-within{border-color:var(--accent);background:#fff}
.hd-search input{flex:1;border:0;outline:0;background:transparent;font:inherit;padding:0 16px;height:48px;min-width:0}
.hd-search button{width:58px;border:0;background:var(--accent);color:#fff;cursor:pointer;display:grid;place-items:center}
.hd-actions{display:flex;align-items:center;gap:30px;margin-left:auto}
.hd-phone{position:relative;display:flex;align-items:center;gap:8px}
.hd-ph-lines a{display:block;font-weight:800;font-size:15.5px;line-height:1.4;white-space:nowrap;color:var(--ink)}.hd-ph-lines a:hover{color:var(--accent)}
.hd-ph-btn{width:26px;height:26px;border-radius:50%;background:#F3F4F6;border:0;cursor:pointer;display:grid;place-items:center;color:#374151;padding:0}.hd-ph-btn .ph-ico{display:none}.ph-chev{font-size:13px;line-height:1;font-weight:400}
.hd-ph-pop{display:none;position:absolute;right:0;top:calc(100% + 12px);background:#fff;border:1px solid #E5E7EB;border-radius:12px;box-shadow:0 18px 40px rgba(20,26,34,.16);padding:14px 18px;min-width:250px;z-index:70;flex-direction:column;gap:8px}
.hd-phone.open .hd-ph-pop{display:flex}.hd-ph-pop a{font-weight:700;color:var(--ink)}.hd-ph-pop span{font-size:13px;color:#6B7280}
.hd-tools{display:flex;gap:24px}
.hd-tool{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12.5px;font-weight:600;color:#374151;min-width:62px}.hd-tool .ic{width:30px;height:30px;color:var(--accent)}.hd-tool:hover{color:var(--accent)}
.hd-tool .cart-count{position:absolute;top:-7px;left:50%;right:auto;margin-left:6px;background:#E11D2E}
.hd-nav{background:#fff;border-top:1px solid #E5E7EB;border-bottom:1px solid #E5E7EB;position:sticky;top:0;z-index:60}
.hd-nav-in{display:flex;align-items:stretch;gap:6px;min-height:56px}
.hd-cat{position:relative;flex:0 0 260px}
.hd-cat-btn{width:100%;height:100%;min-height:56px;display:flex;align-items:center;gap:12px;padding:0 20px;background:var(--accent);color:#fff;border:0;font:inherit;font-weight:800;cursor:pointer;text-align:left}
.hd-cat-btn .ic{width:22px;height:22px}.hd-cat-btn i{margin-left:auto;font-style:normal;font-size:12px}
.hd-cat-menu{display:none;position:absolute;left:0;right:0;top:100%;background:#fff;border:1px solid #E5E7EB;border-top:0;box-shadow:0 20px 40px rgba(20,26,34,.14);border-radius:0 0 12px 12px;padding:8px 0;max-height:70vh;overflow:auto}
.hd-cat.open .hd-cat-menu{display:block}@media(hover:hover){.hd-cat:hover .hd-cat-menu{display:block}}
.hd-cat-menu a{display:flex;align-items:center;gap:12px;padding:11px 20px;font-weight:600;color:#1F2937}.hd-cat-menu a:hover{background:#FFF4EA;color:var(--accent)}.hd-cat-menu a i{font-style:normal;width:24px;text-align:center}.hd-cat-menu a em{margin-left:auto;font-style:normal;font-size:12px;color:#9CA3AF}
.hd-links{display:flex;align-items:center;gap:6px;padding-left:14px;overflow-x:auto;scrollbar-width:none}.hd-links::-webkit-scrollbar{display:none}
.hd-links a{padding:8px 14px;font-weight:700;font-size:14.5px;color:#1F2937;white-space:nowrap;border-radius:8px;text-transform:uppercase;letter-spacing:.2px}.hd-links a:hover,.hd-links a.cur{color:var(--accent)}
@media(max-width:1100px){.hd-actions{gap:16px}.hd-ph-lines{display:none}.hd-ph-btn{width:40px;height:40px}.hd-ph-btn .ph-chev{display:none}.hd-ph-btn .ph-ico{display:block}.hd-ph-btn .ic{width:20px;height:20px}.hd-tools{gap:16px}.hd-cat{flex-basis:220px}}
@media(max-width:700px){.hd-top{display:none}.hd-main-in{flex-wrap:wrap;gap:10px 12px;min-height:0;padding:12px 0}.hd-main .logo{font-size:22px;margin-right:auto}.hd-actions{order:2}.hd-search{order:3;flex:1 0 100%;max-width:none}.hd-search input{height:44px}.hd-tool{min-width:0}.hd-tool .t{display:none}.hd-tool .ic{width:27px;height:27px}.hd-tools{gap:14px}.hd-nav-in{min-height:48px}.hd-cat{flex-basis:auto}.hd-cat-btn{min-height:48px;padding:0 14px}.hd-cat-menu{position:fixed;left:0;right:0;top:auto;border-radius:0}.hd-ph-pop{right:-60px}}
footer{background:#F1F3F6!important;color:#4B5563!important;border-top:1px solid #E5E7EB}
footer h4{color:var(--ink)!important}
footer a{color:#4B5563!important}footer a:hover{color:var(--accent)!important}
footer p,footer span{color:#6B7280!important}
footer .logo{color:var(--ink)!important}
footer .footer-bottom{border-top:1px solid #E1E5EA!important}
.b2b-inner{background:linear-gradient(135deg,#FFF1E3 0%,#FFFFFF 70%)!important;color:var(--ink)!important;border:1px solid #F3D9C0!important;box-shadow:0 18px 40px rgba(20,26,34,.06)!important}
.b2b-inner h2{color:var(--ink)!important}
.b2b-inner>div>p,.b2b-inner p{color:#4B5563!important}
.b2b-inner .kicker{background:#FFE3C9!important;color:#C2540A!important;border-color:transparent!important}
.b2b-inner .promo{background:#fff!important;border:1px solid #E5E7EB!important}
.pc-media{position:relative}.pc-ph{width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:clamp(16px,2vw,24px);letter-spacing:-.5px;color:#9AA4B1;background:linear-gradient(145deg,#EEF1F5,#E3E8EE);text-align:center;padding:6px}
.pc-badge{position:absolute;top:10px;left:10px;font-size:10.5px;font-weight:800;padding:4px 9px;border-radius:99px;color:#fff;text-transform:uppercase;letter-spacing:.3px}.pc-badge.hit{background:#FF6A00}.pc-badge.new{background:#2E7CF6}
.pc-tools{position:absolute;top:10px;right:10px;display:flex;flex-direction:column;gap:6px;z-index:2}
.pc-tool{width:32px;height:32px;border-radius:50%;border:0;background:rgba(255,255,255,.94);color:#6B7280;display:grid;place-items:center;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.14);padding:0}.pc-tool .ic{width:17px;height:17px}.pc-tool:hover{color:var(--accent)}.pc-tool.on{background:var(--accent);color:#fff}
.pc-meta{font-size:12px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pc-meta:empty{display:none}
.pc-av{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#374151}.pc-av i{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}
.cats{display:flex!important;flex-wrap:nowrap;gap:10px;overflow-x:auto;padding:2px 2px 8px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.cat{flex:0 0 auto;min-width:128px;padding:14px 16px;scroll-snap-align:start;white-space:nowrap}.cat i{font-size:22px}.cat b{font-size:13px;margin-top:6px}
.grid{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))!important;gap:16px!important}
.grid .card h3{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3}
@media(max-width:600px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}.grid .card .body{padding:11px;gap:4px}.grid .card h3{font-size:13.5px}.grid .card .price{font-size:16px}.grid .card .price-row{flex-direction:column;align-items:stretch;gap:7px}.grid .card .add{width:100%;padding:9px 6px;font-size:13px}.cat{min-width:112px;padding:12px}}
.tabs{display:flex;gap:8px;flex-wrap:wrap}.tab{border:1px solid #E5E7EB;background:#fff;border-radius:99px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer;color:#4B5563}.tab.on{background:#141A22;color:#fff;border-color:#141A22}
.chips{display:flex;gap:10px;flex-wrap:wrap}.chip{background:#fff;border:1px solid #E5E7EB;border-radius:99px;padding:11px 18px;font-weight:700}
.two{display:grid;grid-template-columns:1.1fr .9fr;gap:36px;align-items:center}.two p{color:#4B5563;font-size:16px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.step{background:#fff;border:1px solid #E5E7EB;border-radius:18px;padding:24px}.step b{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#FF6A00;color:#fff;margin-bottom:12px}
@media(max-width:1000px){.two{grid-template-columns:1fr}.steps{grid-template-columns:1fr}}
.cmp-wrap{overflow-x:auto;background:#fff;border:1px solid #E5E7EB;border-radius:14px}.cmp{border-collapse:collapse;width:100%;min-width:560px}.cmp th,.cmp td{padding:14px 16px;border-bottom:1px solid #EEF0F3;text-align:left;vertical-align:top;font-size:14px}.cmp th{width:150px;color:#6B7280;font-weight:600;background:#FAFBFC}.cmp td img{width:120px;height:120px;object-fit:cover;border-radius:10px;margin-bottom:8px}.cmp .x{background:none;border:0;color:#9CA3AF;cursor:pointer;font-size:13px;padding:0;margin-top:6px}.cmp .x:hover{color:#E11D2E}.cmp td a.nm{font-weight:800;display:block}
.empty-box{background:#fff;border:1px dashed #D1D5DB;border-radius:16px;padding:48px 20px;text-align:center;color:#6B7280}.empty-box h3{color:var(--ink);margin:0 0 8px}
.hd-burger{display:none;width:44px;height:44px;border:0;border-radius:10px;background:#F3F4F6;color:var(--ink);cursor:pointer;place-items:center;padding:0;flex:none}.hd-burger .ic{width:24px;height:24px}
.dr-ov{position:fixed;inset:0;background:rgba(10,15,20,.55);opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s;z-index:998}
.dr{position:fixed;top:0;bottom:0;left:0;width:min(86vw,340px);background:#fff;z-index:999;transform:translateX(-100%);visibility:hidden;transition:transform .28s,visibility .28s;display:flex;flex-direction:column;box-shadow:0 0 40px rgba(0,0,0,.25)}
body.dr-open{overflow:hidden}body.dr-open .dr{transform:none;visibility:visible}body.dr-open .dr-ov{opacity:1;visibility:visible}
.dr-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #EEF0F3}.dr-head .logo{font-size:20px}
.dr-x{width:40px;height:40px;border:0;border-radius:10px;background:#F3F4F6;font-size:26px;line-height:1;cursor:pointer;color:var(--ink)}
.dr-body{overflow-y:auto;flex:1;padding:6px 0 24px;-webkit-overflow-scrolling:touch}
.dr-body h5{margin:16px 20px 6px;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#9CA3AF}
.dr-body a{display:flex;align-items:center;gap:12px;padding:12px 20px;font-weight:600;color:#1F2937}.dr-body a:hover,.dr-body a:active{background:#FFF4EA;color:var(--accent)}.dr-body a.cur{color:var(--accent)}
.dr-body a i{font-style:normal;width:24px;text-align:center}.dr-body a em{margin-left:auto;font-style:normal;font-size:12px;color:#9CA3AF}
.dr-body .dr-ph{font-weight:800}
@media(max-width:800px){.hd-burger{display:grid}.hd-nav{display:none}}
.fab{position:fixed;right:14px;bottom:16px;z-index:90;display:flex;flex-direction:column-reverse;align-items:center;gap:12px}
.fab-main{position:relative;width:56px;height:56px;border-radius:50%;border:0;padding:0;background:var(--accent);color:#fff;cursor:pointer;display:grid;place-items:center;box-shadow:0 10px 24px -6px rgba(255,106,0,.7);transition:transform .2s}
.fab-main:active{transform:scale(.93)}
.fab-main::before{content:'';position:absolute;inset:0;border-radius:50%;animation:fabPulse 2.4s infinite}
.fab.open .fab-main::before{animation:none}
@keyframes fabPulse{0%{box-shadow:0 0 0 0 rgba(255,106,0,.55)}70%{box-shadow:0 0 0 16px rgba(255,106,0,0)}100%{box-shadow:0 0 0 0 rgba(255,106,0,0)}}
.fab-main .ic{position:absolute;width:26px;height:26px;stroke:#fff;transition:transform .3s,opacity .2s}
.fab-main .i-x{opacity:0;transform:rotate(-90deg) scale(.5)}
.fab.open .fab-main .i-chat{opacity:0;transform:rotate(90deg) scale(.5)}
.fab.open .fab-main .i-x{opacity:1;transform:none}
.fab-list{display:flex;flex-direction:column-reverse;align-items:center;gap:10px}
.fab-list a{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:#fff;box-shadow:0 8px 20px -6px rgba(20,26,34,.5);opacity:0;visibility:hidden;pointer-events:none;transform:translateY(24px) scale(.4);transition:transform .35s cubic-bezier(.34,1.56,.64,1),opacity .2s,visibility 0s .35s;transition-delay:calc(var(--i)*45ms),calc(var(--i)*45ms),.35s}
.fab.open .fab-list a{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition-delay:calc(var(--i)*45ms),calc(var(--i)*45ms),0s}
.fab-list a:active{transform:scale(.94)}
.fab-list a .ic{width:22px;height:22px;stroke:#fff}
.fab .f-phone{background:var(--accent)}.fab .f-wa{background:#25D366}.fab .f-tg{background:#229ED9}.fab .f-max{background:linear-gradient(135deg,#3FA9F5,#7B4DF0)}
.fab.single .fab-main{display:none}
body:has(.pp-bar) .fab{bottom:86px}
@media(min-width:801px){.fab{right:22px;bottom:22px}.fab-main{width:60px;height:60px}.fab-list a{width:50px;height:50px}}
@media(prefers-reduced-motion:reduce){.fab-main::before{animation:none}.fab-list a{transition:opacity .1s,visibility 0s}}
`;document.head.appendChild(s)})();

function avail(p){const s=Number(p.stock)||0,min=Number(p.minStock);if(s<=0)return{t:'Нет в наличии — под заказ',c:'#9CA3AF'};if(s<(isNaN(min)?5:Math.max(min,1)))return{t:'Мало',c:'#F59E0B'};if(s<100)return{t:'Много',c:'#16A34A'};return{t:'Очень много',c:'#16A34A'}}
function productCard(p){const a=avail(p);
 const meta=[p.pack?'В упаковке: '+p.pack:'',p.volume?'Объём: '+p.volume:''].filter(Boolean).join(' · ');
 const bdg=p.badge==='hit'?'<span class="pc-badge hit">Лидер продаж</span>':p.badge==='new'?'<span class="pc-badge new">Новинка</span>':'';
 const tools=`<div class="pc-tools"><button type="button" class="pc-tool${favs().includes(Number(p.id))?' on':''}" title="В избранное" aria-label="В избранное" onclick="event.preventDefault();event.stopPropagation();toggleFav(${p.id},this)">${svg('heart')}</button><button type="button" class="pc-tool${cmps().includes(Number(p.id))?' on':''}" title="К сравнению" aria-label="К сравнению" onclick="event.preventDefault();event.stopPropagation();toggleCmp(${p.id},this)">${svg('cmp')}</button></div>`;
 return `<a class="card" href="/product.html?id=${p.id}"><div class="media pc-media">${p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`:`<div class="pc-ph">${esc(p.sku||'BOYOU')}</div>`}${bdg}${tools}</div><div class="body"><span class="sku">Арт. ${esc(p.sku||p.id)}</span><h3 title="${esc(p.name)}">${esc(p.name)}</h3><p class="pc-meta">${esc(meta)}</p><div class="pc-av"><i style="background:${a.c}"></i>${esc(a.t)}</div><div class="price-row"><div><span class="price">${money(p.price)}</span>${p.oldPrice?`<span class="old">${money(p.oldPrice)}</span>`:''}</div><button class="add" onclick="event.preventDefault();add({id:${p.id}})">В корзину</button></div></div></a>`}

const DEFAULT_SETTINGS={header:{logoLetter:'B',logoText:'BOYOU',logoImage:'',notice:'',noticeActive:false,menu:[{label:'О нас',url:'/page-about.html'},{label:'Доставка',url:'/page-delivery.html'},{label:'Партнёрам',url:'/page-partners.html'},{label:'Контакты',url:'/page-contacts.html'}],phone:'+7 993 108-06-11',showPhone:true,showSearch:true,searchPlaceholder:'Поиск по каталогу…',showCart:true},footer:{about:'Официальный представитель BOYOU в России. Клеи-герметики, праймеры и материалы для вклейки автостёкол.',columns:[],phone:'+7 993 108-06-11',email:'sales@boyou.ru',address:'',workHours:'',socials:[],copyright:'© BOYOU',bottomText:''}};
let SETTINGS=(()=>{try{const c=JSON.parse(localStorage.getItem('boyousettings'));if(c&&c.header&&c.footer)return c}catch(e){}return DEFAULT_SETTINGS})();

function pathOf(u){try{const x=new URL(String(u||''),location.origin);return x.pathname+(x.search||'')}catch(e){return String(u||'')}}
function topMenu(list){
 const m=(Array.isArray(list)?list:[]);
 const hasAbout=m.some(l=>pathOf(l.url)==='/page-about.html');
 return m.map(l=>{if(pathOf(l.url)==='/catalog.html')return hasAbout?null:{label:'О нас',url:'/page-about.html'};return l}).filter(Boolean)}

function renderHeader(s){const h=s.header,f=s.footer;
 const logo=h.logoImage?`<img src="${esc(h.logoImage)}" alt="${esc(h.logoText)}" style="height:40px;width:auto">`:`<span>${esc(h.logoLetter)}</span>`;
 const notice=h.noticeActive&&h.notice?`<div style="background:#FF6A00;color:#fff;text-align:center;padding:8px 14px;font-size:13.5px;font-weight:700">${esc(h.notice)}</div>`:'';
 const left=f.workHours||'Официальный представитель BOYOU в России';
 const phones=phonesOf(h.phone||f.phone).slice(0,3);
 const top=`<div class="hd-top"><div class="container"><span>${esc(left)}</span></div></div>`;
 const search=h.showSearch?`<form class="hd-search" onsubmit="location.href='/catalog.html?q='+encodeURIComponent(document.getElementById('q').value);return false"><input id="q" placeholder="${esc(h.searchPlaceholder||'Поиск по каталогу…')}" autocomplete="off"><button type="submit" aria-label="Найти">${svg('search')}</button></form>`:'';
 const popRows=phones.map(p=>`<a href="${esc(telUrl(p))}">${esc(p)}</a>`).join('')+(f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:'')+(f.workHours?`<span>${esc(f.workHours)}</span>`:'');
 const phoneBlock=h.showPhone!==false&&phones.length?`<div class="hd-phone" id="hdPhone"><div class="hd-ph-lines">${phones.map(p=>`<a href="${esc(telUrl(p))}">${esc(p)}</a>`).join('')}</div><button class="hd-ph-btn" type="button" aria-label="Контакты" onclick="togglePhone(event)"><b class="ph-chev">▾</b><span class="ph-ico">${svg('phone')}</span></button><div class="hd-ph-pop">${popRows}</div></div>`:'';
 const tools=`<div class="hd-tools"><a class="hd-tool" href="/favorites.html" aria-label="Избранное">${svg('heart')}<span class="t">Избранное</span><span class="cart-count" id="favCount" style="display:none">0</span></a><a class="hd-tool" href="/compare.html" aria-label="Сравнение">${svg('cmp')}<span class="t">Сравнение</span><span class="cart-count" id="cmpCount" style="display:none">0</span></a>${h.showCart!==false?`<a class="hd-tool" href="/cart.html" aria-label="Корзина">${svg('bag')}<span class="t">Корзина</span><span class="cart-count" id="cartCount" style="display:none">0</span></a>`:''}</div>`;
 const here=location.pathname;
 const links=topMenu(h.menu).map(l=>`<a href="${esc(safeUrl(l.url))}"${pathOf(l.url).split('?')[0]===here?' class="cur"':''}>${esc(l.label)}</a>`).join('');
 const drPhones=phones.map(p=>`<a class="dr-ph" href="${esc(telUrl(p))}">${esc(p)}</a>`).join('')+(f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:'');
 const burger=`<button class="hd-burger" type="button" aria-label="Открыть меню" onclick="toggleDrawer(true)">${svg('menu')}</button>`;
 const drawer=`<div class="dr-ov" onclick="toggleDrawer(false)"></div><aside class="dr" id="drawer" aria-hidden="true"><div class="dr-head"><a class="logo" href="/">${logo}${esc(h.logoText)}</a><button class="dr-x" type="button" aria-label="Закрыть меню" onclick="toggleDrawer(false)">×</button></div><div class="dr-body"><h5>Каталог товаров</h5><div id="drCats"></div>${links?`<h5>Меню</h5>${links}`:''}${drPhones?`<h5>Контакты</h5>${drPhones}`:''}</div></aside>`;
 return notice+top+`<div class="hd-main"><div class="container hd-main-in">${burger}<a class="logo" href="/">${logo}${esc(h.logoText)}</a>${search}<div class="hd-actions">${phoneBlock}${tools}</div></div></div><div class="hd-nav"><div class="container hd-nav-in"><div class="hd-cat" id="hdCat"><button class="hd-cat-btn" type="button" onclick="toggleCats(event)">${svg('menu')}<span>Каталог товаров</span><i>▼</i></button><div class="hd-cat-menu" id="hdCats"></div></div><nav class="hd-links">${links}</nav></div></div>`+drawer}

function togglePhone(e){e.stopPropagation();document.getElementById('hdPhone').classList.toggle('open')}
function toggleCats(e){e.stopPropagation();document.getElementById('hdCat').classList.toggle('open')}
function toggleDrawer(o){document.body.classList.toggle('dr-open',!!o);const d=document.getElementById('drawer');if(d)d.setAttribute('aria-hidden',o?'false':'true')}
function setFab(o){const f=document.getElementById('fab');if(!f||f.classList.contains('single'))return;f.classList.toggle('open',!!o);const b=f.querySelector('.fab-main');if(b)b.setAttribute('aria-expanded',o?'true':'false')}
function toggleFab(e){if(e)e.stopPropagation();const f=document.getElementById('fab');if(f)setFab(!f.classList.contains('open'))}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){toggleDrawer(false);setFab(false)}});
window.addEventListener('resize',()=>{if(window.innerWidth>800)toggleDrawer(false)});
document.addEventListener('click',e=>{const c=document.getElementById('hdCat');if(c&&!c.contains(e.target))c.classList.remove('open');const p=document.getElementById('hdPhone');if(p&&!p.contains(e.target))p.classList.remove('open');const f=document.getElementById('fab');if(f&&(!f.contains(e.target)||e.target.closest('.fab-list a')))setFab(false)});
let HD_CATS_HTML=null;
async function loadHdCats(){const el=document.getElementById('hdCats');if(!el)return;
 if(HD_CATS_HTML===null){try{const [cats,prods]=await Promise.all([API.get('/api/categories'),API.get('/api/products').catch(()=>[])]);
  const cnt={};prods.forEach(p=>{cnt[p.categoryId]=(cnt[p.categoryId]||0)+1});
  let list=cats.filter(c=>cnt[c.id]);if(!list.length)list=cats;
  HD_CATS_HTML=`<a href="/catalog.html"><i>📋</i>Все товары</a>`+list.map(c=>`<a href="/catalog.html?category=${esc(c.id)}"><i>${esc(c.icon||'•')}</i>${esc(c.name)}${cnt[c.id]?`<em>${cnt[c.id]}</em>`:''}</a>`).join('')}catch(e){HD_CATS_HTML='<a href="/catalog.html"><i>📋</i>Все товары</a>'}}
 el.innerHTML=HD_CATS_HTML;const dc=document.getElementById('drCats');if(dc)dc.innerHTML=HD_CATS_HTML}

let FAB_DATA=null;
function drawFab(){const d=FAB_DATA||{};
 const site=phonesOf(SETTINGS.header.phone||SETTINGS.footer.phone)[0];
 const ph=d.phone===null?'':(d.phone||(site?telUrl(site):''));
 const items=[ph?{c:'f-phone',h:ph,i:'phone',t:'Позвонить'}:null,d.whatsapp?{c:'f-wa',h:d.whatsapp,i:'wa',t:'Написать в WhatsApp',x:1}:null,d.telegram?{c:'f-tg',h:d.telegram,i:'tg',t:'Написать в Telegram',x:1}:null,d.max?{c:'f-max',h:d.max,i:'max',t:'Написать в MAX',x:1}:null].filter(Boolean);
 let el=document.getElementById('fab');
 if(!items.length){if(el)el.remove();return}
 if(!el){el=document.createElement('div');el.id='fab';document.body.appendChild(el)}
 const wasOpen=el.classList.contains('open')&&!el.classList.contains('single');
 const single=items.length===1;
 el.className='fab'+(single?' single open':(wasOpen?' open':''));
 const list=items.map((x,k)=>`<a class="${x.c}" style="--i:${k}" href="${esc(safeUrl(x.h))}" aria-label="${esc(x.t)}" title="${esc(x.t)}"${x.x?' target="_blank" rel="noopener"':''}>${svg(x.i)}</a>`).join('');
 el.innerHTML=`<button class="fab-main" type="button" aria-label="Связаться с нами" aria-expanded="${wasOpen?'true':'false'}" onclick="toggleFab(event)"><span class="i-chat" style="display:contents">${svg('chat').replace('class="ic"','class="ic i-chat"')}</span>${svg('x').replace('class="ic"','class="ic i-x"')}</button><div class="fab-list">${list}</div>`}
async function loadFab(){try{FAB_DATA=await API.get('/api/contact-buttons')}catch(e){FAB_DATA=null}drawFab()}

function renderFooter(s){const f=s.footer,h=s.header;
 const logo=h.logoImage?`<img src="${esc(h.logoImage)}" alt="" style="height:36px;width:auto">`:`<span>${esc(h.logoLetter)}</span>`;
 const cols=(f.columns||[]).map(c=>`<div><h4>${esc(c.title)}</h4>${(c.links||[]).map(l=>`<a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a>`).join('')}</div>`).join('');
 const contacts=`<div><h4>Контакты</h4>${phonesOf(f.phone).map(p=>`<a href="${esc(telUrl(p))}">${esc(p)}</a>`).join('')}${f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:''}${f.address?`<span style="display:block;margin:8px 0;font-size:14px">${esc(f.address)}</span>`:''}${f.workHours?`<span style="display:block;margin:8px 0;font-size:14px">${esc(f.workHours)}</span>`:''}${(f.socials||[]).map(l=>`<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>`;
 return `<footer><div class="container footer-inner"><div><a class="logo" href="/">${logo}${esc(h.logoText)}</a><p style="margin:14px 0 0">${esc(f.about)}</p></div>${cols}${contacts}</div><div class="container footer-bottom"><span>${esc(f.copyright)}</span><span>${esc(f.bottomText)}</span></div></footer><div class="toast" id="toast">Добавлено в корзину</div>`}

function header(){return `<div id="siteHeader">${renderHeader(SETTINGS)}</div>`}
function footer(){return ''}
function applySettings(){const h=document.getElementById('siteHeader'),f=document.getElementById('siteFooter');if(h)h.innerHTML=renderHeader(SETTINGS);if(f)f.innerHTML=renderFooter(SETTINGS);loadHdCats();updateCounts();drawFab()}
document.addEventListener('DOMContentLoaded',()=>{
 const h=document.getElementById('siteHeader');if(h)document.body.insertBefore(h,document.body.firstChild);
 const f=document.createElement('div');f.id='siteFooter';f.innerHTML=renderFooter(SETTINGS);document.body.appendChild(f);updateCounts();loadHdCats();loadFab();
 fetch('/api/settings').then(r=>r.ok?r.json():null).then(s=>{if(s&&s.header&&s.footer){SETTINGS=s;localStorage.setItem('boyousettings',JSON.stringify(s));applySettings()}}).catch(()=>{})
});
