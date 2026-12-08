/* Разделы «Шапка сайта» и «Подвал сайта» в админке: русский текст и китайский перевод рядом (см. lib/layoutzh.js). */
(function(){
var S=null,Z=null;
function colh(){return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin:0 0 4px;color:#6B7280;font-weight:800;font-size:12.5px"><div>Русский</div><div>中文</div></div>'}
function pair(id,label,ru,zh,area,note,rows){
  var f=function(sfx,v){return area?'<textarea id="'+id+sfx+'" rows="'+(rows||4)+'" style="'+inp+'">'+esc(v)+'</textarea>':'<input id="'+id+sfx+'" value="'+esc(v)+'" style="'+inp+'">'};
  return '<div style="margin-bottom:4px"><div style="'+lbl+'">'+esc(label)+(note?' <span style="'+hint+'">'+esc(note)+'</span>':'')+'</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px"><div>'+f('_ru',ru)+'</div><div>'+f('_zh',zh)+'</div></div></div>'}
function one(id,label,v,note){return '<label style="'+lbl+'">'+esc(label)+(note?' <span style="'+hint+'">'+esc(note)+'</span>':'')+'<input id="'+id+'" value="'+esc(v)+'" style="'+inp+'"></label>'}
function chk(id,label,on){return '<label style="'+lbl+';margin-bottom:8px"><input id="'+id+'" type="checkbox" '+(on?'checked':'')+'> '+esc(label)+'</label>'}
function val(id){var e=document.getElementById(id);return e?e.value:''}
function on(id){var e=document.getElementById(id);return !!(e&&e.checked)}
function readFile(f){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result))};r.onerror=function(){rej(new Error('Не удалось прочитать файл'))};r.readAsDataURL(f)})}
function head(title,text,kind){return '<div class="section-head"><div><h2>'+title+'</h2><p>'+text+'</p></div><button type="button" class="btn btn-primary" onclick="lySave(\''+kind+'\')">Сохранить</button></div>'}
function tail(kind){return '<p id="lyMsg" style="font-weight:700"></p><button type="button" class="btn btn-primary" onclick="lySave(\''+kind+'\')">Сохранить</button>'}
function drawHead(){
  var h=S.header,z=Z.header||{};
  document.getElementById('content').innerHTML=head('Шапка сайта','Логотип, меню, поиск, объявление. Справа от русского текста — китайский перевод. Если он пустой, на китайской версии остаётся русский (стандартные надписи сайта переводятся автоматически).','head')+
  '<div class="card" style="padding:24px;margin-bottom:18px">'+colh()+
  pair('h_logoText','Название бренда',h.logoText,z.logoText||'',0)+
  one('h_logoLetter','Буква в логотипе (если нет картинки)',h.logoLetter)+
  '<label style="'+lbl+'">Картинка логотипа'+(h.logoImage?' (сейчас: <a href="'+esc(h.logoImage)+'" target="_blank">открыть</a>)':'')+'<input id="h_logoFile" type="file" accept="image/png,image/jpeg,image/webp" style="'+inp+'"></label>'+(h.logoImage?chk('h_removeLogo','Удалить картинку логотипа',false):'')+
  one('h_phone','Телефон',h.phone,'(можно два номера через запятую)')+
  pair('h_search','Текст в строке поиска',h.searchPlaceholder,z.searchPlaceholder||'',0)+
  pair('h_menu','Пункты меню',linksToLines(h.menu),z.menu||'',1,'— слева: Название | ссылка, по одному в строке; справа — только названия, в том же порядке',6)+
  pair('h_notice','Объявление над шапкой',h.notice,z.notice||'',0)+
  chk('h_noticeOn','Показывать объявление',h.noticeActive)+chk('h_showPhone','Показывать телефон',h.showPhone!==false)+chk('h_showSearch','Показывать поиск',h.showSearch!==false)+chk('h_showCart','Показывать корзину',h.showCart!==false)+
  '</div>'+tail('head')}
function drawFoot(){
  var f=S.footer,z=Z.footer||{};
  document.getElementById('content').innerHTML=head('Подвал сайта','Описание, колонки со ссылками, контакты и верхняя полоса с часами работы. Справа от русского текста — китайский перевод (необязательно).','foot')+
  '<div class="card" style="padding:24px;margin-bottom:18px">'+colh()+
  pair('f_about','Описание компании',f.about,z.about||'',1,'',3)+
  pair('f_cols','Колонки со ссылками',colsToText(f.columns),z.columns||'',1,'— слева: «## Название колонки», ниже «Название | ссылка»; справа та же структура без ссылок',10)+
  one('f_phone','Телефон',f.phone,'(можно два номера через запятую)')+
  one('f_email','Email',f.email)+
  pair('f_address','Адрес',f.address,z.address||'',0)+
  pair('f_hours','Часы работы',f.workHours,z.workHours||'',0,'— показывается и в верхней полосе шапки')+
  pair('f_soc','Соцсети и ссылки',linksToLines(f.socials),z.socials||'',1,'— слева: Название | ссылка; справа — только названия в том же порядке',4)+
  pair('f_copy','Копирайт',f.copyright,z.copyright||'',0)+
  pair('f_bottom','Текст в самом низу',f.bottomText,z.bottomText||'',0)+
  '</div>'+tail('foot')}
window.lySave=async function(kind){
  var m=document.getElementById('lyMsg');
  function say(t,bad){if(m){m.style.color=bad?'#DC2626':'#166534';m.textContent=t}}
  try{
    if(kind==='head'){
      var body={header:{logoText:val('h_logoText_ru'),logoLetter:val('h_logoLetter'),phone:val('h_phone'),searchPlaceholder:val('h_search_ru'),menu:linesToLinks(val('h_menu_ru')),notice:val('h_notice_ru'),noticeActive:on('h_noticeOn'),showPhone:on('h_showPhone'),showSearch:on('h_showSearch'),showCart:on('h_showCart')}};
      var lf=document.getElementById('h_logoFile');
      if(lf&&lf.files[0]){if(lf.files[0].size>4*1048576)throw new Error('Картинка логотипа больше 4 МБ');body.logoImageDataUrl=await readFile(lf.files[0])}
      if(on('h_removeLogo'))body.removeLogoImage=true;
      S=await api('/api/admin/settings','PUT',body);
      Z=await api('/api/admin/settings-zh','PUT',{header:{logoText:val('h_logoText_zh'),searchPlaceholder:val('h_search_zh'),notice:val('h_notice_zh'),menu:val('h_menu_zh')}});
      drawHead();m=document.getElementById('lyMsg');say('Сохранено. На сайте изменения появятся после обновления страницы.')
    }else{
      S=await api('/api/admin/settings','PUT',{footer:{about:val('f_about_ru'),columns:textToCols(val('f_cols_ru')),phone:val('f_phone'),email:val('f_email'),address:val('f_address_ru'),workHours:val('f_hours_ru'),socials:linesToLinks(val('f_soc_ru')),copyright:val('f_copy_ru'),bottomText:val('f_bottom_ru')}});
      Z=await api('/api/admin/settings-zh','PUT',{footer:{about:val('f_about_zh'),columns:val('f_cols_zh'),address:val('f_address_zh'),workHours:val('f_hours_zh'),socials:val('f_soc_zh'),copyright:val('f_copy_zh'),bottomText:val('f_bottom_zh')}});
      drawFoot();m=document.getElementById('lyMsg');say('Сохранено. На сайте изменения появятся после обновления страницы.')
    }
  }catch(e){say(e.message,1)}};
window.addEventListener('load',function(){
  var s=window.showSection;if(typeof s!=='function')return;
  window.showSection=async function(t){
    if(t!=='sitehead'&&t!=='sitefoot')return s.apply(this,arguments);
    await s.call(this,t);
    var title=t==='sitehead'?'Шапка сайта':'Подвал сайта',pt=document.getElementById('pageTitle');
    if(pt){pt.textContent=title;setTimeout(function(){pt.textContent=title},0)}
    try{var r=await Promise.all([api('/api/admin/settings'),api('/api/admin/settings-zh')]);S=r[0];Z=r[1]||{};if(t==='sitehead')drawHead();else drawFoot()}
    catch(e){document.getElementById('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}}});
})();
