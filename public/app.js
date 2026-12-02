const API={async get(u){const r=await fetch(u);if(!r.ok)throw 0;return r.json()},async send(u,method,data,token){const r=await fetch(u,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Ошибка');return d}};
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{u=String(u||'').trim();return /^(https?:|tel:|mailto:|\/|#)/i.test(u)?u:'#'};
const telUrl=p=>'tel:'+String(p||'').replace(/[^\d+]/g,'');
function cart(){try{return JSON.parse(localStorage.getItem('boyoucart')||'[]')}catch(e){return[]}}
function setCart(c){localStorage.setItem('boyoucart',JSON.stringify(c));const el=document.getElementById('cartCount');if(el)el.textContent=c.reduce((s,i)=>s+i.qty,0)}
function add(p){const c=cart();const f=c.find(i=>i.id===p.id);if(f)f.qty++;else c.push({id:p.id,qty:1});setCart(c);const t=document.getElementById('toast');if(t){t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1600)}}

(function(){const s=document.createElement('style');s.textContent=`
.topinfo{background:#0E1319;color:#AEB6C1;font-size:12.5px}.topinfo .container{display:flex;gap:22px;align-items:center;min-height:36px;flex-wrap:wrap}.topinfo a{color:#E5E7EB;font-weight:700}.topinfo span.sp{margin-left:auto}
.pc-media{position:relative}.pc-ph{width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:clamp(16px,2vw,24px);letter-spacing:-.5px;color:#9AA4B1;background:linear-gradient(145deg,#EEF1F5,#E3E8EE);text-align:center;padding:6px}
.pc-badge{position:absolute;top:8px;left:8px;font-size:9.5px;font-weight:800;padding:3px 8px;border-radius:99px;color:#fff;text-transform:uppercase;letter-spacing:.3px}.pc-badge.hit{background:#FF6A00}.pc-badge.new{background:#2E7CF6}
.pc-meta{min-height:0;font-size:11px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pc-meta:empty{display:none}
.pc-av{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#374151}.pc-av i{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}

/* контейнер шире на больших экранах */
@media(min-width:1000px){.container{width:min(1280px,calc(100% - 40px))}}

/* категории — один ряд */
.cats{display:flex!important;flex-wrap:nowrap;gap:10px;overflow-x:auto;padding:2px 2px 8px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.cat{flex:0 0 auto;min-width:128px;padding:14px 16px;scroll-snap-align:start;white-space:nowrap}
.cat i{font-size:22px}.cat b{font-size:13px;margin-top:6px}

/* компактные карточки товаров: до 8 в ряд на ПК, адаптивно на остальных экранах */
.grid{grid-template-columns:repeat(auto-fill,minmax(270px,1fr))!important;gap:12px!important}
.grid .card{border-radius:14px}
.grid .card:hover{transform:translateY(-3px)}
.grid .card .body{padding:10px 11px 12px;gap:4px}
.grid .card .sku{font-size:10.5px}
.grid .card h3{font-size:13px;line-height:1.28;font-weight:700;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.grid .card .price-row{flex-direction:column;align-items:stretch;gap:7px;padding-top:6px}
.grid .card .price{font-size:15px}.grid .card .old{font-size:11px;margin-left:5px}
.grid .card .add{width:100%;padding:8px 6px;font-size:12.5px;border-radius:9px}
@media(max-width:600px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}.cat{min-width:112px;padding:12px}}

.benefits{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:-34px;position:relative;z-index:2}.benefit{background:#fff;border:1px solid #E5E7EB;border-radius:18px;padding:22px;box-shadow:0 18px 40px rgba(20,26,34,.08)}.benefit i{font-style:normal;font-size:26px}.benefit h3{margin:10px 0 6px;font-size:16px}.benefit p{margin:0;color:#6B7280;font-size:13.5px}
.tabs{display:flex;gap:8px;flex-wrap:wrap}.tab{border:1px solid #E5E7EB;background:#fff;border-radius:99px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer;color:#4B5563}.tab.on{background:#141A22;color:#fff;border-color:#141A22}
.chips{display:flex;gap:10px;flex-wrap:wrap}.chip{background:#fff;border:1px solid #E5E7EB;border-radius:99px;padding:11px 18px;font-weight:700}
.two{display:grid;grid-template-columns:1.1fr .9fr;gap:36px;align-items:center}.two p{color:#4B5563;font-size:16px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.step{background:#fff;border:1px solid #E5E7EB;border-radius:18px;padding:24px}.step b{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#FF6A00;color:#fff;margin-bottom:12px}
@media(max-width:1000px){.benefits{grid-template-columns:repeat(2,1fr)}.two{grid-template-columns:1fr}.steps{grid-template-columns:1fr}}
@media(max-width:700px){.topinfo{display:none}.benefits{grid-template-columns:1fr;margin-top:-20px}}
`;document.head.appendChild(s)})();

function avail(p){const s=Number(p.stock)||0,min=Number(p.minStock);if(s<=0)return{t:'Нет в наличии — под заказ',c:'#9CA3AF'};if(s<(isNaN(min)?5:Math.max(min,1)))return{t:'Мало',c:'#F59E0B'};if(s<100)return{t:'Много',c:'#16A34A'};return{t:'Очень много',c:'#16A34A'}}
function productCard(p){const a=avail(p);
 const meta=[p.pack?'В упаковке: '+p.pack:'',p.volume?'Объём: '+p.volume:''].filter(Boolean).join(' · ');
 const badge=p.badge==='hit'?'<span class="pc-badge hit">Лидер продаж</span>':p.badge==='new'?'<span class="pc-badge new">Новинка</span>':'';
 return `<a class="card" href="/product.html?id=${p.id}"><div class="media pc-media">${p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`:`<div class="pc-ph">${esc(p.sku||'BOYOU')}</div>`}${badge}</div><div class="body"><span class="sku">Арт. ${esc(p.sku||p.id)}</span><h3 title="${esc(p.name)}">${esc(p.name)}</h3><p class="pc-meta">${esc(meta)}</p><div class="pc-av"><i style="background:${a.c}"></i>${esc(a.t)}</div><div class="price-row"><div><span class="price">${money(p.price)}</span>${p.oldPrice?`<span class="old">${money(p.oldPrice)}</span>`:''}</div><button class="add" onclick="event.preventDefault();add({id:${p.id}})">В корзину</button></div></div></a>`}

const DEFAULT_SETTINGS={header:{logoLetter:'B',logoText:'BOYOU',logoImage:'',notice:'',noticeActive:false,menu:[{label:'Каталог',url:'/catalog.html'},{label:'Доставка',url:'/page-delivery.html'},{label:'Партнёрам',url:'/page-partners.html'},{label:'Контакты',url:'/page-contacts.html'}],phone:'+7 993 108-06-11',showPhone:true,showSearch:true,searchPlaceholder:'Поиск…',showCart:true},footer:{about:'Профессиональные автогерметики, праймеры, клеи и материалы для автосервиса.',columns:[],phone:'+7 993 108-06-11',email:'sales@boyou.ru',address:'',workHours:'',socials:[],copyright:'© BOYOU',bottomText:''}};
let SETTINGS=(()=>{try{const c=JSON.parse(localStorage.getItem('boyousettings'));if(c&&c.header&&c.footer)return c}catch(e){}return DEFAULT_SETTINGS})();

function renderHeader(s){const h=s.header,f=s.footer;
 const logo=h.logoImage?`<img src="${esc(h.logoImage)}" alt="${esc(h.logoText)}" style="height:36px;width:auto">`:`<span>${esc(h.logoLetter)}</span>`;
 const notice=h.noticeActive&&h.notice?`<div style="background:#FF6A00;color:#fff;text-align:center;padding:8px 14px;font-size:13.5px;font-weight:700">${esc(h.notice)}</div>`:'';
 const info=(f.phone||f.email||f.workHours)?`<div class="topinfo"><div class="container">${f.workHours?`<span>${esc(f.workHours)}</span>`:''}<span class="sp"></span>${f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:''}${f.phone?`<a href="${esc(telUrl(f.phone))}">${esc(f.phone)}</a>`:''}</div></div>`:'';
 return notice+info+`<header class="header"><div class="container topbar"><a class="logo" href="/">${logo}${esc(h.logoText)}</a><nav>${(h.menu||[]).map(l=>`<a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a>`).join('')}</nav><div class="actions">${h.showSearch?`<label class="search">🔍<input id="q" placeholder="${esc(h.searchPlaceholder)}" onkeydown="if(event.key==='Enter')location.href='/catalog.html?q='+encodeURIComponent(this.value)"></label>`:''}${h.showPhone&&h.phone?`<a class="phone" href="${esc(telUrl(h.phone))}">${esc(h.phone)}</a>`:''}${h.showCart?`<button class="cart" onclick="location.href='/cart.html'">🛒<span class="cart-count" id="cartCount">0</span></button>`:''}</div></div></header>`}

function renderFooter(s){const f=s.footer,h=s.header;
 const logo=h.logoImage?`<img src="${esc(h.logoImage)}" alt="" style="height:36px;width:auto">`:`<span style="background:#fff;color:#141A22">${esc(h.logoLetter)}</span>`;
 const cols=(f.columns||[]).map(c=>`<div><h4>${esc(c.title)}</h4>${(c.links||[]).map(l=>`<a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a>`).join('')}</div>`).join('');
 const contacts=`<div><h4>Контакты</h4>${f.phone?`<a href="${esc(telUrl(f.phone))}">${esc(f.phone)}</a>`:''}${f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:''}${f.address?`<span style="display:block;margin:8px 0;font-size:14px">${esc(f.address)}</span>`:''}${f.workHours?`<span style="display:block;margin:8px 0;font-size:14px">${esc(f.workHours)}</span>`:''}${(f.socials||[]).map(l=>`<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>`;
 const phone=f.phone||h.phone;
 return `<footer><div class="container footer-inner"><div><a class="logo" href="/" style="color:#fff">${logo}${esc(h.logoText)}</a><p style="margin:14px 0 0">${esc(f.about)}</p></div>${cols}${contacts}</div><div class="container footer-bottom"><span>${esc(f.copyright)}</span><span>${esc(f.bottomText)}</span></div></footer><div class="toast" id="toast">Добавлено в корзину</div><div class="mobile-bar"><a href="/catalog.html">Каталог</a>${phone?`<a href="${esc(telUrl(phone))}">Позвонить</a>`:''}<a class="btn btn-primary" href="/cart.html">Корзина</a></div>`}

function header(){return `<div id="siteHeader" style="position:sticky;top:0;z-index:50">${renderHeader(SETTINGS)}</div>`}
function footer(){return ''}
function applySettings(){const h=document.getElementById('siteHeader'),f=document.getElementById('siteFooter');if(h)h.innerHTML=renderHeader(SETTINGS);if(f)f.innerHTML=renderFooter(SETTINGS);setCart(cart())}
document.addEventListener('DOMContentLoaded',()=>{
 const h=document.getElementById('siteHeader');if(h)document.body.insertBefore(h,document.body.firstChild);
 const f=document.createElement('div');f.id='siteFooter';f.innerHTML=renderFooter(SETTINGS);document.body.appendChild(f);setCart(cart());
 fetch('/api/settings').then(r=>r.ok?r.json():null).then(s=>{if(s&&s.header&&s.footer){SETTINGS=s;localStorage.setItem('boyousettings',JSON.stringify(s));applySettings()}}).catch(()=>{})
});
