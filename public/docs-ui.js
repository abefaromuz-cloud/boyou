/* PDF-документы товаров: вкладка «Документы» на странице товара и блок загрузки в карточке товара в админке.
   Кроме того, в админке здесь же находится раздел «Заявки на КП» (см. quotes()).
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

/* Админка: раздел «Заявки на КП» (коммерческие предложения по нескольким товарам) */
function quotes(){
  var Q=[],FILT='',SQ='';
  var ST={'new':'Новая',processing:'В работе',sent:'КП отправлено',done:'Завершена',cancelled:'Отменена'};
  var CL={'new':['#DBEAFE','#1E40AF'],processing:['#FEF3C7','#B45309'],sent:['#E0E7FF','#3730A3'],done:['#DCFCE7','#166534'],cancelled:['#F3F4F6','#6B7280']};
  function nav(){
    var side=document.querySelector('.side nav');if(!side||side.querySelector('[data-s=quotes]'))return;
    var pre=side.querySelector('[data-s=preorders]'),a=document.createElement('a');
    a.className='nav';a.setAttribute('data-s','quotes');a.href='#';a.setAttribute('onclick',"show('quotes');return false");
    a.innerHTML='<svg class="ic" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg><span>Заявки на КП</span><b class="bd" id="bdQuotes" style="display:none"></b>';
    if(pre&&pre.nextSibling)side.insertBefore(a,pre.nextSibling);else side.appendChild(a)}
  function badge(){
    var b=document.getElementById('bdQuotes');if(!b||typeof token==='undefined'||!token)return;
    api('/api/admin/quotes').then(function(l){var n=l.filter(function(x){return x.status==='new'}).length;b.textContent=n;b.style.display=n?'':'none'}).catch(function(){})}
  function stat(s){var c=CL[s]||CL.cancelled;return '<span style="background:'+c[0]+';color:'+c[1]+';padding:4px 10px;border-radius:99px;font-size:12px;font-weight:800;white-space:nowrap">'+E(ST[s]||s)+'</span>'}
  function card(q){
    var cu=q.customer||{},tg=String(cu.telegram||''),tgl=tg.charAt(0)==='@'?'<a href="https://t.me/'+E(tg.slice(1))+'" target="_blank">'+E(tg)+'</a>':E(tg||'—');
    var rows=(q.items||[]).map(function(i){return '<tr style="border-top:1px solid #F1F3F5"><td style="padding:7px 8px 7px 0;white-space:nowrap">'+E(i.sku||'—')+'</td><td>'+E(i.name)+'</td><td style="text-align:right">'+E(i.qty)+'</td><td style="text-align:right;white-space:nowrap">'+money(i.price)+'</td><td style="text-align:right;white-space:nowrap;font-weight:700">'+money(i.qty*i.price)+'</td></tr>'}).join('');
    var opts=Object.keys(ST).map(function(k){return '<option value="'+k+'"'+(k===q.status?' selected':'')+'>'+E(ST[k])+'</option>'}).join('');
    return '<div class="card" style="padding:18px;margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><b style="font-size:17px">Заявка №'+q.id+'</b><span id="qb_'+q.id+'">'+stat(q.status)+'</span></div><div style="color:#6B7280;font-size:13px;margin:4px 0 10px">'+E(new Date(q.createdAt).toLocaleString('ru-RU'))+'</div>'
      +(q.company?'<div style="margin-bottom:4px"><b>Компания:</b> '+E(q.company)+'</div>':'')
      +'<div style="margin-bottom:10px;line-height:1.7"><b>Покупатель:</b> '+E(cu.login||'—')+' · <a href="tel:'+E(cu.phone)+'">'+E(cu.phone||'—')+'</a> · '+tgl+' · <a href="mailto:'+E(cu.email)+'">'+E(cu.email||'—')+'</a></div>'
      +'<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:480px"><thead><tr style="text-align:left;color:#6B7280"><th style="padding:6px 8px 6px 0">Артикул</th><th>Товар</th><th style="text-align:right">Кол-во</th><th style="text-align:right">Цена</th><th style="text-align:right">Сумма</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      +'<div style="text-align:right;font-weight:900;margin:10px 0">Ориентировочно: '+money(q.total)+'</div>'
      +(q.comment?'<div style="margin-bottom:10px;white-space:pre-line"><b>Комментарий клиента:</b> '+E(q.comment)+'</div>':'')
      +'<div style="display:grid;grid-template-columns:200px 1fr;gap:12px;align-items:start"><label style="'+lbl+'">Статус<select id="qs_'+q.id+'" style="'+inp+'">'+opts+'</select></label><label style="'+lbl+'">Заметка менеджера <span style="'+hint+'">(клиент её не видит)</span><textarea id="qn_'+q.id+'" rows="2" style="'+inp+'">'+E(q.note||'')+'</textarea></label></div>'
      +'<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn btn-primary" onclick="qtSave('+q.id+')">Сохранить</button><button type="button" class="btn btn-light" style="color:#DC2626" onclick="qtDel('+q.id+')">Удалить</button><span id="qm_'+q.id+'" style="font-weight:700;color:#166534"></span></div></div>'}
  function list(){
    var l=Q.filter(function(q){
      if(FILT&&q.status!==FILT)return false;if(!SQ)return true;
      var cu=q.customer||{},t=(q.id+' '+(q.company||'')+' '+cu.login+' '+cu.phone+' '+cu.email+' '+cu.telegram+' '+(q.items||[]).map(function(i){return i.sku+' '+i.name}).join(' ')).toLowerCase();
      return t.indexOf(SQ)>=0});
    var el=document.getElementById('qList');if(el)el.innerHTML=l.map(card).join('')||'<p style="color:#6B7280">Заявок не найдено.</p>'}
  function shell(){
    var c=document.getElementById('content');
    c.innerHTML='<div class="section-head"><div><h2>Заявки на коммерческое предложение</h2><p>Заявки покупателей на несколько товаров сразу. Цены ориентировочные: на момент заявки, с учётом цен за объём.</p></div></div><div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px"><input id="qSearch" placeholder="Поиск: номер, компания, клиент, товар" style="flex:1;min-width:220px;padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><select id="qFilter" style="padding:11px;border:1px solid #E5E7EB;border-radius:10px;font:inherit"><option value="">Все статусы</option>'+Object.keys(ST).map(function(k){return '<option value="'+k+'">'+E(ST[k])+'</option>'}).join('')+'</select></div><div id="qList"></div>';
    document.getElementById('qSearch').addEventListener('input',function(e){SQ=e.target.value.toLowerCase().trim();list()});
    document.getElementById('qFilter').addEventListener('change',function(e){FILT=e.target.value;list()});
    list()}
  async function load(){document.getElementById('content').innerHTML='<p>Загрузка…</p>';Q=await api('/api/admin/quotes');shell();badge()}
  window.qtSave=async function(id){
    var m=document.getElementById('qm_'+id);
    try{var r=await api('/api/admin/quotes/'+id,'PUT',{status:document.getElementById('qs_'+id).value,note:document.getElementById('qn_'+id).value});
      for(var i=0;i<Q.length;i++)if(Q[i].id===id)Q[i]=r;
      var b=document.getElementById('qb_'+id);if(b)b.innerHTML=stat(r.status);
      if(m){m.style.color='#166534';m.textContent='Сохранено'}badge()}
    catch(e){if(m){m.style.color='#DC2626';m.textContent=e.message}}};
  window.qtDel=async function(id){
    if(!confirm('Удалить заявку №'+id+' навсегда?'))return;
    try{await api('/api/admin/quotes/'+id,'DELETE');Q=Q.filter(function(q){return q.id!==id});list();badge()}catch(e){alert(e.message)}};
  window.addEventListener('load',function(){
    nav();
    var _sec=window.showSection;if(typeof _sec!=='function')return;
    window.showSection=async function(t){
      if(t!=='quotes'){var r=await _sec.apply(this,arguments);badge();return r}
      await _sec.call(this,'quotes');
      var pt=document.getElementById('pageTitle');if(pt){pt.textContent='Заявки на КП';setTimeout(function(){pt.textContent='Заявки на КП'},0)}
      try{await load()}catch(e){document.getElementById('content').innerHTML='<p style="color:#DC2626">'+E(e.message)+'</p>'}};
    badge()})}

function adm(){
  quotes();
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
