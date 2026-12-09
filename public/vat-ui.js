/* Цена с НДС на сайте (только для информации): на карточках товаров и на странице товара под обычной ценой показывается строка «с НДС …»,
   если в админке у товара заполнена «Цена с НДС». Корзина, оформление и заказы всегда считаются по обычной цене.
   Подключается сервером на страницы сайта (см. lib/vat.js). */
(function(){
if(window.__vat||/admin\.html$/.test(location.pathname))return;window.__vat=1;
var ZH=/(?:^|;\s*)lang=zh/.test(document.cookie);
var L1=ZH?'含税 ':'с НДС ',L2=ZH?'含税价：':'Цена с НДС: ';
var st=document.createElement('style');
st.textContent='.vat-line{display:block;margin-top:3px;font-size:12.5px;font-weight:700;color:#6B7280;white-space:nowrap}.pp-vat{margin:8px 0 0;font-size:15px;font-weight:700;color:#4B5563}.pp-vat b{color:#141A22}';
(document.head||document.documentElement).appendChild(st);
var MAP=null,loading=false,tries=0;
function fmt(v){return Number(v).toLocaleString('ru-RU')+' \u20bd'}
function load(cb){
  if(MAP){cb();return}
  if(loading||tries>=3)return;loading=true;tries++;
  fetch('/api/products').then(function(r){return r.ok?r.json():[]}).then(function(l){
    var m={};(Array.isArray(l)?l:[]).forEach(function(p){if(+p.priceVat>0)m[p.id]=+p.priceVat});
    MAP=m;loading=false;cb()}).catch(function(){loading=false})}
function cards(){
  [].forEach.call(document.querySelectorAll('a.card[href*="/product.html?id="]:not([data-vat])'),function(a){
    a.setAttribute('data-vat','1');
    var m=/[?&]id=(\d+)/.exec(a.getAttribute('href')||''),v=m&&MAP[m[1]];if(!v)return;
    var pr=a.querySelector('.price');if(!pr||!pr.parentNode)return;
    var d=document.createElement('span');d.className='vat-line';d.setAttribute('translate','no');d.textContent=L1+fmt(v);pr.parentNode.appendChild(d)})}
function product(){
  if(!/product\.html$/.test(location.pathname)||document.getElementById('vatPrice'))return;
  var id=+new URL(location).searchParams.get('id'),v=MAP[id];if(!v)return;
  var box=document.querySelector('.pp-buy .pp-price');if(!box||!box.parentNode)return;
  var d=document.createElement('div');d.id='vatPrice';d.className='pp-vat';d.setAttribute('translate','no');d.innerHTML=L2+'<b>'+fmt(v)+'</b>';
  box.parentNode.insertBefore(d,box.nextSibling)}
function run(){load(function(){cards();product()})}
var busy=false;
new MutationObserver(function(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;run()})}).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
