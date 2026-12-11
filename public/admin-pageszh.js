/* Раздел «Страницы (中文)» в админке: китайские заголовок, подзаголовок, текст и SEO-поля страниц (см. lib/pageszh.js).
   Текст страницы редактируется тем же визуальным редактором (WYS из editor.js), что и раздел «Страницы». */
(function(){
var PAGES=[],ZH={},CUR='',ED=null;
var F=[['title','Заголовок','i'],['subtitle','Подзаголовок','i'],['body','Текст страницы','b'],['seoTitle','SEO: заголовок (title)','i'],['seoDescription','SEO: описание (description)','t']];
function say(t,bad){var m=document.getElementById('pzMsg');if(m){m.style.color=bad?'#DC2626':'#166534';m.textContent=t||''}}
function cur(){for(var i=0;i<PAGES.length;i++)if(PAGES[i].slug===CUR)return PAGES[i];return null}
function draw(){
  var c=document.getElementById('content');if(!c)return;
  ED=null;
  var p=cur(),z=ZH[CUR]||{};
  var chips=PAGES.map(function(x){var zz=ZH[x.slug];return '<button type="button" class="btn '+(x.slug===CUR?'btn-primary':'btn-light')+'" onclick="pzSel(\''+x.slug+'\')">'+esc(x.title)+(zz?(zz.draft?' · черновик':' ✓'):'')+'</button>'}).join('');
  var h='<style>#pzBodyHost [data-a=image]{display:none}</style><div class="section-head"><div><p>Китайские тексты страниц сайта. Если поле оставить пустым, на китайской версии покажется русский текст.</p></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">'+chips+'</div>';
  if(!p){c.innerHTML=h+'<p style="color:#6B7280">Страниц пока нет.</p>';return}
  h+='<div class="card" style="padding:22px">';
  if(z.draft)h+='<div style="background:#FFF4EA;color:#9A4A0A;border-radius:10px;padding:10px 12px;font-size:13.5px;margin-bottom:16px">Это черновой перевод. Проверьте его (лучше с носителем языка) и нажмите «Сохранить» — пометка «черновик» исчезнет. На сайте он уже показывается.</div>';
  F.forEach(function(f){
    var k=f[0],v=z[k]||'',ru=p[k]||'';
    if(f[2]==='b'){
      h+='<div style="'+lbl+';margin-bottom:6px">'+f[1]+' <span style="'+hint+'">中文</span></div><div id="pzBodyHost" style="margin:6px 0 10px"></div>'
        +'<details style="margin:0 0 16px"><summary style="color:#6B7280;font-size:13px">Русский текст для сверки</summary><div style="border:1px solid #E5E7EB;border-radius:12px;padding:16px;max-height:340px;overflow:auto;background:#F9FAFB;margin-top:8px">'+(ru||'<span style="color:#6B7280">—</span>')+'</div></details>';
      return}
    h+='<label style="'+lbl+'">'+f[1]+' <span style="'+hint+'">中文</span>';
    if(f[2]==='i')h+='<input id="pz_'+k+'" value="'+esc(v)+'" style="'+inp+'">';
    else h+='<textarea id="pz_'+k+'" rows="3" style="'+inp+'">'+esc(v)+'</textarea>';
    h+='</label><div style="color:#6B7280;font-size:12.5px;margin:-8px 0 14px">Русский: '+(ru?esc(ru):'—')+'</div>'});
  h+='<p style="color:#6B7280;font-size:12.5px;margin:0 0 14px">Символы вида {{phone}}, {{email}}, {{address}}, {{workHours}} в тексте не удаляйте: сайт подставит в них контакты. Картинки добавляйте в русской версии страницы.</p>'
   +'<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><button type="button" class="btn btn-primary" onclick="pzSave()">Сохранить</button><button type="button" class="btn btn-light" onclick="pzPreview()">Посмотреть на сайте (中文) ↗</button><span id="pzMsg" style="font-weight:700"></span></div><p style="color:#6B7280;font-size:12.5px;margin:12px 0 0">«Посмотреть» переключит язык сайта в этом браузере на китайский; вернуть русский можно переключателем RU / 中文 на сайте.</p></div>';
  c.innerHTML=h;
  var host=document.getElementById('pzBodyHost');
  if(host&&window.WYS)ED=window.WYS.create(host,z.body||'',{})}
window.pzSel=function(s){CUR=s;draw()};
window.pzSave=async function(){
  var d={};
  F.forEach(function(f){if(f[2]==='b'){d.body=ED?ED.getHTML():'';return}var el=document.getElementById('pz_'+f[0]);d[f[0]]=el?el.value:''});
  try{var r=await api('/api/admin/pages-zh','PUT',{slug:CUR,data:d});
    if(r.data&&Object.keys(r.data).length)ZH[CUR]=r.data;else delete ZH[CUR];
    draw();say('Сохранено')}catch(e){say(e.message,1)}};
window.pzPreview=function(){document.cookie='lang=zh; path=/; max-age=31536000; SameSite=Lax';window.open('/page-'+CUR+'.html','_blank')};
async function load(){
  var list=await api('/api/pages');
  PAGES=await Promise.all(list.map(function(x){return api('/api/pages/'+x.slug).then(function(p){p.slug=x.slug;return p}).catch(function(){return{slug:x.slug,title:x.title}})}));
  ZH=(await api('/api/admin/pages-zh')).zh||{};
  if(!CUR||!PAGES.some(function(p){return p.slug===CUR}))CUR=PAGES[0]?PAGES[0].slug:''}
window.addEventListener('load',function(){
  var s=window.showSection;if(typeof s!=='function')return;
  window.showSection=async function(t){
    if(t!=='pageszh')return s.apply(this,arguments);
    await s.call(this,t);
    var pt=document.getElementById('pageTitle');if(pt){pt.textContent='Страницы (中文)';setTimeout(function(){pt.textContent='Страницы (中文)'},0)}
    try{await load();draw()}catch(e){document.getElementById('content').innerHTML='<p style="color:#DC2626">'+esc(e.message)+'</p>'}}});
})();
