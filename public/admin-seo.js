/* Раздел «СЕО и sitemap» в админке: скачивание свежего sitemap.xml, ссылки на robots.txt и sitemap (см. lib/seo.js). */
(function(){
var NAMES={home:'Главная',catalog:'Каталог',category:'Категории',product:'Товары',page:'Страницы'};
function draw(info){
  var parts=Object.keys(info.counts||{}).map(function(k){return (NAMES[k]||k)+': '+info.counts[k]}).join(' · ');
  var sm=info.base+'/sitemap.xml',rb=info.base+'/robots.txt';
  document.getElementById('content').innerHTML='<div class="section-head"><div><h2>СЕО и sitemap</h2><p>Карта сайта и правила для поисковиков собираются автоматически из товаров, категорий и страниц при каждом запросе.</p></div></div>'+
  '<div class="card" style="padding:24px;margin-bottom:16px"><h3 style="margin-top:0">Карта сайта (sitemap.xml)</h3><p style="margin:0 0 6px">Адрес для Яндекс Вебмастера и Google Search Console: <b>'+esc(sm)+'</b></p><p style="margin:0 0 14px;color:#6B7280">Сейчас в карте '+info.total+' адресов ('+esc(parts)+'). В каталог попадают только показываемые на сайте товары и категории, в которых есть товары.</p><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button type="button" class="btn btn-primary" onclick="seoDl()">Скачать sitemap.xml</button><a class="btn btn-light" href="/sitemap.xml" target="_blank">Открыть в браузере ↗</a><span id="seoMsg" style="font-weight:700"></span></div></div>'+
  '<div class="card" style="padding:24px;margin-bottom:16px"><h3 style="margin-top:0">robots.txt</h3><p style="margin:0 0 10px">Разрешает индексацию сайта, закрывает админку, корзину, оформление заказа, избранное и сравнение и указывает адрес карты сайта. Адрес: <b>'+esc(rb)+'</b></p><a class="btn btn-light" href="/robots.txt" target="_blank">Открыть robots.txt ↗</a></div>'+
  '<div class="card" style="padding:24px"><h3 style="margin-top:0">Теги страниц</h3><p style="margin:0 0 8px">Для товаров, каталога, категорий и страниц сервер сразу отдаёт в HTML уникальные title и description, канонический адрес, разметку Open Graph и данные для поиска (товар, цена, наличие). Поисковые страницы каталога, корзина и оформление помечаются как непредназначенные для индексации.</p><ul style="margin:0;padding-left:20px;color:#4B5563;line-height:1.7"><li>Товар: «Название | BOYOU», описание из краткого текста товара, цены и наличия.</li><li>Категория: «Название — купить в России | BOYOU».</li><li>Страницы: берутся из полей SEO в разделе «Страницы».</li></ul></div>'}
window.seoDl=async function(){
  var m=document.getElementById('seoMsg');
  function say(t,bad){if(m){m.style.color=bad?'#DC2626':'#166534';m.textContent=t}}
  try{
    say('Готовлю…');
    var r=await fetch('/api/admin/sitemap',{headers:{Authorization:'Bearer '+token}});
    if(!r.ok)throw new Error('Не удалось получить карту сайта (код '+r.status+')');
    var blob=await r.blob(),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='sitemap.xml';document.body.appendChild(a);a.click();a.remove();
    say('Готово: файл sitemap.xml скачан')
  }catch(e){say(e.message,1)}};
window.addEventListener('load',function(){
  var s=window.showSection;if(typeof s!=='function')return;
  window.showSection=async function(t){
    if(t!=='seo')return s.apply(this,arguments);
    await s.call(this,t);
    var pt=document.getElementById('pageTitle');if(pt){pt.textContent='СЕО и sitemap';setTimeout(function(){pt.textContent='СЕО и sitemap'},0)}
    try{draw(await api('/api/admin/seo'))}catch(e){document.getElementById('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}}});
})();
