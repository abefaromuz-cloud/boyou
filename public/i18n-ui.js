/* Переключатель языка на телефоне: внутри бургер-меню под почтой; на компьютере — закреплённая кнопка слева внизу. Подключается сервером вместе с /i18n.js. */
(function(){
if(window.__i18nUi||/admin\.html$/.test(location.pathname))return;window.__i18nUi=1;
var st=document.createElement('style');
st.textContent='.lang-sw.fl{display:none}@media(min-width:801px){.lang-sw.fl{display:inline-flex}}.dr-lang{padding:6px 20px 28px}.dr-lang b{display:block;margin:10px 0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#9CA3AF}';
(document.head||document.documentElement).appendChild(st);
function cur(){var m=document.cookie.match(/(?:^|; )lang=(zh|ru)/);return m?m[1]:'ru'}
function build(){
  var w=document.createElement('div');w.className='dr-lang';w.setAttribute('translate','no');
  w.innerHTML='<b>Язык / 语言</b><div class=lang-sw><button type=button data-l=ru>RU</button><button type=button data-l=zh>中文</button></div>';
  var L=cur();
  [].forEach.call(w.querySelectorAll('button'),function(b){
    if(b.getAttribute('data-l')===L)b.className='on';
    b.onclick=function(){var n=b.getAttribute('data-l');if(n!==L){document.cookie='lang='+n+'; path=/; max-age=31536000; SameSite=Lax';location.reload()}}});
  return w}
function ensure(){var b=document.querySelector('.dr-body');if(b&&!b.querySelector('.dr-lang'))b.appendChild(build())}
new MutationObserver(ensure).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure);else ensure();
})();

/* Дополнительные китайские переводы для новых элементов сайта (фильтры каталога). Новые фразы добавлять в X. */
(function(){
if(window.__i18nX||!/(?:^|;\s*)lang=zh/.test(document.cookie)||/admin\.html$/.test(location.pathname))return;window.__i18nX=1;
var CY=/[А-Яа-яЁё]/;
var X={
'Только в наличии':'仅看现货',
'Сбросить':'重置',
'Поиск по названию или артикулу':'按名称或货号搜索',
'Сортировка':'排序',
'По умолчанию':'默认排序',
'Сначала дешевле':'价格从低到高',
'Сначала дороже':'价格从高到低',
'По названию А–Я':'按名称排序',
'Попробуйте изменить фильтры или нажмите «Сбросить».':'请尝试调整筛选条件，或点击“重置”。',
'Не удалось загрузить каталог. Обновите страницу.':'商品目录加载失败，请刷新页面。'
};
function T(s){var m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s),v=X[m[2]];return v?m[1]+v+m[3]:s}
function A(el){['placeholder','aria-label','title'].forEach(function(a){var v=el.getAttribute(a);if(v&&CY.test(v)){var t=T(v);if(t!==v)el.setAttribute(a,t)}})}
function W(n){
  if(n.nodeType===3){var p=n.parentNode;if(!p||/^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName)||(p.closest&&p.closest('[translate=no]')))return;var v=n.nodeValue;if(CY.test(v)){var t=T(v);if(t!==v)n.nodeValue=t}return}
  if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.tagName)||(n.closest&&n.closest('[translate=no]')))return;
  A(n);for(var c=n.firstChild;c;c=c.nextSibling)W(c)}
new MutationObserver(function(rs){rs.forEach(function(r){if(r.type==='childList')[].forEach.call(r.addedNodes,W);else if(r.type==='characterData')W(r.target)})}).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
function init(){if(document.body)W(document.body)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Боковое меню на телефоне: поиск, быстрые ссылки (избранное, сравнение, корзина) со счётчиками, сворачиваемый список категорий. */
(function(){
if(window.__drUi||/admin\.html$/.test(location.pathname))return;window.__drUi=1;
var st=document.createElement('style');
st.textContent='.dr-top{padding:4px 0 2px}.dr-sr{display:flex;margin:12px 16px 4px;background:#F3F4F6;border-radius:10px;overflow:hidden;border:1px solid transparent}.dr-sr:focus-within{border-color:var(--accent,#FF6A00);background:#fff}.dr-sr input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:16px;padding:0 12px;height:44px}.dr-sr button{width:48px;border:0;background:var(--accent,#FF6A00);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}.dr-q{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 16px 4px}.dr-body .dr-q a{flex-direction:column;justify-content:center;gap:4px;padding:10px 4px;border:1px solid #E5E7EB;border-radius:12px;font-size:12.5px;position:relative;text-align:center}.dr-q a .ic{width:24px;height:24px;color:var(--accent,#FF6A00)}.dr-q b{position:absolute;top:4px;right:6px;min-width:18px;height:18px;border-radius:9px;background:#E11D2E;color:#fff;font-size:11px;line-height:18px;padding:0 5px;text-align:center}.dr-q b[hidden]{display:none}.dr-body h5.dr-tg{display:flex;align-items:center;justify-content:space-between;cursor:pointer;user-select:none;padding:6px 0}.dr-tg::after{content:"\\25BE";font-size:15px;transition:transform .2s}.dr-body:not(.dr-cc) .dr-tg::after{transform:rotate(180deg)}.dr-body.dr-cc #drCats{display:none}';
(document.head||document.documentElement).appendChild(st);
function nums(){var c=0,f=0,m=0;try{c=cart().reduce(function(s,i){return s+(+i.qty||0)},0)}catch(e){}try{f=favs().length}catch(e){}try{m=cmps().length}catch(e){}return{cart:c,fav:f,cmp:m}}
function ic(n){try{return svg(n)}catch(e){return ''}}
function upd(){var n=nums();[].forEach.call(document.querySelectorAll('.dr-q a[data-k]'),function(a){var b=a.querySelector('b'),v=n[a.getAttribute('data-k')]||0;if(b){b.textContent=v;b.hidden=!v}})}
function build(){
  var w=document.createElement('div');w.className='dr-top';
  w.innerHTML='<form class="dr-sr"><input type="search" placeholder="Поиск по каталогу…" autocomplete="off" enterkeyhint="search"><button type="submit" aria-label="Найти">'+ic('search')+'</button></form><div class="dr-q"><a href="/favorites.html" data-k="fav">'+ic('heart')+'Избранное<b hidden></b></a><a href="/compare.html" data-k="cmp">'+ic('cmp')+'Сравнение<b hidden></b></a><a href="/cart.html" data-k="cart">'+ic('bag')+'Корзина<b hidden></b></a></div>';
  w.querySelector('form').addEventListener('submit',function(e){e.preventDefault();var v=w.querySelector('input').value.trim();location.href='/catalog.html'+(v?'?q='+encodeURIComponent(v):'')});
  return w}
function wire(b){
  var c=b.querySelector('#drCats'),h=c&&c.previousElementSibling;
  if(!h||h.tagName!=='H5'||h.classList.contains('dr-tg'))return;
  h.classList.add('dr-tg');h.setAttribute('role','button');h.setAttribute('tabindex','0');
  function set(open){b.classList.toggle('dr-cc',!open);h.setAttribute('aria-expanded',open?'true':'false')}
  set(/\/catalog\.html$/.test(location.pathname));
  h.addEventListener('click',function(){set(b.classList.contains('dr-cc'))});
  h.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();h.click()}})}
function mark(b){
  var c=b.querySelector('#drCats');if(!c)return;
  var cat=null;try{cat=new URL(location).searchParams.get('category')}catch(e){}
  [].forEach.call(c.querySelectorAll('a'),function(a){var id=null;try{id=new URL(a.href,location.origin).searchParams.get('category')}catch(e){}a.classList.toggle('cur',!!cat&&id===cat)})}
function ensure(){
  var b=document.querySelector('.dr-body');if(!b)return;
  if(!b.querySelector('.dr-top')){b.insertBefore(build(),b.firstChild);upd()}
  wire(b);mark(b)}
var busy=false;
new MutationObserver(function(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;ensure()})}).observe(document.documentElement,{childList:true,subtree:true});
function init(){ensure();if(document.body)new MutationObserver(upd).observe(document.body,{attributes:true,attributeFilter:['class']})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Тёмная тема: переключатель в шапке и в боковом меню, выбор запоминается в браузере (localStorage boyoutheme). По умолчанию тема светлая.
   Тема реализована инверсией цветов страницы (фото и видео инвертируются обратно), поэтому не зависит от цветов в отдельных файлах стилей. */
(function(){
if(window.__theme||/admin\.html$/.test(location.pathname))return;window.__theme=1;
var KEY='boyoutheme',ZH=/(?:^|;\s*)lang=zh/.test(document.cookie);
function get(){try{return localStorage.getItem(KEY)==='dark'}catch(e){return false}}
function apply(d){document.documentElement.classList.toggle('dark',d)}
apply(get());
var st=document.createElement('style');
st.textContent='html.dark{background:#fff;filter:invert(1) hue-rotate(180deg)}html.dark body{background:#EEF0F3}html.dark img,html.dark video,html.dark iframe,html.dark canvas,html.dark picture,html.dark [style*="background-image"]{filter:invert(1) hue-rotate(180deg)}.dr-theme{margin:8px 16px 4px}.dr-theme button{width:100%;height:44px;border-radius:10px;border:1.5px solid #141A22;background:#fff;font:inherit;font-weight:800;cursor:pointer;color:#141A22;display:flex;align-items:center;justify-content:center;gap:8px}.dr-theme .ic{width:20px;height:20px}';
(document.head||document.documentElement).appendChild(st);
var MOON='<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',SUN='<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>';
function label(d){return d?(ZH?'浅色模式':'Светлая тема'):(ZH?'深色模式':'Тёмная тема')}
function paint(){
  var d=get(),svg='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+(d?SUN:MOON)+'</svg>';
  [].forEach.call(document.querySelectorAll('[data-theme-btn]'),function(b){
    b.setAttribute('title',label(d));b.setAttribute('aria-label',label(d));
    b.innerHTML=b.getAttribute('data-theme-btn')==='hd'?svg+'<span class="t" translate="no">'+(d?(ZH?'浅色':'Светлая'):(ZH?'深色':'Тёмная'))+'</span>':svg+'<span translate="no">'+label(d)+'</span>'})}
function toggle(){var d=!get();try{localStorage.setItem(KEY,d?'dark':'light')}catch(e){}apply(d);paint()}
function ensure(){
  var tools=document.querySelector('.hd-tools');
  if(tools&&!document.getElementById('themeBtn')){
    var a=document.createElement('a');a.id='themeBtn';a.className='hd-tool';a.href='#';a.setAttribute('role','button');a.setAttribute('data-theme-btn','hd');a.setAttribute('translate','no');
    a.addEventListener('click',function(e){e.preventDefault();toggle()});
    tools.insertBefore(a,tools.firstChild);paint()}
  var body=document.querySelector('.dr-body'),anchor=body&&(body.querySelector('.dr-auth')||body.querySelector('.dr-top'));
  if(anchor&&!body.querySelector('.dr-theme')){
    var d=document.createElement('div');d.className='dr-theme';d.innerHTML='<button type="button" data-theme-btn="dr"></button>';
    d.querySelector('button').addEventListener('click',toggle);
    anchor.parentNode.insertBefore(d,anchor.nextSibling);paint()}}
var busy=false;
new MutationObserver(function(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;ensure()})}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure);else ensure();
})();
