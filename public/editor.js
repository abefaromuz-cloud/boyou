/* Визуальный редактор страниц BOYOU (без внешних библиотек) */
(function(){
const COLORS=[['','Цвет текста'],['#141A22','Чёрный'],['#FF6A00','Оранжевый'],['#6B7280','Серый'],['#DC2626','Красный'],['#16A34A','Зелёный'],['#2563EB','Синий']];
const BLOCKS={
 cards2:'<div class="ab-grid"><div class="ab-card"><h3>Заголовок карточки</h3><p>Текст карточки</p></div><div class="ab-card"><h3>Заголовок карточки</h3><p>Текст карточки</p></div></div><p><br></p>',
 cards3:'<div class="ab-grid three"><div class="ab-card"><h3>Заголовок</h3><p>Текст карточки</p></div><div class="ab-card"><h3>Заголовок</h3><p>Текст карточки</p></div><div class="ab-card"><h3>Заголовок</h3><p>Текст карточки</p></div></div><p><br></p>',
 box:'<div class="ab-text"><p>Текст в рамке</p></div><p><br></p>',
 cta:'<div class="ab-rep"><div><h3>Заголовок блока</h3><p>Короткий поясняющий текст</p></div><div class="ab-acts"><a class="btn btn-primary" href="/catalog.html">Кнопка</a></div></div><p><br></p>',
 btn:'<a class="btn btn-primary" href="/catalog.html">Кнопка</a>&nbsp;'
};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEEP=new Set(['P','H1','H2','H3','H4','B','STRONG','I','EM','U','S','STRIKE','A','UL','OL','LI','BR','TABLE','THEAD','TBODY','TR','TD','TH','BLOCKQUOTE','HR','IMG','DIV','SPAN']);
function cleanNode(n){
  [...n.childNodes].forEach(c=>{
    if(c.nodeType===8){c.remove();return}
    if(c.nodeType!==1)return;
    const tag=c.tagName;
    if(['SCRIPT','STYLE','META','LINK','TITLE'].includes(tag)){c.remove();return}
    cleanNode(c);
    if(!KEEP.has(tag)){c.replaceWith(...c.childNodes);return}
    [...c.attributes].forEach(a=>{const k=a.name.toLowerCase();if(!(k==='href'&&tag==='A')&&!(k==='src'&&tag==='IMG')&&!(k==='alt'&&tag==='IMG')&&!(k==='colspan')&&!(k==='rowspan'))c.removeAttribute(a.name)});
    if(tag==='SPAN'&&!c.attributes.length)c.replaceWith(...c.childNodes);
  })}
function create(host,html,opts){opts=opts||{};
  const sel=(n,arr)=>`<select data-sel="${n}" title="${arr[0][1]}">${arr.map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</select>`;
  host.innerHTML=`<div class="wys"><div class="wys-bar">
  <button type="button" data-c="undo" title="Отменить">↶</button><button type="button" data-c="redo" title="Повторить">↷</button><i></i>
  ${sel('block',[['','Формат'],['p','Обычный текст'],['h2','Заголовок'],['h3','Подзаголовок'],['blockquote','Цитата']])}<i></i>
  <button type="button" data-c="bold" title="Жирный"><b>Ж</b></button><button type="button" data-c="italic" title="Курсив"><i style="font-style:italic">К</i></button><button type="button" data-c="underline" title="Подчёркнутый"><u>Ч</u></button><button type="button" data-c="strikeThrough" title="Зачёркнутый"><s>S</s></button>
  ${sel('color',COLORS)}<i></i>
  <button type="button" data-c="insertUnorderedList" title="Маркированный список">• ≡</button><button type="button" data-c="insertOrderedList" title="Нумерованный список">1. ≡</button><i></i>
  <button type="button" data-c="justifyLeft" title="По левому краю">⯇≡</button><button type="button" data-c="justifyCenter" title="По центру">≡</button><button type="button" data-c="justifyRight" title="По правому краю">≡⯈</button><i></i>
  <button type="button" data-a="link" title="Вставить ссылку">🔗</button><button type="button" data-c="unlink" title="Убрать ссылку">⛓</button><button type="button" data-a="image" title="Вставить картинку">🖼</button><button type="button" data-a="table" title="Вставить таблицу">▦</button><button type="button" data-c="insertHorizontalRule" title="Разделитель">―</button><i></i>
  ${sel('ins',[['','Вставить блок…'],['cards2','Карточки в 2 колонки'],['cards3','Карточки в 3 колонки'],['box','Текст в рамке'],['cta','Блок с кнопкой'],['btn','Кнопка']])}
  <button type="button" data-c="removeFormat" title="Очистить форматирование">Тх</button><button type="button" data-a="src" title="Показать HTML-код" class="wys-srcbtn">&lt;/&gt;</button>
  </div><div class="wys-area" contenteditable="true" spellcheck="true" data-ph="Начните писать текст страницы…"></div><textarea class="wys-src" spellcheck="false"></textarea><input type="file" accept="image/png,image/jpeg,image/webp" class="wys-file" style="display:none"></div>`;
  const area=host.querySelector('.wys-area'),src=host.querySelector('.wys-src'),bar=host.querySelector('.wys-bar'),file=host.querySelector('.wys-file');
  let saved=null,srcMode=false;
  const inArea=r=>r&&area.contains(r.commonAncestorContainer);
  document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&inArea(s.getRangeAt(0)))saved=s.getRangeAt(0).cloneRange()});
  function restore(){area.focus();if(saved){const s=getSelection();s.removeAllRanges();s.addRange(saved)}}
  function fix(){area.querySelectorAll('h2:not(.ab-h2)').forEach(h=>h.classList.add('ab-h2'))}
  function run(cmd,val){if(srcMode)return;restore();try{document.execCommand('styleWithCSS',false,true)}catch(e){}document.execCommand(cmd,false,val);fix()}
  function setHTML(h){area.innerHTML=h||'';fix()}
  function getHTML(){if(srcMode){area.innerHTML=src.value}fix();let h=area.innerHTML.replace(/(<p><br><\/p>\s*)+$/,'');return h}
  bar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
  bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.c){run(b.dataset.c);return}
    const a=b.dataset.a;
    if(a==='src'){srcMode=!srcMode;if(srcMode){src.value=getHTMLFromArea();area.style.display='none';src.style.display='block';b.classList.add('on')}else{area.innerHTML=src.value;fix();src.style.display='none';area.style.display='block';b.classList.remove('on')}return}
    if(srcMode)return;
    if(a==='link'){const r=saved;const u=prompt('Адрес ссылки (https://… или /catalog.html):','https://');if(!u)return;saved=r;restore();const s=getSelection();if(!s.rangeCount||s.isCollapsed)document.execCommand('insertHTML',false,'<a href="'+esc(u)+'">'+esc(u)+'</a>');else document.execCommand('createLink',false,u)}
    if(a==='image'){file.click()}
    if(a==='table'){const r=saved;const rows=parseInt(prompt('Сколько строк?','3'),10),cols=parseInt(prompt('Сколько столбцов?','3'),10);if(!(rows>0&&cols>0))return;saved=r;restore();let t='<table class="ab-table"><tbody>';for(let i=0;i<rows;i++){t+='<tr>'+Array.from({length:cols},()=>'<td>&nbsp;</td>').join('')+'</tr>'}t+='</tbody></table><p><br></p>';document.execCommand('insertHTML',false,t)}
  });
  function getHTMLFromArea(){fix();return area.innerHTML}
  bar.addEventListener('change',e=>{const s=e.target.closest('select');if(!s)return;const v=s.value;s.selectedIndex=0;if(!v||srcMode)return;
    if(s.dataset.sel==='block'){run('formatBlock','<'+v+'>')}
    if(s.dataset.sel==='color'){run('foreColor',v)}
    if(s.dataset.sel==='ins'){restore();document.execCommand('insertHTML',false,BLOCKS[v])}
  });
  file.addEventListener('change',async()=>{const f=file.files[0];file.value='';if(!f||!opts.uploadImage)return;try{const url=await opts.uploadImage(f);if(url){restore();document.execCommand('insertHTML',false,'<img src="'+esc(url)+'" alt="">')}}catch(e){alert(e.message||'Не удалось загрузить картинку')}});
  area.addEventListener('paste',e=>{const cd=e.clipboardData;if(!cd)return;e.preventDefault();const html=cd.getData('text/html');
    if(html){const d=document.createElement('div');d.innerHTML=html;cleanNode(d);document.execCommand('insertHTML',false,d.innerHTML)}
    else{const t=cd.getData('text/plain');document.execCommand('insertText',false,t)}});
  area.addEventListener('focus',()=>{try{document.execCommand('styleWithCSS',false,true);document.execCommand('defaultParagraphSeparator',false,'p')}catch(e){}});
  setHTML(html);
  return{getHTML,setHTML,focus:()=>area.focus(),area};
}
window.WYS={create};
})();
