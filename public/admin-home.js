/* Раздел «Главная страница» в админке: редактирование блоков под товарами и преимуществ под слайдером (см. lib/home.js, home-defaults.js). */
(function(){
var D=window.HOME_DEFAULTS,S=null;
function init(saved){
  saved=saved||{};var sb=saved.blocks||{};S={order:[],blocks:{}};
  (Array.isArray(saved.order)?saved.order:[]).concat(D.order).forEach(function(id){if(D.order.indexOf(id)>=0&&S.order.indexOf(id)<0)S.order.push(id)});
  Object.keys(D.blocks).forEach(function(id){var s=sb[id]||{};S.blocks[id]={visible:s.visible!==false,ru:Object.assign({},D.blocks[id].ru,s.ru||{}),zh:Object.assign({},s.zh||{})}})}
function collect(){
  [].forEach.call(document.querySelectorAll('[data-hb]'),function(el){
    var id=el.getAttribute('data-hb'),l=el.getAttribute('data-hl'),k=el.getAttribute('data-hk');
    if(!S.blocks[id])return;
    if(l==='vis')S.blocks[id].visible=el.checked;else S.blocks[id][l][k]=el.value})}
function field(id,l,f){
  var v=S.blocks[id][l][f[0]];v=v==null?'':v;
  var a='data-hb="'+id+'" data-hl="'+l+'" data-hk="'+f[0]+'"';
  if(f[2]==='area')return '<label style="'+lbl+'">'+esc(f[1])+'<textarea '+a+' rows="'+(f[0]==='items'?6:3)+'" style="'+inp+'">'+esc(v)+'</textarea></label>';
  return '<label style="'+lbl+'">'+esc(f[1])+'<input '+a+' value="'+esc(v)+'" style="'+inp+'"></label>'}
function card(id,movable,pos){
  var b=D.blocks[id],fs=D.fields[id],zf=fs.filter(function(f){return f[2]!=='url'});
  var mv=movable?'<button type="button" class="btn btn-light" style="'+sbtn+'" onclick="hmMove(\''+id+'\',-1)" '+(pos===0?'disabled':'')+'>↑</button><button type="button" class="btn btn-light" style="'+sbtn+'" onclick="hmMove(\''+id+'\',1)" '+(pos===S.order.length-1?'disabled':'')+'>↓</button>':'';
  return '<div class="card" style="padding:20px;margin-bottom:16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px"><h3 style="margin:0">'+esc(b.title)+'</h3><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label style="font-weight:700;font-size:13.5px"><input type="checkbox" data-hb="'+id+'" data-hl="vis" '+(S.blocks[id].visible?'checked':'')+'> Показывать</label>'+mv+'<button type="button" class="btn btn-light" style="'+sbtn+'" onclick="hmReset(\''+id+'\')">Сбросить к стандартному</button></div></div>'+fs.map(function(f){return field(id,'ru',f)}).join('')+'<details style="margin-top:4px"><summary style="cursor:pointer;font-weight:700;color:#6B7280">中文 — перевод для китайской версии (необязательно)</summary><p style="'+hint+'">Если поле пустое, на китайской версии показывается русский текст.</p>'+zf.map(function(f){return field(id,'zh',f)}).join('')+'</details></div>'}
function draw(){
  var c=document.getElementById('content');
  c.innerHTML='<div class="section-head"><div><h2>Главная страница</h2><p>Тексты блоков, их порядок и видимость. Слайдер вверху — в разделе «Баннеры на главной», три карточки справа от него — «Промо-карточки».</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-light" href="/" target="_blank">Открыть главную ↗</a><button type="button" class="btn btn-primary" onclick="hmSave()">Сохранить</button></div></div><div class="card" style="padding:14px 18px;margin-bottom:16px;color:#4B5563;font-size:14px">Списки пишутся по одному пункту в строке, части пункта разделяются знаком |. Лишние строки можно удалить, новые — добавить. Чтобы убрать кнопку в блоке, очистите её текст.</div>'+
    card('perks',false,0)+card('head',false,0)+S.order.map(function(id,i){return card(id,true,i)}).join('')+'<p id="hmMsg" style="font-weight:700"></p><button type="button" class="btn btn-primary" onclick="hmSave()">Сохранить</button>'}
window.hmMove=function(id,d){collect();var i=S.order.indexOf(id),j=i+d;if(i<0||j<0||j>=S.order.length)return;S.order.splice(i,1);S.order.splice(j,0,id);draw()};
window.hmReset=function(id){if(!confirm('Вернуть блок к стандарным текстам? Ваши правки этого блока (включая перевод) будут очищены после сохранения.'))return;collect();S.blocks[id]={visible:true,ru:Object.assign({},D.blocks[id].ru),zh:{}};draw()};
window.hmSave=async function(){
  collect();var m=document.getElementById('hmMsg');
  try{await api('/api/admin/home','PUT',{order:S.order,blocks:S.blocks});if(m){m.style.color='#166534';m.textContent='Сохранено. На сайте изменения появятся после обновления страницы.'}}
  catch(e){if(m){m.style.color='#DC2626';m.textContent=e.message}}};
async function load(){var c=document.getElementById('content');c.innerHTML='<p>Загрузка…</p>';var r=await api('/api/admin/home');init(r);draw()}
window.addEventListener('load',function(){
  var s=window.showSection;if(typeof s!=='function'||!D)return;
  window.showSection=async function(t){
    if(t!=='home')return s.apply(this,arguments);
    await s.call(this,'home');
    var pt=document.getElementById('pageTitle');if(pt){pt.textContent='Главная страница';setTimeout(function(){pt.textContent='Главная страница'},0)}
    try{await load()}catch(e){document.getElementById('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}}});
})();
