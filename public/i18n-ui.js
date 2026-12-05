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
'Сначала дешёвле':'价格从低到高',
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
