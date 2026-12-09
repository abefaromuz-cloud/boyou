/* Поле «Цена с НДС» в карточке товара в админке (только для показа на сайте). Сохраняется отдельным запросом после сохранения товара (см. lib/vat.js). */
(function(){
function inject(id){
  var f=document.getElementById('f_price');if(!f||document.getElementById('f_vat'))return;
  var lab=f.closest('label');if(!lab||!lab.parentNode)return;
  var L=typeof PRODUCTS!=='undefined'?PRODUCTS:[],x={};for(var i=0;i<L.length;i++)if(L[i].id===id)x=L[i];
  var w=document.createElement('label');w.setAttribute('style',lbl);
  w.innerHTML='Цена с НДС, ₽ <span style="'+hint+'">(только для показа на сайте, необязательно; заказы считаются по обычной цене)</span><input id="f_vat" type="number" min="0" step="any" value="'+(x.priceVat||'')+'" style="'+inp+'">';
  lab.parentNode.insertBefore(w,lab.nextSibling)}
window.addEventListener('load',function(){
  var o=window.openProduct;
  if(typeof o==='function')window.openProduct=function(id){var r=o.apply(this,arguments);try{inject(+id||0)}catch(e){console.error('admin-vat:',e)}return r};
  var a=window.api;
  if(typeof a==='function')window.api=async function(u,m,d){
    var save=false,vat='';
    if(/^\/api\/admin\/products(\/\d+)?$/.test(String(u))&&(m==='POST'||m==='PUT')&&d&&d.name!==undefined){
      var el=document.getElementById('f_vat'),md=document.getElementById('modal');
      if(el&&md&&md.style.display!=='none'){save=true;vat=el.value}}
    var r=await a.apply(this,arguments);
    if(save&&r&&r.id){try{var v=await a('/api/admin/product-vat','PUT',{id:r.id,priceVat:vat});r.priceVat=v.priceVat}catch(e){console.error('admin-vat:',e)}}
    return r}});
})();
