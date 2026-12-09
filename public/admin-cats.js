/* Раздел «Категории» в админке: список со стрелками ↑ ↓ для изменения порядка (сохраняется сразу, см. lib/catorder.js). */
(function(){
var L=[],Q=Promise.resolve();
function msg(t,bad){var m=document.getElementById('catMsg');if(m){m.style.color=bad?'#DC2626':'#166534';m.textContent=t||''}}
function row(c,i){
  var up=i===0,dn=i===L.length-1;
  return '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;border-top:'+(i?'1px solid #EEF1F5':'0')+'"><span style="width:26px;color:#9CA3AF;font-weight:800">'+(i+1)+'</span><span style="flex:1;min-width:150px;font-weight:700">'+esc(c.icon||'')+' '+esc(c.name)+'</span><div style="display:flex;gap:6px;flex-wrap:wrap">'
    +'<button type="button" class="btn btn-light" style="padding:8px 14px;font-size:16px" aria-label="Выше" '+(up?'disabled ':'')+'onclick="catMove('+c.id+',-1)">↑</button>'
    +'<button type="button" class="btn btn-light" style="padding:8px 14px;font-size:16px" aria-label="Ниже" '+(dn?'disabled ':'')+'onclick="catMove('+c.id+',1)">↓</button>'
    +'<button type="button" class="btn btn-light" style="'+sbtn+'" onclick="renameCat('+c.id+')">Переименовать</button>'
    +'<button type="button" class="btn btn-light" style="'+sbtn+';color:#DC2626" onclick="del(\'/api/admin/categories/'+c.id+'\',\'cats\')">Удалить</button></div></div>'}
function draw(){
  var c=document.getElementById('content');if(!c)return;
  c.innerHTML='<div class="section-head"><div><p>Порядок в этом списке — порядок, в котором категории отдаёт сайт (меню «Каталог товаров» и другие списки категорий). Меняйте стрелками ↑ ↓, изменения сохраняются сразу.</p></div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span id="catMsg" style="font-weight:700"></span><button type="button" class="btn btn-primary" onclick="addCat()">Добавить</button></div></div>'
  +'<div class="card" style="overflow:hidden">'+(L.map(row).join('')||'<p style="padding:18px;margin:0;color:#6B7280">Категорий пока нет.</p>')+'</div>'}
window.catMove=function(id,d){
  var i=L.findIndex(function(x){return x.id===id}),j=i+d;
  if(i<0||j<0||j>=L.length)return;
  var t=L[i];L[i]=L[j];L[j]=t;draw();msg('Сохраняю…');
  var ids=L.map(function(x){return x.id});
  Q=Q.then(function(){return api('/api/admin/categories/order','PUT',{ids:ids})}).then(function(){msg('Порядок сохранён')}).catch(function(e){msg(e.message,1)})};
window.addEventListener('load',function(){
  var s=window.showSection;if(typeof s!=='function')return;
  window.showSection=async function(t){
    var r=await s.apply(this,arguments);
    if(t!=='cats')return r;
    try{L=await api('/api/admin/categories');draw()}catch(e){}
    return r}});
})();
