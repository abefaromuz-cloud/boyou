/* Устойчивость круглой кнопки связи (телефон, WhatsApp, Telegram, MAX) в правом нижнем углу. Подключается сервером вместе с /i18n.js (см. lib/i18n.js).
   1) Если данные кнопок не загрузились (плохая связь, перезапуск сервера), запрос повторяется сам: через несколько секунд, при возвращении сети, при возврате на вкладку и при возврате «назад».
   2) Нажатие обрабатывается одним надёжным обработчиком и не зависит от перерисовки кнопки.
   3) Кнопка выше всех слоёв страницы (но ниже меню и окон), поднимается над нижней панелью товара без поддержки CSS :has в старых телефонах, прячется при открытом боковом меню. */
(function(){
if(window.__fabFix||/admin\.html$/.test(location.pathname))return;window.__fabFix=1;
var st=document.createElement('style');
st.textContent='.fab{z-index:900;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.fab-main,.fab-list a{touch-action:manipulation;-webkit-tap-highlight-color:transparent}body.dr-open .fab{display:none}@media(max-width:800px){.fab.up{bottom:86px}}';
(document.head||document.documentElement).appendChild(st);

function need(){try{return typeof FAB_DATA!=='undefined'&&FAB_DATA===null&&typeof loadFab==='function'}catch(e){return false}}
function reload(){try{if(need())loadFab()}catch(e){}}

/* повторная загрузка данных кнопок, если первая не удалась */
var delays=[2500,6000,12000,25000],k=0;
function schedule(){
  if(k>=delays.length)return;
  setTimeout(function(){reload();schedule()},delays[k++])}
if(document.readyState==='complete')schedule();else window.addEventListener('load',schedule);
window.addEventListener('online',reload);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')reload()});
window.addEventListener('pageshow',function(e){
  if(e.persisted){
    var f=document.getElementById('fab');if(f&&!f.classList.contains('single')){f.classList.remove('open');var b=f.querySelector('.fab-main');if(b)b.setAttribute('aria-expanded','false')}
    try{if(typeof loadFab==='function')loadFab()}catch(err){}}});

/* один надёжный обработчик нажатия на главную кнопку (срабатывает до встроенного и заменяет его) */
document.addEventListener('click',function(e){
  var b=e.target&&e.target.closest?e.target.closest('#fab .fab-main'):null;if(!b)return;
  e.preventDefault();e.stopPropagation();
  var f=document.getElementById('fab');if(!f||f.classList.contains('single'))return;
  var o=!f.classList.contains('open');f.classList.toggle('open',o);b.setAttribute('aria-expanded',o?'true':'false')},true);

/* поднять кнопку над нижней панелью товара */
var busy=false;
function sync(){var f=document.getElementById('fab');if(f)f.classList.toggle('up',!!document.querySelector('.pp-bar'))}
new MutationObserver(function(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;sync()})}).observe(document.documentElement,{childList:true,subtree:true});
sync();
})();
