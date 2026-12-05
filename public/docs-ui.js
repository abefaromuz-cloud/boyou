/* PDF-документы товаров: вкладка «Документы» на странице товара и блок загрузки в карточке товара в админке.
   Подключается сервером на все HTML-страницы (см. lib/i18n.js), работает только на product.html и admin.html. */
(function(){
var P=location.pathname,ZH=/(?:^|;\s*)lang=zh/.test(document.cookie);
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function SZ(n){n=+n||0;return n>=1048576?(n/1048576).toFixed(1).replace('.',',')+(ZH?' MB':' МБ'):Math.max(1,Math.round(n/1024))+(ZH?' KB':' КБ')}

function pub(){
  var id=+new URL(location).searchParams.get('id');if(!id)return;
  var st=document.createElement('style');
  st.textContent='.pp-doc{display:flex;align-items:center;gap:14px;padding:12px 14px;border:1px solid #E5E7EB;border-radius:14px;background:#fff;color:#141A22;text-decoration:none;transition:.2s}.pp-doc:hover{border-color:var(--ac,#FF6A00);box-shadow:0 8px 20px -14px rgba(20,26,34,.4)}.pp-doci{flex:none;width:42px;height:42px;border-radius:10px;background:#FEE2E2;color:#DC2626;font-weight:900;font-size:12px;display:grid;place-items:center}.pp-doct{flex:1;min-width:0}.pp-doct b{display:block;font-size:15px;overflow-wrap:anywhere}.pp-doct small{color:#6B7280;font-size:12.5px}.pp-docd{flex:none;color:var(--ac,#FF6A00);font-weight:800;font-size:14px}';
  document.head.appendChild(st);
  var started=false,mo;
  function go(){
    var bar=document.querySelector('#tabs .pp-tabbar'),sec=document.getElementById('tabs');
    if(!bar||!sec||started)return;started=true;if(mo)mo.disconnect();
    fetch('/api/products/'+id,{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(p){
      var d=p&&Array.isArray(p.docs)?p.docs:[];if(!d.length||document.getElementById('pane-docs'))return;
      var b=document.createElement('button');b.type='button';b.setAttribute('data-t','docs');b.setAttribute('translate','no');b.textContent=ZH?'文档':'Документы';
      b.onclick=function(){if(typeof window.tab==='function')window.tab('docs')};
      bar.appendChild(b);
      var pane=document.createElement('div');pane.className='pp-pane';pane.id='pane-docs';
      pane.innerHTML='<div style="display:grid;gap:10px;max-width:640px">'+d.map(function(x){return '<a class="pp-doc" href="'+E(x.file)+'" target="_blank" rel="noopener"><span class="pp-doci">PDF</span><span class="pp-doct"><b>'+E(x.title)+'</b><small>'+SZ(x.size)+'</small></span><span class="pp-docd" translate="no">'+(ZH?'打开':'Открыть')+' ↗</span></a>'}).join('')+'</div>';
      sec.appendChild(pane)
    }).catch(function(){})
  }
  mo=new MutationObserver(go);mo.observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(function(){if(mo)mo.disconnect()},20000);
  go()
}

function adm(){
  window.addEventListener('load',function(){
    var o=window.openProduct;if(typeof o!=='function')return;
    window.openProduct=function(id){var r=o.apply(this,arguments);try{box(+id||0)}catch(e){console.error('docs-ui:',e)}return r}
  });
  function prod(id){var L=typeof PRODUCTS!=='undefined'?PRODUCTS:[];for(var i=0;i<L.length;i++)if(L[i].id===id)return L[i];return null}
  function msg(t,bad){var m=document.getElementById('f_dmsg');if(m){m.style.color=bad?'#DC2626':'#166534';m.textContent=t||''}}
  function box(id){
    var er=document.getElementById('f_err');if(!er||document.getElementById('f_docs'))return;
    var w=document.createElement('div');w.id='f_docs';w.style.cssText='margin:6px 0 18px;padding:16px;border:1px solid #E5E7EB;border-radius:14px;background:#FAFBFC';
    er.parentNode.insertBefore(w,er);draw(id)}
  function draw(id){
    var w=document.getElementById('f_docs');if(!w)return;
    var head='<div style="'+lbl+'">PDF-документы <span style="'+hint+'">— паспорт безопасности, техкарта, сертификат (до 10 файлов, каждый до 15 МБ)</span></div>';
    if(!id){w.innerHTML=head+'<p style="margin:10px 0 0;color:#6B7280;font-size:13.5px">Сначала сохраните товар, затем откройте его снова и добавьте документы.</p>';return}
    var L=(prod(id)||{}).docs||[];
    var rows=L.map(function(d){return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #EEF0F3"><span style="flex:none;background:#FEE2E2;color:#DC2626;font-weight:900;font-size:11px;padding:6px 8px;border-radius:8px">PDF</span><a href="'+E(d.file)+'" target="_blank" style="flex:1;min-width:0;overflow-wrap:anywhere;font-weight:700;color:#141A22">'+E(d.title)+'</a><span style="color:#6B7280;font-size:12.5px;white-space:nowrap">'+SZ(d.size)+'</span><button type="button" class="btn btn-light" style="'+sbtn+'" onclick="docRename('+id+','+d.id+')">Название</button><button type="button" class="btn btn-light" style="'+sbtn+';color:#DC2626" onclick="docDel('+id+','+d.id+')">✕</button></div>'}).join('');
    w.innerHTML=head+(rows||'<p style="margin:10px 0;color:#6B7280;font-size:13.5px">Документов пока нет.</p>')+'<div style="margin-top:12px"><input id="f_dtitle" placeholder="Название документа (необязательно)" style="'+inp+';margin-bottom:8px"><input id="f_dfile" type="file" accept="application/pdf,.pdf" onchange="docUp('+id+',this)" style="'+inp+';margin-bottom:6px"><span id="f_dmsg" style="font-weight:700;font-size:13.5px"></span></div>'}
  window.docUp=function(id,inpEl){
    var f=inpEl.files&&inpEl.files[0];if(!f)return;
    if(f.size>15*1048576){msg('Файл больше 15 МБ',1);inpEl.value='';return}
    if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf'){msg('Нужен файл PDF',1);inpEl.value='';return}
    var t=(document.getElementById('f_dtitle').value||'').trim()||f.name.replace(/\.pdf$/i,'');
    msg('Загружаю…');
    var fr=new FileReader();
    fr.onload=function(){
      var data=String(fr.result).replace(/^data:[^,]*,/,'data:application/pdf;base64,');
      api('/api/admin/product-docs/'+id,'POST',{title:t,data:data}).then(function(d){
        var x=prod(id);if(x)x.docs=(x.docs||[]).concat([d]);draw(id);msg('Документ загружен')
      }).catch(function(e){msg(e.message,1)})};
    fr.onerror=function(){msg('Не удалось прочитать файл',1)};
    fr.readAsDataURL(f)};
  window.docDel=function(id,did){
    if(!confirm('Удалить этот документ?'))return;
    api('/api/admin/product-docs/'+id+'/'+did,'DELETE').then(function(){
      var x=prod(id);if(x)x.docs=(x.docs||[]).filter(function(d){return d.id!==did});draw(id);msg('Документ удалён')
    }).catch(function(e){msg(e.message,1)})};
  window.docRename=function(id,did){
    var x=prod(id),d=((x&&x.docs)||[]).filter(function(q){return q.id===did})[0];if(!d)return;
    var t=prompt('Название документа',d.title);if(t===null)return;
    api('/api/admin/product-docs/'+id+'/'+did,'PUT',{title:t}).then(function(r){d.title=r.title;draw(id)}).catch(function(e){msg(e.message,1)})}
}

if(/\/product\.html$/.test(P))pub();else if(/\/admin(\.html)?$/.test(P))adm();
})();
