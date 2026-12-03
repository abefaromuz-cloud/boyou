const API={async get(u){const r=await fetch(u);if(!r.ok)throw 0;return r.json()},async send(u,method,data,token){const r=await fetch(u,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Ошибка');return d}};
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{u=String(u||'').trim();return /^(https?:|tel:|mailto:|\/|#)/i.test(u)?u:'#'};
const telUrl=p=>'tel:'+String(p||'').replace(/[^\d+]/g,'');
const imgUrl=u=>{u=String(u||'').trim();if(!u)return '';return /^(https?:|data:|\/)/i.test(u)?u:'/'+u};
function cart(){try{return JSON.parse(localStorage.getItem('boyoucart')||'[]')}catch(e){return[]}}
function setCart(c){localStorage.setItem('boyoucart',JSON.stringify(c));document.querySelectorAll('#cartCount').forEach(el=>el.textContent=c.reduce((s,i)=>s+i.qty,0))}
function add(p){const c=cart();const f=c.find(i=>i.id===p.id);if(f)f.qty++;else c.push({id:p.id,qty:1});setCart(c);const t=document.getElementById('toast');if(t){t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1600)}}
const ICO={search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',cart:'<path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',shield:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>',truck:'<path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'};
const svg=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;

(function(){const s=document.createElement('style');s.textContent=`
:root{--accent:#FF6A00;--ink:#141A22}
#siteHeader{display:contents}
.ic{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.hd-top{background:#fff;border-bottom:1px solid #EEF0F3;font-size:13px;color:#6B7280}.hd-top .container{display:flex;gap:22px;align-items:center;min-height:38px}.hd-top a{color:#374151;font-weight:600}.hd-top .sp{margin-left:auto}
.hd-main{background:#fff}.hd-main-in{display:flex;align-items:center;gap:28px;min-height:88px}
.hd-main .logo{font-size:26px;letter-spacing:-.5px}
.hd-search{flex:1;max-width:620px;margin:0 auto;display:flex;background:#F3F4F6;border-radius:10px;overflow:hidden;border:1px solid transparent}.hd-search:focus-within{border-color:var(--accent);background:#fff}
.hd-search input{flex:1;border:0;outline:0;background:transparent;font:inherit;padding:0 16px;height:48px;min-width:0}
.hd-search button{width:58px;border:0;background:var(--accent);color:#fff;cursor:pointer;display:grid;place-items:center}
.hd-actions{display:flex;align-items:center;gap:18px;margin-left:auto}
.hd-cart{position:relative;display:flex;align-items:center;gap:9px;font-weight:700;color:var(--ink);padding:6px 4px}.hd-cart .ic{width:30px;height:30px}
.hd-cart .cart-count{position:absolute;left:19px;top:-4px}
.hd-nav{background:#fff;border-top:1px solid #E5E7EB;border-bottom:1px solid #E5E7EB;position:sticky;top:0;z-index:60}
.hd-nav-in{display:flex;align-items:stretch;gap:6px;min-height:56px}
.hd-cat{position:relative;flex:0 0 260px}
.hd-cat-btn{width:100%;height:100%;min-height:56px;display:flex;align-items:center;gap:12px;padding:0 20px;background:var(--accent);color:#fff;border:0;font:inherit;font-weight:800;cursor:pointer;text-align:left}
.hd-cat-btn .ic{width:22px;height:22px}.hd-cat-btn i{margin-left:auto;font-style:normal;font-size:12px}
.hd-cat-menu{display:none;position:absolute;left:0;right:0;top:100%;background:#fff;border:1px solid #E5E7EB;border-top:0;box-shadow:0 20px 40px rgba(20,26,34,.14);border-radius:0 0 12px 12px;padding:8px 0;max-height:70vh;overflow:auto}
.hd-cat.open .hd-cat-menu{display:block}@media(hover:hover){.hd-cat:hover .hd-cat-menu{display:block}}
.hd-cat-menu a{display:flex;align-items:center;gap:12px;padding:11px 20px;font-weight:600;color:#1F2937}.hd-cat-menu a:hover{background:#FFF4EA;color:var(--accent)}.hd-cat-menu a i{font-style:normal;width:24px;text-align:center}.hd-cat-menu a em{margin-left:auto;font-style:normal;font-size:12px;color:#9CA3AF}
.hd-links{display:flex;align-items:center;gap:6px;padding-left:14px;overflow-x:auto;scrollbar-width:none}.hd-links::-webkit-scrollbar{display:none}
.hd-links a{padding:8px 14px;font-weight:700;font-size:14.5px;color:#1F2937;white-space:nowrap;border-radius:8px;text-transform:uppercase;letter-spacing:.2px}.hd-links a:hover{color:var(--accent)}
@media(max-width:1000px){.hd-top .sp~a:first-of-type{display:none}.hd-cat{flex-basis:200px}.hd-cart-t{display:none}}
@media(max-width:700px){.hd-top{display:none}.hd-main-in{flex-wrap:wrap;gap:10px 12px;min-height:0;padding:12px 0}.hd-main .logo{font-size:22px}.hd-actions{order:2}.hd-search{order:3;flex:1 0 100%;max-width:none}.hd-search input{height:44px}.hd-nav-in{min-height:48px}.hd-cat{flex-basis:auto}.hd-cat-btn{min-height:48px;padding:0 14px}.hd-cat-menu{position:fixed;left:0;right:0;top:auto;border-radius:0}}
.pc-media{position:relative}.pc-ph{width:100%;height:100%;display:grid;place-items:center;font-weight:900;font-size:clamp(16px,2vw,24px);letter-spacing:-.5px;color:#9AA4B1;background:linear-gradient(145deg,#EEF1F5,#E3E8EE);text-align:center;padding:6px}
.pc-badge{position:absolute;top:10px;left:10px;font-size:10.5px;font-weight:800;padding:4px 9px;border-radius:99px;color:#fff;text-transform:uppercase;letter-spacing:.3px}.pc-badge.hit{background:#FF6A00}.pc-badge.new{background:#2E7CF6}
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
`;document.head.appendChild(s)})();

function avail(p){const s=Number(p.stock)||0,min=Number(p.minStock);if(s<=0)return{t:'Нет в наличии — под заказ',c:'#9CA3AF'};if(s<(isNaN(min)?5:Math.max(min,1)))return{t:'Мало',c:'#F59E0B'};if(s<100)return{t:'Много',c:'#16A34A'};return{t:'Очень много',c:'#16A34A'}}
function productCard(p){const a=avail(p);
 const meta=[p.pack?'В упаковке: '+p.pack:'',p.volume?'Объём: '+p.volume:''].filter(Boolean).join(' · ');
 const badge=p.badge==='hit'?'<span class="pc-badge hit">Лидер продаж</span>':p.badge==='new'?'<span class="pc-badge new">Новинка</span>':'';
 return `<a class="card" href="/product.html?id=${p.id}"><div class="media pc-media">${p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`:`<div class="pc-ph">${esc(p.sku||'BOYOU')}</div>`}${badge}</div><div class="body"><span class="sku">Арт. ${esc(p.sku||p.id)}</span><h3 title="${esc(p.name)}">${esc(p.name)}</h3><p class="pc-meta">${esc(meta)}</p><div class="pc-av"><i style="background:${a.c}"></i>${esc(a.t)}</div><div class="price-row"><div><span class="price">${money(p.price)}</span>${p.oldPrice?`<span class="old">${money(p.oldPrice)}</span>`:''}</div><button class="add" onclick="event.preventDefault();add({id:${p.id}})">В корзину</button></div></div></a>`}

const DEFAULT_SETTINGS={header:{logoLetter:'B',logoText:'BOYOU',logoImage:'',notice:'',noticeActive:false,menu:[{label:'Каталог',url:'/catalog.html'},{label:'Доставка',url:'/page-delivery.html'},{label:'Партнёрам',url:'/page-partners.html'},{label:'О компании',url:'/page-about.html'},{label:'Контакты',url:'/page-contacts.html'}],phone:'+7 993 108-06-11',showPhone:true,showSearch:true,searchPlaceholder:'Поиск по каталогу…',showCart:true},footer:{about:'Официальный представитель BOYOU в России. Клеи-герметики, праймеры и материалы для вклейки автостёкол.',columns:[],phone:'+7 993 108-06-11',email:'sales@boyou.ru',address:'',workHours:'',socials:[],copyright:'© BOYOU',bottomText:''}};
let SETTINGS=(()=>{try{const c=JSON.parse(localStorage.getItem('boyousettings'));if(c&&c.header&&c.footer)return c}catch(e){}return DEFAULT_SETTINGS})();

function renderHeader(s){const h=s.header,f=s.footer;
 const logo=h.logoImage?`<img src="${esc(h.logoImage)}" alt="${esc(h.logoText)}" style="height:40px;width:auto">`:`<span>${esc(h.logoLetter)}</span>`;
 const notice=h.noticeActive&&h.notice?`<div style="background:#FF6A00;color:#fff;text-align:center;padding:8px 14px;font-size:13.5px;font-weight:700">${esc(h.notice)}</div>`:'';
 const left=f.workHours||'Официальный представитель BOYOU в России';
 const phone=h.phone||f.phone;
 const top=`<div class="hd-top"><div class="container"><span>${esc(left)}</span><span class="sp"></span>${f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:''}${h.showPhone!==false&&phone?`<a href="${esc(telUrl(phone))}">${esc(phone)}</a>`:''}</div></div>`;
 const search=h.showSearch?`<form class="hd-search" onsubmit="location.href='/catalog.html?q='+encodeURIComponent(document.getElementById('q').value);return false"><input id="q" placeholder="${esc(h.searchPlaceholder||'Поиск по каталогу…')}" autocomplete="off"><button type="submit" aria-label="Найти">${svg('search')}</button></form>`:'';
 const cartBtn=h.showCart!==false?`<a class="hd-cart" href="/cart.html" aria-label="Корзина">${svg('cart')}<span class="hd-cart-t">Корзина</span><span class="cart-count" id="cartCount">0</span></a>`:'';
 return notice+top+`<div class="hd-main"><div class="container hd-main-in"><a class="logo" href="/">${logo}${esc(h.logoText)}</a>${search}<div class="hd-actions">${cartBtn}</div></div></div><div class="hd-nav"><div class="container hd-nav-in"><div class="hd-cat" id="hdCat"><button class="hd-cat-btn" type="button" onclick="toggleCats(event)">${svg('menu')}<span>Каталог товаров</span><i>▼</i></button><div class="hd-cat-menu" id="hdCats"></div></div><nav class="hd-links">${(h.menu||[]).map(l=>`<a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a>`).join('')}</nav></div></div>`}

function toggleCats(e){e.stopPropagation();document.getElementById('hdCat').classList.toggle('open')}
document.addEventListener('click',e=>{const c=document.getElementById('hdCat');if(c&&!c.contains(e.target))c.classList.remove('open')});
let HD_CATS_HTML=null;
async function loadHdCats(){const el=document.getElementById('hdCats');if(!el)return;
 if(HD_CATS_HTML===null){try{const [cats,prods]=await Promise.all([API.get('/api/categories'),API.get('/api/products').catch(()=>[])]);
  const cnt={};prods.forEach(p=>{cnt[p.categoryId]=(cnt[p.categoryId]||0)+1});
  let list=cats.filter(c=>cnt[c.id]);if(!list.length)list=cats;
  HD_CATS_HTML=`<a href="/catalog.html"><i>📋</i>Все товары</a>`+list.map(c=>`<a href="/catalog.html?category=${esc(c.id)}"><i>${esc(c.icon||'•')}</i>${esc(c.name)}${cnt[c.id]?`<em>${cnt[c.id]}</em>`:''}</a>`).join('')}catch(e){HD_CATS_HTML='<a href="/catalog.html"><i>📋</i>Все товары</a>'}}
 el.innerHTML=HD_CATS_HTML}

function renderFooter(s){const f=s.footer,h=s.header;
 const logo=h.logoImage?`<img src="${esc(h.logoImage)}" alt="" style="height:36px;width:auto">`:`<span style="background:#fff;color:#141A22">${esc(h.logoLetter)}</span>`;
 const cols=(f.columns||[]).map(c=>`<div><h4>${esc(c.title)}</h4>${(c.links||[]).map(l=>`<a href="${esc(safeUrl(l.url))}">${esc(l.label)}</a>`).join('')}</div>`).join('');
 const contacts=`<div><h4>Контакты</h4>${f.phone?`<a href="${esc(telUrl(f.phone))}">${esc(f.phone)}</a>`:''}${f.email?`<a href="mailto:${esc(f.email)}">${esc(f.email)}</a>`:''}${f.address?`<span style="display:block;margin:8px 0;font-size:14px">${esc(f.address)}</span>`:''}${f.workHours?`<span style="display:block;margin:8px 0;font-size:14px">${esc(f.workHours)}</span>`:''}${(f.socials||[]).map(l=>`<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>`;
 const phone=f.phone||h.phone;
 return `<footer><div class="container footer-inner"><div><a class="logo" href="/" style="color:#fff">${logo}${esc(h.logoText)}</a><p style="margin:14px 0 0">${esc(f.about)}</p></div>${cols}${contacts}</div><div class="container footer-bottom"><span>${esc(f.copyright)}</span><span>${esc(f.bottomText)}</span></div></footer><div class="toast" id="toast">Добавлено в корзину</div><div class="mobile-bar"><a href="/catalog.html">Каталог</a>${phone?`<a href="${esc(telUrl(phone))}">Позвонить</a>`:''}<a class="btn btn-primary" href="/cart.html">Корзина</a></div>`}

function header(){return `<div id="siteHeader">${renderHeader(SETTINGS)}</div>`}
function footer(){return ''}
function applySettings(){const h=document.getElementById('siteHeader'),f=document.getElementById('siteFooter');if(h)h.innerHTML=renderHeader(SETTINGS);if(f)f.innerHTML=renderFooter(SETTINGS);loadHdCats();setCart(cart())}
document.addEventListener('DOMContentLoaded',()=>{
 const h=document.getElementById('siteHeader');if(h)document.body.insertBefore(h,document.body.firstChild);
 const f=document.createElement('div');f.id='siteFooter';f.innerHTML=renderFooter(SETTINGS);document.body.appendChild(f);setCart(cart());loadHdCats();
 fetch('/api/settings').then(r=>r.ok?r.json():null).then(s=>{if(s&&s.header&&s.footer){SETTINGS=s;localStorage.setItem('boyousettings',JSON.stringify(s));applySettings()}}).catch(()=>{})
});
